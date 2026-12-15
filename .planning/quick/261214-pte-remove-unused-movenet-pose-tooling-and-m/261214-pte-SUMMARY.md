---
quick_id: 261214-pte
status: complete
commits:
  - 8bd61b8 chore(native): remove unused MoveNet pose-check tooling
  - 0ab700e chore(native): drop manual Metro monorepo overrides
---

# Quick Task 261214-pte Summary

## Changed

- Removed `react-native-fast-tflite` and `vision-camera-resize-plugin` (with `yarn workspace native remove`, which regenerated `yarn.lock`), the fast-tflite `app.json` plugin entry, `usePoseCheck.ts`, the `dev-pose-check` screen, its Settings row and route, the MoveNet `.tflite` model and the `tflite` Metro assetExt.
- `metro.config.js` is now `getDefaultConfig(__dirname)` only: `watchFolders`, `resolver.nodeModulesPaths` and `resolver.disableHierarchicalLookup` were removed per Expo's monorepo guide.
- Kept `react-native-worklets-core` (peer of mediapipe-posedetection and vision-camera; its babel plugin compiles frame-processor worklets) and `react-native-vision-camera`. The mediapipe patch is unchanged.
- Docs: `CLAUDE.md`, `PROJECT.md`, `REQUIREMENTS.md` INFRA-05, `STATE.md`, `codebase/CONCERNS.md`; the pending todo moved to `todos/completed/`.

## Verified (Node 24.24.0, Yarn 1.22.19)

- Root: `yarn build`, `yarn format:check`, `yarn knip`, `yarn deps:lint`, `yarn lint`, `yarn check-types` and `yarn test` (97 files, 1163 tests) pass.
- `apps/native`: `expo-doctor` 18/18; `expo prebuild --clean` (Android) passes and copies only `pose_landmarker_full.task`; `expo export` bundles iOS, Android and web.
- Metro: Expo 54's default config watches the workspace root and resolves from both `node_modules` folders; no nested `react` or `react-native` copy exists for hierarchical lookup to pick up.

- Device (user-verified 2026-12-15, POCOPHONE F1, EAS `development` Android build, Metro started with `--clear`): Settings has no "Pose check" and the Pipeline and BlazePose checks open; push-up in landscape rotated left and rotated right and a back-camera portrait squat track and record; the results open from the banner and from the deep link.

## Not verified

- iOS: the `development-simulator` compile check was not run, and iOS runtime stays an accepted, deferred risk.
