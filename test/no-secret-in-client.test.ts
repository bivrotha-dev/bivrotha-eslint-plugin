import { join } from "node:path";
import rule from "../src/rules/no-secret-in-client";
import { tester } from "./helpers";
import "./setup";

const at = (f: string) => join(process.cwd(), f);

tester().run("bivrotha/no-secret-in-client", rule, {
  valid: [
    // a file that is not client code
    { code: 'const k = "bvk_live_abcdefgh";', filename: at("server/index.js") },
    { code: 'import { Bivrotha } from "@bivrotha/node";', filename: at("server/index.js") },
    { code: "const k = process.env.BV_SECRET;", filename: at("scripts/send.ts") },
    // client code with the public key, and the bare prefix of a check
    {
      code: 'import { init } from "@bivrotha/sdk";\ninit({ propertyKey: "bvp_public_key_1" });',
      filename: at("src/main.js"),
    },
    {
      code: 'import { init } from "@bivrotha/sdk";\nif (k.startsWith("bvk_")) throw new Error("bvk_ is a secret");',
      filename: at("src/main.js"),
    },
    // a Next.js page is a server component unless it says otherwise
    {
      code: 'import { Bivrotha } from "@bivrotha/node";\nconst k = process.env.BV_SECRET;',
      filename: at("src/app/page.tsx"),
      languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
    },
    // a secret env name the project does not list
    {
      code: 'import { init } from "@bivrotha/sdk";\nconst k = process.env.OTHER;',
      filename: at("src/main.js"),
    },
    {
      code: "const k = process.env.BV_SECRET;",
      filename: at("src/a.tsx"),
      options: [{ secretEnv: ["MY_SECRET"] }],
      languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
    },
  ],
  invalid: [
    {
      code: "'use client';\nconst s = 'bvk_live_abcdefgh';",
      filename: at("lib/x.js"),
      errors: [{ messageId: "secret", data: { prefix: "bvk_" }, line: 2 }],
    },
    {
      code: 'import { init } from "@bivrotha/sdk";\nconst t = `Bearer bvpat_0123456789abcdef`;',
      filename: at("lib/x.js"),
      errors: [{ messageId: "secret", data: { prefix: "bvpat_" } }],
    },
    {
      code: "const s = 'bvk_live_abcdefgh';",
      filename: at("src/components/Button.tsx"),
      languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
      errors: [{ messageId: "secret" }],
    },
    {
      code: "const s = 'bvk_live_abcdefgh';",
      filename: at("web/a.js"),
      options: [{ clientGlobs: ["web/**/*.js"] }],
      errors: [{ messageId: "secret" }],
    },
    {
      code: '"use client";\nconst a = process.env.BIVROTHA_API_KEY;\nconst { BV_SECRET, X } = process.env;\nconst b = process.env["BIVROTHA_TOKEN"];',
      filename: at("lib/x.js"),
      errors: [
        { messageId: "env", data: { name: "BIVROTHA_API_KEY" } },
        { messageId: "env", data: { name: "BV_SECRET" } },
        { messageId: "env", data: { name: "BIVROTHA_TOKEN" } },
      ],
    },
    {
      code: '"use client";\nconst a = import.meta.env.MY_SECRET;',
      filename: at("lib/x.js"),
      options: [{ secretEnv: ["MY_SECRET"] }],
      errors: [{ messageId: "env", data: { name: "MY_SECRET" } }],
    },
    {
      code: 'import { Bivrotha } from "@bivrotha/node";\nimport { init } from "@bivrotha/sdk";',
      filename: at("lib/x.js"),
      errors: [{ messageId: "server", data: { source: "@bivrotha/node" } }],
    },
    {
      code: 'import { init } from "@bivrotha/sdk";\nimport { Admin } from "@bivrotha/node/admin";\nconst n = require("@bivrotha/node");\nimport("@bivrotha/node");',
      filename: at("lib/x.js"),
      errors: [{ messageId: "server" }, { messageId: "server" }, { messageId: "server" }],
    },
    {
      // a page that opts in to the client
      code: '"use client";\nconst s = "bvk_live_abcdefgh";',
      filename: at("src/app/page.tsx"),
      languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
      errors: [{ messageId: "secret" }],
    },
  ],
});
