---
quick_id: 261215-e3f
status: complete
commits:
  - 67bfc14 fix(native): detect request timeouts from the abort signal
  - 68866ee fix(native): upload the avatar as file bytes
---

# Quick Task 261215-e3f Summary

## Changed

- `src/api/client.ts`: a timeout is now recognised by `controller.signal.aborted`, not by a `DOMException`.
- `src/api/endpoints/user.ts`: the avatar body is `await new File(fileUri).bytes()`; the `RNFileBody` type and its cast are gone.
- `package.json`: `expo-file-system` `~19.0.24` is declared (added by `expo install`). It was already installed and autolinked through `expo`, so `yarn.lock` and the native module set are unchanged.
- The gzip body needed no change.

## Verified (Node 24.19.0, Yarn 1.22.19)

- Root: `yarn build`, `yarn format:check`, `yarn knip`, `yarn deps:lint`, `yarn lint`, `yarn check-types` and `yarn test` (97 files, 1163 tests) pass.
- `apps/native`: `expo-doctor` 18/18; `expo prebuild --clean` (Android) passes; `expo export` bundles iOS, Android and web.
- Gzip body, in Node: a 444 KB `fflate` output decompresses to the original JSON after Expo's real `normalizeBodyInitAsync`, and after a `base64-js` round trip (the encoder React Native uses). Expo keeps the `application/gzip` header.
- Expo's `normalizeBodyInitAsync` rejects the old `{ uri, type, name }` body with `TypeError: Unsupported BodyInit type`.
- Device (user-verified 2026-12-15, SDK 54): avatar upload and airplane-mode retry upload pass.

## Not verified

- The timeout branch at runtime: airplane mode takes the network-error branch.
- The app running on `expo/fetch`; it becomes the global at the SDK 57 stop.
- iOS.
