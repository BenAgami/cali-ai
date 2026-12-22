# @repo/eslint-config

The shared ESLint 9 flat config. The repo root and every linted workspace build their `eslint.config.mjs` on it.

## Exports

- `baseRules`: ESLint's recommended rules and typescript-eslint's type-checked ones, plus:
  - type-only imports must use inline `type` (`import { type Foo }`) or `import type`;
  - a module can't be imported twice in one file;
  - unused variables are a warning, unless prefixed with `_`.
- `sharedIgnores`: build output, generated code, native folders and tool config files.

## Usage

```js
import { defineConfig } from "eslint/config";
import globals from "globals";

import { baseRules, sharedIgnores } from "@repo/eslint-config";

export default defineConfig({ ignores: sharedIgnores }, baseRules, {
  languageOptions: {
    parserOptions: {
      projectService: true,
      tsconfigRootDir: import.meta.dirname,
    },
    globals: globals.node,
  },
});
```

The rules need type information, so `projectService` is required and every linted file must be covered by the workspace's `tsconfig.json`.

Rules for one workspace go in its own config, after `baseRules`. For example, `apps/native` adds the React Hooks rules and `apps/api` relaxes the `no-unsafe-*` rules for tests.

## Making a change

Edit `src/index.ts`, then run `yarn workspace @repo/eslint-config build` and `yarn lint` from the root. ESLint loads `dist/`, so a config that can't find this package usually means it hasn't been built.
