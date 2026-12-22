# @repo/typescript-config

Shared `tsconfig` bases. Plain JSON, so there is nothing to build.

| Config                      | For                                                                | Used by                                           |
| --------------------------- | ------------------------------------------------------------------ | ------------------------------------------------- |
| `base.json`                 | Strict defaults that the other two extend                          | `@repo/common`, `@repo/db`, `@repo/eslint-config` |
| `node.json`                 | Node apps: ES2023, bundler resolution, Node types                  | `apps/api`                                        |
| `react-native-library.json` | React Native packages: JSX, bundler resolution, type checking only | `@repo/ui`                                        |

`apps/native` extends `expo/tsconfig.base` instead, so changes here don't reach it.

## Usage

Add `"@repo/typescript-config": "*"` to `devDependencies`, then:

```json
{
  "extends": "@repo/typescript-config/base.json",
  "include": ["src"],
  "exclude": ["dist", "build", "node_modules"],
  "compilerOptions": {
    "module": "preserve",
    "moduleResolution": "bundler"
  }
}
```

`base.json` sets no `module` or `target`, so packages that extend it directly set their own `module` and `moduleResolution`.

A new config file must also be added to `exports` in `package.json`. After changing one, run `yarn check-types` from the root.
