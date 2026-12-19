import { describe, expect, it } from "vitest";
import { planFromEventsFile, planFromSchemas } from "../src/plan";
import rule from "../src/rules/known-event";
import { EVENTS_FILE, SCHEMAS, tester } from "./helpers";
import "./setup";

const imp = 'import { track } from "@bivrotha/sdk";\n';
const opts = [{ schemas: SCHEMAS }];

tester().run("bivrotha/known-event (schemas)", rule, {
  valid: [
    { code: `${imp}track("signup", { plan: "pro", seats: 3 });`, options: opts },
    {
      code: `${imp}track("checkout_done", { order_id: "o1", total: 5.5, items: ["a"], meta: { x: 1 } });`,
      options: opts,
    },
    // additionalProperties: true
    { code: `${imp}track("page_view", { path: "/", anything: 1 });`, options: opts },
    // names that are not literals, and calls that are not the SDK's, are not checked
    { code: `${imp}track(name, { plan: 1 });`, options: opts },
    { code: `function track(n) {}\ntrack("not_in_plan");`, options: opts },
    { code: `import { track } from "analytics";\ntrack("not_in_plan");`, options: opts },
    // a spread and a computed key are not known statically
    { code: `${imp}track("signup", { ...rest, [k]: 1, plan: "free" });`, options: opts },
    { code: `${imp}track("signup", { plan: someVar });`, options: opts },
    // the generated events file works as the plan
    { code: `${imp}track("signup", { plan: "free" });`, options: [{ plan: EVENTS_FILE }] },
    // client methods and hooks
    {
      code: 'import { useTrack } from "@bivrotha/react";\nconst t = useTrack();\nt("signup", { plan: "pro" });',
      options: opts,
    },
    {
      code: 'import { Bivrotha } from "@bivrotha/node";\nconst bv = new Bivrotha({});\nbv.track("signup", { plan: "pro" }, {}, "analytics");',
      options: opts,
    },
  ],
  invalid: [
    {
      code: `${imp}track("not_in_plan");`,
      options: opts,
      errors: [{ messageId: "unknownEvent", data: { event: "not_in_plan" }, line: 2, column: 7 }],
    },
    {
      code: `${imp}track("signup", { plan: "pro", color: "red" });`,
      options: opts,
      errors: [{ messageId: "unknownProp", data: { key: "color", event: "signup" } }],
    },
    {
      code: `${imp}track("signup", { plan: 5 });`,
      options: opts,
      errors: [
        {
          messageId: "wrongType",
          data: { key: "plan", event: "signup", expected: '"free" | "pro"', actual: "5" },
        },
      ],
    },
    {
      code: `${imp}track("signup", { plan: "gold" });`,
      options: opts,
      errors: [{ messageId: "wrongType" }],
    },
    {
      code: `${imp}track("signup", { plan: "pro", seats: 1.5, "x-y": true });`,
      options: opts,
      errors: [{ messageId: "wrongType" }, { messageId: "unknownProp" }],
    },
    {
      code: `${imp}track("checkout_done", { order_id: "o", total: "5", items: {} , meta: [] });`,
      options: opts,
      errors: [{ messageId: "wrongType" }, { messageId: "wrongType" }, { messageId: "wrongType" }],
    },
    {
      code: `${imp}track("checkout_done", { order_id: null });`,
      options: opts,
      errors: [{ messageId: "wrongType" }],
    },
    // through a namespace import, a client, a destructured method, useTrack() and require
    {
      code: 'import * as bv from "@bivrotha/sdk";\nbv.track("nope");',
      options: opts,
      errors: [{ messageId: "unknownEvent" }],
    },
    {
      code: 'import { init } from "@bivrotha/sdk";\nconst c = init({});\nc.track("nope");',
      options: opts,
      errors: [{ messageId: "unknownEvent" }],
    },
    {
      code: 'import { useBivrotha } from "@bivrotha/react";\nconst { track } = useBivrotha();\ntrack("nope");',
      options: opts,
      errors: [{ messageId: "unknownEvent" }],
    },
    {
      code: 'import { useTrack } from "@bivrotha/react";\nuseTrack()("nope");',
      options: opts,
      errors: [{ messageId: "unknownEvent" }],
    },
    {
      code: 'const { Bivrotha } = require("@bivrotha/node");\nconst bv = new Bivrotha({});\nbv.track("nope", {}, {}, "analytics");',
      options: opts,
      errors: [{ messageId: "unknownEvent" }],
    },
    {
      code: 'import { track } from "@bivrotha/sdk";\nconst on = () => track(`nope`);',
      options: opts,
      errors: [{ messageId: "unknownEvent" }],
    },
    {
      code: `${imp}track("signup", { plan: "free", seats: "3" });`,
      options: [{ plan: EVENTS_FILE }],
      errors: [{ messageId: "wrongType" }],
    },
    {
      code: `${imp}track("nope");`,
      options: [{ plan: EVENTS_FILE }],
      errors: [{ messageId: "unknownEvent" }],
    },
    {
      code: `${imp}track("nope");`,
      options: [{ schemas: "/does/not/exist" }],
      errors: [{ messageId: "badPlan" }],
    },
  ],
});

describe("plan sources", () => {
  it("read the same plan from schema files and from the generated events file", () => {
    const fromFile = planFromEventsFile(
      `// head\n\nexport type Events = {\n  /** Order paid */\n  checkout_done: {\n    order_id: string;\n    total?: number;\n    items?: Array<{\n      id: string;\n    }>;\n    meta?: {\n      src?: string;\n      [key: string]: unknown;\n    };\n  };\n  "odd-name": Record<string, unknown>;\n  signup: {\n    plan: "free" | "pro";\n    seats?: number;\n    [key: string]: unknown;\n  };\n};\n\ndeclare module "x" {}\n`,
    );
    expect([...fromFile.keys()]).toEqual(["checkout_done", "odd-name", "signup"]);
    expect(fromFile.get("odd-name")?.open).toBe(true);
    expect(fromFile.get("signup")?.open).toBe(true);
    expect([...(fromFile.get("checkout_done")?.props.keys() ?? [])]).toEqual([
      "order_id",
      "total",
      "items",
      "meta",
    ]);
    expect(fromFile.get("checkout_done")?.props.get("items")?.kinds).toEqual(["array"]);
    expect(fromFile.get("signup")?.props.get("plan")).toEqual({
      kinds: ["string"],
      values: ["free", "pro"],
    });
    const fromSchemas = planFromSchemas([
      {
        title: "signup",
        type: "object",
        properties: { plan: { type: "string", enum: ["free", "pro"] } },
      },
    ]);
    expect(fromSchemas.get("signup")?.props.get("plan")).toEqual(
      fromFile.get("signup")?.props.get("plan"),
    );
  });

  it("refuses a file that is not a generated events file", () => {
    expect(() => planFromEventsFile("export const x = 1;")).toThrow(/not a generated events file/);
  });
});
