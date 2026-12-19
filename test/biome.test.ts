// The Biome counterparts, run with the real `biome lint` on a fixture project outside the repository.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";

const pkg = fileURLToPath(new URL("..", import.meta.url));
const bin = join(pkg, "node_modules/.bin/biome");
const cliEmitter = join(pkg, "../cli/src/emit-biome.ts");
const dirs: string[] = [];
afterAll(() => {
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
});

/** Diagnostics `biome lint` reports for the files, as "file:line: first words of the message". */
function lint(plugins: string[], files: Record<string, string>): string[] {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "bv-biome-")));
  dirs.push(root);
  writeFileSync(
    join(root, "biome.json"),
    JSON.stringify({
      plugins: plugins.map((p) =>
        p.startsWith("@/") ? join(root, p.slice(2)) : join(pkg, "biome", p),
      ),
      linter: { enabled: true },
      files: { includes: ["**/*.ts"] },
    }),
  );
  for (const [f, text] of Object.entries(files)) {
    mkdirSync(join(root, f, ".."), { recursive: true });
    writeFileSync(join(root, f), text);
  }
  const r = spawnSync(bin, ["lint", "--reporter=json", "."], { cwd: root, encoding: "utf8" });
  const out = JSON.parse(r.stdout || "{}") as {
    diagnostics?: {
      category: string;
      message: string;
      location?: { path?: string; start?: { line: number } };
    }[];
  };
  return (out.diagnostics ?? [])
    .filter((d) => d.category === "plugin")
    .map((d) => `${d.location?.path}:${d.location?.start?.line}: ${d.message.split(":")[0]}`)
    .sort();
}

describe.skipIf(!existsSync(bin))("biome plugins", () => {
  it("no-secret-in-client", () => {
    expect(
      lint(["no-secret-in-client.grit"], {
        "a.ts": [
          "const a = 'bvk_live_abcdefgh';",
          "const b = `Bearer bvpat_0123456789abcdef`;",
          'const c = "bvk_";',
          "const d = process.env.BV_SECRET;",
          "const e = process.env.OTHER;",
          'import { Bivrotha } from "@bivrotha/node";',
          'import { init } from "@bivrotha/sdk";',
          'const r = require("@bivrotha/node");',
          "const { BIVROTHA_TOKEN } = process.env;",
        ].join("\n"),
      }),
    ).toEqual([
      "a.ts:1: bivrotha/no-secret-in-client",
      "a.ts:2: bivrotha/no-secret-in-client",
      "a.ts:4: bivrotha/no-secret-in-client",
      "a.ts:6: bivrotha/no-secret-in-client",
      "a.ts:8: bivrotha/no-secret-in-client",
      "a.ts:9: bivrotha/no-secret-in-client",
    ]);
  });

  it("no-pii-props", () => {
    expect(
      lint(["no-pii-props.grit"], {
        "a.ts": [
          'track("a", { email: x, plan: 1 });',
          'track("b", { "first_name": x, phoneNumber: 2, nested: { ip: 3 } });',
          'bv.track("c", { plan: "a@b.co" });',
          'track("d", { plan: "pro" });',
          'identify({ accountId: "u" }, { email: "a@b.co" });',
          'other("e", { email: x });',
        ].join("\n"),
      }).map((l) => l.split(":").slice(0, 2).join(":")),
    ).toEqual(["a.ts:1", "a.ts:2", "a.ts:2", "a.ts:2", "a.ts:3"]);
  });

  it("init-before-track", () => {
    expect(
      lint(["init-before-track.grit"], {
        "a.ts": [
          'import { init, track, identify } from "@bivrotha/sdk";',
          'track("early");',
          'identify({ accountId: "u" });',
          "init({});",
          'track("late");',
          "function boot() {",
          '  track("early in function");',
          "  init({});",
          "}",
          'export const on = () => track("handler");',
        ].join("\n"),
      }).map((l) => l.split(":").slice(0, 2).join(":")),
    ).toEqual(["a.ts:2", "a.ts:3", "a.ts:7"]);
  });

  it("known-event (the part that needs no plan)", () => {
    expect(
      lint(["known-event.grit"], {
        "a.ts": 'track("signup");\ntrack("BadName");\nbv.track(`Also-Bad`, {});\ntrack(name);\n',
      }).map((l) => l.split(":").slice(0, 2).join(":")),
    ).toEqual(["a.ts:2", "a.ts:3"]);
  });

  // the emitter is in the CLI, which the public mirror of this package does not contain
  it.skipIf(!existsSync(cliEmitter))(
    "the plan file `bivrotha generate --biome` writes",
    async () => {
      // the emitter lives in the CLI; its output is reproduced here so the pattern is run for real
      const { emitBiomeGrit } = await import(cliEmitter);
      expect(
        lint(["@/plan.grit"], {
          "plan.grit": emitBiomeGrit([{ title: "signup" }, { title: "login" }]),
          "a.ts":
            'track("signup");\ntrack("not_in_plan", { a: 1 });\nbv.track("login");\nbv.track("nope");\n',
        }).map((l) => l.split(":").slice(0, 2).join(":")),
      ).toEqual(["a.ts:2", "a.ts:4"]);
    },
  );
});
