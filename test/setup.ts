import { RuleTester } from "eslint";
import { afterAll, describe, it } from "vitest";

// ESLint's RuleTester runs under vitest's describe/it
Object.assign(RuleTester, { describe, it, itOnly: it.only, afterAll });
