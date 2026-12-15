---
quick_id: 261214-pte
mode: quick
---

# Quick Task 261214-pte: Remove unused MoveNet pose tooling and Metro overrides

PR 1 of the Expo SDK 54 → 58 upgrade (cleanup before the first SDK hop). Closes
`todos/pending/2026-11-15-remove-movenet-dev-tooling.md`.

## Task 1: Remove the MoveNet dev tooling

- Delete `apps/native/src/hooks/usePoseCheck.ts`, `apps/native/app/(main)/dev-pose-check.tsx` and `apps/native/assets/models/movenet_singlepose_lightning_int8.tflite`.
- Remove the Settings "Pose check" row and the `dev-pose-check` route in `app/(main)/_layout.tsx`.
- Remove `react-native-fast-tflite` and `vision-camera-resize-plugin` from `apps/native/package.json` (regenerate `yarn.lock` with yarn), the fast-tflite plugin entry in `app.json` and the `tflite` assetExt in `metro.config.js`.
- Keep `react-native-worklets-core` (peer of mediapipe-posedetection 0.4.0 and vision-camera 4.7.3; its babel plugin compiles the frame-processor worklets) and `react-native-vision-camera`.

## Task 2: Drop the manual Metro monorepo overrides

- Remove `watchFolders`, `resolver.nodeModulesPaths` and `resolver.disableHierarchicalLookup` from `metro.config.js`, per docs.expo.dev/guides/monorepos ("Automatic Configuration (Migrating to SDK 52+)"). Expo 54's default already watches the workspace root and resolves from both `node_modules` folders; `disableHierarchicalLookup` reverts to Metro's default (`false`).

## Task 3: Fix stale docs

- `CLAUDE.md` Phase 1 scope, `REQUIREMENTS.md` INFRA-05, `PROJECT.md` constraints: name the real pose stack (vision-camera, worklets-core, MediaPipe PoseLandmarker via `react-native-mediapipe-posedetection`).
- `STATE.md` pending todo and expo-doctor concern, `codebase/CONCERNS.md` references to `usePoseCheck` and fast-tflite; move the todo to `todos/completed/`.
- Leave historical records (ROADMAP Phase 1 criteria, phase plans, dated decisions) unchanged.

## Verify

Root: `yarn build`, `yarn format:check`, `yarn knip`, `yarn deps:lint`, `yarn lint`, `yarn check-types`, `yarn test`. `apps/native`: `npx expo-doctor@latest`, `npx expo prebuild --clean` (generated folders discarded), `npx expo export`. Device: new EAS dev build plus the smoke set (human checkpoint).
