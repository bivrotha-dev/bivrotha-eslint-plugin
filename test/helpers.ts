import { fileURLToPath } from "node:url";
import { RuleTester } from "eslint";

export const SCHEMAS = fileURLToPath(new URL("./fixtures/schemas", import.meta.url));
export const EVENTS_FILE = fileURLToPath(
  new URL("./fixtures/bivrotha-events.d.ts", import.meta.url),
);

export const tester = () =>
  new RuleTester({ languageOptions: { ecmaVersion: 2023, sourceType: "module" } });
