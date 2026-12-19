import rule from "../src/rules/no-pii-props";
import { tester } from "./helpers";
import "./setup";

const imp = 'import { track } from "@bivrotha/sdk";\n';

tester().run("bivrotha/no-pii-props", rule, {
  valid: [
    { code: `${imp}track("signup", { plan: "pro", seats: 3 });` },
    // identify takes contact fields
    {
      code: 'import { identify } from "@bivrotha/sdk";\nidentify({ accountId: "a" }, { email: "a@b.co" });',
    },
    // the server SDK is where contact data goes
    {
      code: 'import { Bivrotha } from "@bivrotha/node";\nconst bv = new Bivrotha({});\nbv.track("x", { email: "a@b.co" }, {}, "analytics");',
    },
    // not the SDK's track
    { code: 'import { track } from "other";\ntrack("x", { email: "a@b.co" });' },
    // allowed
    { code: `${imp}track("x", { phone: "n" });`, options: [{ allow: ["phone"] }] },
    // not an email
    { code: `${imp}track("x", { note: "write to us @ noon" });` },
  ],
  invalid: [
    {
      code: `${imp}track("signup", { email: "a@b.co" });`,
      errors: [{ messageId: "key", data: { key: "email" } }],
    },
    {
      code: `${imp}track("signup", { phoneNumber: x, first_name: x, "Last-Name": x, ssn: 1, dob: 2, ip: 3, address: 4, full_name: 5, phone: 6 });`,
      errors: Array.from({ length: 9 }, () => ({ messageId: "key" })),
    },
    { code: `${imp}track("signup", { contact: "a@b.co" });`, errors: [{ messageId: "email" }] },
    {
      code: `${imp}track("signup", { user: { profile: { email: x } } });`,
      errors: [{ messageId: "key" }],
    },
    {
      code: `${imp}track("x", { nickname: x });`,
      options: [{ keys: ["nickname"] }],
      errors: [{ messageId: "key" }],
    },
    {
      code: `${imp}track("x", { email: x });`,
      options: [{ allow: ["phone"] }],
      errors: [{ messageId: "key" }],
    },
    {
      code: 'import { useTrack } from "@bivrotha/react";\nconst t = useTrack();\nt("x", { email: x });',
      errors: [{ messageId: "key" }],
    },
    {
      code: 'import { init } from "@bivrotha/react-native";\nconst bv = init({});\nbv.track("x", { phone: x });',
      errors: [{ messageId: "key" }],
    },
  ],
});
