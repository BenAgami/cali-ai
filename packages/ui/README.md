# @repo/ui

Presentational React Native components for `apps/native`.

> Most of the app's components live in `apps/native/src/components/`, not here. This package is likely to be removed in the future, so add new components there by default.

## Usage

```tsx
import { ScreenHeader } from "@repo/ui";

<ScreenHeader title="Workouts" color={colors.text} />;
```

## Components

| Component            | Purpose                                              |
| -------------------- | ---------------------------------------------------- |
| `ScreenHeader`       | Screen title with an optional subtitle               |
| `SwitchRow`          | Settings row with an icon, a label and a switch      |
| `AuthImageHeader`    | Full-width image with an optional overlay            |
| `AuthHeader`         | Centred title and subtitle                           |
| `AuthInput`          | Labelled text input with an icon and an error line   |
| `AuthRememberRow`    | "Remember me" checkbox and "Forgot Password?" link   |
| `AuthOrDivider`      | "or" divider between sign-in methods                 |
| `GoogleSignInButton` | "Continue with Google" button; the caller handles it |
| `AuthFooter`         | Line of text with a link                             |

Each component's props type is exported next to it, for example `ScreenHeaderProps`.

`AuthInput` forwards only the `TextInput` props it lists in its source, although its type accepts all of them. To support another one, pass it through there.

## Rules

- **Presentational only.** No data fetching, navigation, storage or app imports; take data and callbacks as props.
- **Colours come from the caller.** The theme lives in `apps/native/src/theme/`, so components take colours as props. The `Auth*` components are the exception: their colours are fixed to suit the dark auth screens.
- **Shared runtime libraries are peer dependencies.** `react`, `react-native` and `@expo/vector-icons` are listed in `peerDependencies` and `devDependencies`, so the app's copy is the only one installed. A second copy of React breaks hooks.

## Adding a component

1. Create `src/<Name>.tsx` with an exported `<Name>Props` type.
2. Export both from `src/index.tsx`.
3. Run `yarn workspace @repo/ui build`. The app imports `dist/`, so it doesn't see source changes until then. `yarn dev` from the repo root rebuilds on save.
