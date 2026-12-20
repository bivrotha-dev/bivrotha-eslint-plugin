# @bivrotha/eslint-plugin

Lint rules for Bivrotha tracking code: events that are not in your tracking plan, secrets and personal data in client code, and `track()` before `init()`. The same rules are available as Biome plugins.

```
npm i -D @bivrotha/eslint-plugin
```

```js
// eslint.config.js (ESLint 9 flat config)
import bivrotha from "@bivrotha/eslint-plugin";

export default [
  bivrotha.configs.recommended,
  { rules: { "bivrotha/known-event": ["error", { schemas: "./schemas" }] } },
];
```

The rules follow imports: they check only calls on a client that comes from a `@bivrotha/*` SDK package, so your own `track()` helper is left alone. Needs ESLint 9 or later.

## Rules

| Rule                           | In `recommended`    | In `strict` | Checks                                                                                                                       |
| ------------------------------ | ------------------- | ----------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `bivrotha/known-event`         | no (needs the plan) | no          | The event name and the literal properties of a `track()` call against the plan: unknown event, unknown property, wrong type. |
| `bivrotha/no-secret-in-client` | error               | error       | A `bvk_` or `bvpat_` string, a secret environment variable, or `@bivrotha/node` in client files.                             |
| `bivrotha/no-pii-props`        | error               | error       | `email`, `phone`, names, address, IP, and email-looking values in the properties of a `track()` call.                        |
| `bivrotha/init-before-track`   | warn                | error       | `track()` before `init()` in the same scope, or at module scope of a file that can load before `init()`.                     |

Options:

- `known-event`: `{ schemas: "./schemas" }` (a directory of `*.schema.json` files) or `{ plan: "./src/bivrotha-events.d.ts" }` (the file `bivrotha generate --format ts-augment` writes). With neither it looks for `./schemas` and `bivrotha-events.d.ts` and does nothing when there is no plan.
- `no-secret-in-client`: `{ secretEnv: ["MY_SECRET"], clientGlobs: ["src/**/*.tsx"] }`. The default client files are `src/**/*.{jsx,tsx,vue,svelte}`; a Next.js `app/**/page.tsx` counts only with `"use client"`.
- `no-pii-props`: `{ keys: ["nickname"], allow: ["ip"] }` adds names or removes them from the list.
- `init-before-track`: `{ entry: "src/main.tsx" }` names the file where `init()` runs.

## Biome

Biome 2 has no plugin API for a package, but it loads [GritQL](https://biomejs.dev/reference/gritql/) files. Copy the ones you want from `node_modules/@bivrotha/eslint-plugin/biome/` and list them in `biome.json`:

```json
{
  "plugins": [
    "./biome/no-secret-in-client.grit",
    "./biome/no-pii-props.grit",
    "./biome/init-before-track.grit"
  ]
}
```

The shipped `known-event.grit` checks the shape of event names (`snake_case` literals), which needs no plan. For the plan itself, generate a Biome file from your schemas:

```
bivrotha generate ./schemas --biome ./bivrotha-events.grit
```

Biome cannot tell the browser SDK from the server SDK or follow an import, so these files match by name: use `overrides` to enable `no-secret-in-client` and `no-pii-props` for client code only.

## License

Apache-2.0.

Found a problem with this package or its docs? [Open an issue](https://github.com/bivrotha-dev/bivrotha-eslint-plugin/issues/new?template=sdk.yml).
