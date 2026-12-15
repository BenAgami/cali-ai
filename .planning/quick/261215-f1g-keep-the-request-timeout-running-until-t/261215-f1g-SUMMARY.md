---
quick_id: 261215-f1g
status: complete
commits:
  - d303d56 fix(native): cover the response body with the request timeout
  - 9af7f79 fix(native): keep a response that arrived while the app was in the background
---

# Quick Task 261215-f1g Summary

## Changed

- `apps/native/src/api/client.ts`: `sendRequest` reads the body and races the whole request against the timeout, so a stalled body times out whatever the `fetch` implementation does after an abort.
- A connection that fails while the body is read now gives the network error, not "Unexpected response format.", when the read rejects.
- Code review found that d303d56 lost a response that had arrived while the app was in the background: Android holds JS timers there, and on return the overdue timeout won the race against the body read. The timeout now waits 1 second more before it rejects and aborts.
- `codebase/CONCERNS.md`: the matching entry is removed.

## Verified (Node 24.19.0, Yarn 1.22.19)

- The real `client.ts` in Node against a local server: a body that stalls hung before the fix and times out after it. Success, 204, 409 with a code, non-JSON, invalid JSON, 401 with refresh and retry, and a stall before the headers behave as before.
- A simulation of returning from the background (held timers run in due order): `main` keeps the response, d303d56 loses it, and the grace period keeps it.
- Root: `yarn build`, `yarn format:check`, `yarn knip`, `yarn deps:lint`, `yarn lint`, `yarn check-types` and `yarn test` (97 files, 1163 tests; replayed from the Turborepo cache, since nothing they cover changed) pass.
- `apps/native`: `expo-doctor` 18/18; `expo prebuild --clean` (Android) passes; `expo export` bundles iOS, Android and web.
- Device (user-verified 2026-12-15, SDK 54, before the grace period was added): with Postgres paused the Pipeline check shows "Request timed out. Please try again.", and it recovers once unpaused; deleting a workout (204) and recording a set pass.
- Device (user-verified 2026-12-15, SDK 54, with the grace period): a workout generation survives leaving the app until after the timeout, and the timeout message still appears with Postgres paused.

## Not verified

- The app running on `expo/fetch`; it becomes the global at the SDK 57 stop. On Android a connection dropped during the body can still resolve with truncated text there, which shows "Unexpected response format.".
- iOS.
