import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";
import plugin, { configs } from "../src/index";
import { SCHEMAS } from "./helpers";

describe("plugin", () => {
  it("exports the four rules and both presets", () => {
    expect(Object.keys(plugin.rules ?? {}).sort()).toEqual([
      "init-before-track",
      "known-event",
      "no-pii-props",
      "no-secret-in-client",
    ]);
    expect(Object.keys(configs).sort()).toEqual(["recommended", "strict"]);
    for (const c of Object.values(configs))
      for (const name of Object.keys(c.rules ?? {})) {
        expect(name.startsWith("bivrotha/")).toBe(true);
        expect(plugin.rules?.[name.slice("bivrotha/".length)]).toBeDefined();
      }
  });

  it("recommended turns the rules on in a flat config run", async () => {
    const eslint = new ESLint({
      overrideConfigFile: true,
      overrideConfig: [
        {
          files: ["**/*.jsx"],
          languageOptions: { ecmaVersion: 2023, sourceType: "module" },
        },
        configs.recommended as never,
        { rules: { "bivrotha/known-event": ["error", { schemas: SCHEMAS }] } },
      ],
    });
    const [r] = await eslint.lintText(
      'import { track } from "@bivrotha/sdk";\ntrack("not_in_plan");\ntrack("signup", { plan: "pro", email: "a@b.co" });\nconst s = "bvk_live_abcdefgh";\n',
      { filePath: `${process.cwd()}/src/App.jsx` },
    );
    expect((r?.messages ?? []).map((m) => m.ruleId).sort()).toEqual([
      "bivrotha/known-event",
      "bivrotha/known-event",
      "bivrotha/no-pii-props",
      "bivrotha/no-secret-in-client",
    ]);
  });
});
