import { join } from "node:path";
import rule from "../src/rules/init-before-track";
import { tester } from "./helpers";
import "./setup";

const sdk = 'import { init, track, identify } from "@bivrotha/sdk";\n';

tester().run("bivrotha/init-before-track", rule, {
  valid: [
    { code: `${sdk}init({});\ntrack("a");\nidentify({ accountId: "u" });` },
    // a function body runs later, after the module's init
    { code: `${sdk}export const on = () => track("a");\ninit({});` },
    // different functions
    { code: `${sdk}function a() { track("a"); }\nfunction b() { init({}); }` },
    // not the SDK's
    { code: 'import { track } from "x";\ntrack("a");\nfunction init() {}\ninit();' },
    // module scope track in a file that has its own init
    {
      code: `${sdk}init({});\ntrack("a");`,
      filename: join(process.cwd(), "src/other.ts"),
      options: [{ entry: "src/main.ts" }],
    },
    // the entry file itself
    {
      code: `${sdk}init({});\ntrack("a");`,
      filename: join(process.cwd(), "src/main.ts"),
      options: [{ entry: "src/main.ts" }],
    },
    // without `entry`, a lone module-scope track is not judged
    { code: 'import { track } from "@bivrotha/sdk";\ntrack("a");' },
  ],
  invalid: [
    {
      code: `${sdk}track("a");\ninit({});`,
      errors: [{ messageId: "before", data: { kind: "track", where: "module" }, line: 2 }],
    },
    {
      code: `${sdk}identify({ accountId: "u" });\ninit({});`,
      errors: [{ messageId: "before", data: { kind: "identify", where: "module" } }],
    },
    {
      code: `${sdk}function boot() {\n  track("a");\n  init({});\n}`,
      errors: [{ messageId: "before", data: { kind: "track", where: "function" }, line: 3 }],
    },
    {
      code: 'import { Bivrotha } from "@bivrotha/node";\nconst early = new Bivrotha({});\nearly.track("a", {}, {}, "analytics");\nconst bv = new Bivrotha({});',
      errors: [{ messageId: "before" }],
    },
    {
      code: 'import { track } from "@bivrotha/sdk";\ntrack("a");',
      filename: join(process.cwd(), "src/page.ts"),
      options: [{ entry: "src/main.ts" }],
      errors: [{ messageId: "moduleScope", data: { kind: "track", entry: "src/main.ts" } }],
    },
  ],
});
