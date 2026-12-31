# native

The React Native app, built with Expo SDK 57 and Expo Router. It records sets with on-device pose tracking and shows workouts, form feedback and profile.

For what the app does, see [docs/features.md](../../docs/features.md). For how recording and analysis fit together, see [docs/architecture.md](../../docs/architecture.md).

## Setup

The app **doesn't run in Expo Go**, because the camera and pose tracking need native modules. You install a development build once, then load the JavaScript from your machine.

1. Get the API running by following [its README](../api/README.md#setup). That also installs dependencies and builds the shared packages.
2. Copy `apps/native/.env.example` to `apps/native/.env` and set `EXPO_PUBLIC_API_BASE_URL` to the API's address, without `/api` or a trailing slash:

   | Running on                     | Address                                                        |
   | ------------------------------ | -------------------------------------------------------------- |
   | Phone on the same Wi-Fi        | `http://<your computer's local IP>:3000`                       |
   | Android phone connected by USB | `http://localhost:3000`, after `adb reverse tcp:3000 tcp:3000` |
   | Android emulator               | `http://10.0.2.2:3000`                                         |
   | iOS simulator                  | `http://localhost:3000`                                        |

3. Install a [development build](#development-builds) on the device.
4. Start the dev server from the repo root with `yarn workspace native dev`, then open the app.

The app throws at launch if this variable is missing. Restart the dev server after changing it.

Use a real phone to record sets; pose tracking needs a camera pointed at a person. The app has only been run on Android so far; the iOS build compiles but is untested.

## Development builds

Run Expo and EAS commands from `apps/native`, never the repo root. EAS builds need access to the `benagami` Expo account.

| Command                      | Result                                              |
| ---------------------------- | --------------------------------------------------- |
| `yarn eas:dev:android`       | EAS build: an APK to install on a phone or emulator |
| `yarn eas:dev:ios-simulator` | EAS build for the iOS simulator                     |
| `yarn android` / `yarn ios`  | Local build, using Android Studio or Xcode          |

You need a **new build** after changing anything native: a package with native code, `app.json`, or the pose model in `assets/models/`. Changes to TypeScript only need a reload.

`eas.json` also has `preview` and `production` profiles. They don't work yet, because the API has no public `https` address to point them at.

## Layout

```
app/                screens; each file is a route
├── (auth)/         welcome, login, register, email verification, password reset and deleting an unverified account
├── (setup)/        About you: sex, birth date, height and weight, asked before using the app
└── (main)/         everything behind login
    └── (tabs)/     home, workouts and settings
src/
├── api/            HTTP client, endpoints, query keys, token storage
├── components/     UI components; form feedback in formAnalysis/, inputs and buttons in form/, auth parts in auth/, the 3D figure and its pickers in body/, the steps that use them in aboutYou/, the settings list and its sheets in settings/
├── hooks/          screen logic; queries/ and mutations/ wrap React Query
├── context/        auth, theme, units, workout settings and analysis tracking
├── state/          values passed between screens
├── pose/           pose tracking behind one interface, `usePoseSource`
├── notifications/  workout reminders
├── constants/      API paths and user-facing messages
├── generated/      the licence list; never edit it by hand
├── media/          bundled pictures and videos, named by where they are shown
├── theme/          colours, and the design tokens: colour, spacing, radius, size and type
├── types/          types that never cross the API
└── utils/          small helpers
assets/             images, fonts, auth and settings pictures, auth videos, the body figures, and the pose model
```

Import with `@src/*` and `@assets/*` instead of long relative paths.

## Conventions

- **Keep screens thin.** Logic goes in a hook, and the screen renders what it returns.
- **Server data goes through React Query.** Add the call in `src/api/endpoints/`, its key in `src/api/keys.ts` and a hook in `src/hooks/queries/` or `mutations/`. The client attaches the token and refreshes it when it expires.
- **API types come from [`@repo/common`](../../packages/common/README.md).** Don't re-declare them here.
- **Theme colours come from `useTheme()`**, so screens work in light and dark mode. The theme follows the phone until the user picks one in Settings. New screens use `tokens` and the scales in `src/theme/tokens.ts`; `colors` is for screens built before the redesign.
- **Auth pictures and videos come from `src/media/authMedia.ts`**, never straight from `assets/auth/`. Together they may take up to 600 KB; `yarn media:check` at the repo root checks this, and CI runs it.
- **Body figures come from `src/media/figureMedia.ts`**, never straight from `assets/figures/`. They may take up to 2,500 KB, checked by the same command. `BodyFigure` shows them with `expo-image`, which plays animated WebP on both platforms.
- **Wheels, the ruler and the dial share `usePicker`** for drag, flick and snap. What they can be set to, and how it is rounded, is in `@repo/common` (`bodyScale`, `birthDate`, `picker`).
- **Heights and weights are shown in the units from `useUnits()`**, with the formatters from `@repo/common`. The API and the app's state always use cm and kg.
- **The Licences screen is generated.** After changing a dependency, run `yarn licences:generate` at the repo root; CI fails when the list is out of date, or when a package has a licence nobody has reviewed. Fonts, models and pictures that aren't npm packages are listed in `scripts/generate-licences.mjs`.
- **Screens under `(main)` need a login.** Its layout redirects to Welcome, or to `verify-email` once the API answers `EMAIL_NOT_VERIFIED`. From the tabs, it opens About you while the loaded profile has no birth date; with no profile, such as with no connection, the app stays open.

## Checking your work

There are no automated tests for the app. Run `yarn workspace native lint` and `yarn workspace native check-types`, then try the change on a device.

In development builds, Settings has two extra screens:

- **Pipeline check** sends a made-up capture through the API, so it needs no camera, and shows the analysis progress.
- **BlazePose check** shows live pose tracking over the camera. It uses the same model as recording: MediaPipe PoseLandmarker (BlazePose Full, 33 keypoints), which runs on the phone.

Google sign-in needs `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` in `apps/native/.env`: the **web** client ID, which must also be in the API's `GOOGLE_CLIENT_IDS`. On iOS it also needs `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`: the **iOS** client ID. Without them, development builds show an error when the button is pressed, and production builds hide the button. The Apple button does nothing yet, and only shows in development builds on iOS.
