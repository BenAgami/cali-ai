---
last_mapped_commit: fe3944130331739eb0734d4fc37120f342b5ab39
last_mapped_at: 2026-12-13
---
# Codebase Concerns

**Analysis Date:** 2026-12-13

## Tech Debt

**Workout plan generation runs inside the HTTP request:**

- Issue: Form analysis is queued through BullMQ, but AI workout generation runs synchronously in the request (by design, see `docs/architecture.md`). The server deadline is `AI_GENERATION_DEADLINE_MS` (default 60000 ms); the native call passes `GENERATE_TIMEOUT_MS` (75 s) in `apps/native/src/api/endpoints/workoutPlans.ts`, so the client outlasts it.
- Files: `apps/api/src/services/workoutGenerationService.ts`, `apps/api/src/config/env.ts`, `apps/native/src/api/endpoints/workoutPlans.ts`
- Impact: A request holds a connection for up to a minute. If the client disconnects (app backgrounded), the server keeps spending LLM budget, and the two timeouts must stay ordered when either changes.
- Fix approach: Acceptable at current scale. Move generation onto a queue with the analysis status-event pattern if generation latency or volume grows.

**Daily generation cap is checked without a lock:**

- Issue: `WorkoutGenerationService.assertUnderDailyCap` counts rows, then the run is created in a separate statement. Two concurrent requests can both pass the check. `AnalysisStateService` avoids this with `SELECT ... FOR UPDATE` on the user row (`lockUserQuota`).
- Files: `apps/api/src/services/workoutGenerationService.ts` (`assertUnderDailyCap`, `assertNoneInFlight`), `apps/api/src/services/analysisStateService.ts` (`lockUserQuota`)
- Impact: The cap (`AI_GENERATION_DAILY_CAP`, default 10) can be exceeded by parallel requests, and each overage costs LLM spend.
- Fix approach: Reuse the `lockUserQuota` pattern inside a transaction around the count and the `workoutGeneration.create`.

**Refresh-token rotation is not atomic:**

- Issue: `RefreshTokenService.rotateRefreshToken` reads the token, then sets `revokedAt` with a plain `update` by id. Two concurrent refreshes with the same token can both pass the `revokedAt` check and both mint new tokens. The reuse-detection branch (revoke the whole family) then never fires for that race.
- Files: `apps/api/src/services/refreshTokenService.ts`
- Impact: Weakens the stolen-token detection that the family model is meant to provide.
- Fix approach: Use a conditional `updateMany({ where: { id, revokedAt: null } })` and treat a count of 0 as reuse.

**Refresh tokens and captured keypoints are never purged:**

- Issue: No job deletes expired or revoked `RefreshToken` rows. `PoseCapture.keypoints` (Bytes) is kept for every recorded set. The only deletes are for findings, workout exercises and workout runs.
- Files: `packages/database/prisma/models/refresh-token.prisma`, `packages/database/prisma/models/pose-capture.prisma`, `apps/api/src/workers/reaperProcessor.ts` (reaper only fails stuck runs)
- Impact: Unbounded table growth. Pose data is retained indefinitely, which matters for the privacy notice that users accept through `/users/me/ai-consent`.
- Fix approach: Add a maintenance job next to `processReapJob` that deletes expired refresh tokens and applies a retention window to pose captures.

**No account deletion endpoint:**

- Issue: `apps/api/src/routes/user.ts` exposes read, update, goals, body metrics and consent, but no `DELETE` route for the user or their data.
- Files: `apps/api/src/routes/user.ts`, `apps/api/src/controllers/user.ts`
- Impact: Users cannot erase their biometric and body-metric data from inside the app.
- Fix approach: Add an authenticated delete that cascades (the schema already cascades from `User`), and clear tokens and captures.

**Logging rule violations:**

- Issue: `apps/api/src/config/env.ts` calls `console.error` on startup validation failure. CLAUDE.md forbids console logging in `apps/api/src`. Separately, `packages/database/src/prisma.ts` calls `console.log` on disconnect (outside the rule's scope, but it bypasses the structured logger).
- Files: `apps/api/src/config/env.ts` (lines 115-116), `packages/database/src/prisma.ts` (`disconnectPrisma`)
- Impact: Minor. The startup message is justified because the logger depends on env, but it still breaks the stated rule.
- Fix approach: Keep the startup failure path, but document the exception in the rule or write to `process.stderr` explicitly. Route the Prisma disconnect message through the API logger or drop it.

**Duplicated hard-coded route strings in the native client:**

- Issue: `apps/native/src/api/client.ts` hard-codes `"/api/auth/refresh"` while `apps/native/src/constants/routes.ts` is the route table.
- Files: `apps/native/src/api/client.ts` (line 106), `apps/native/src/constants/routes.ts`
- Impact: A route rename would break refresh silently.
- Fix approach: Import the refresh path from `constants/routes.ts`.

**Lint escape hatches in the native app:**

- Issue: `usePoseCheck.ts` uses `require` for the TFLite model with two disabled lint rules. `useWorkoutPlanExecution.ts` disables `react-hooks/exhaustive-deps`. `apps/native/src` has four `console.*` calls.
- Files: `apps/native/src/hooks/usePoseCheck.ts` (line 13), `apps/native/src/hooks/useWorkoutPlanExecution.ts` (line 54)
- Impact: Stale-closure bugs in the execution hook would go unnoticed by the linter.
- Fix approach: Replace the require with a typed asset import and list the missing dependencies (or wrap them in refs) in the execution hook.

**Environment example drift:**

- Issue: `apps/api/.env.example` sets `JWT_EXPIRES_IN="1h"`, but `apps/api/src/config/env.ts` defaults to `15m`.
- Files: `apps/api/.env.example`, `apps/api/src/config/env.ts`
- Impact: Developers test with a different token lifetime than production defaults.
- Fix approach: Align the example with the schema default, or note the intentional difference.

## Known Bugs

**Enqueue failure path and the shared Redis connection:**

- Symptoms: `publishAnalysisEvent` and `formAnalysisQueue` both use `redisConnection`, which is created with `enableOfflineQueue: false` and `maxRetriesPerRequest: 1`. Comments in `AnalysisStateService.publishSnapshot` and `CaptureService.enqueue` describe IORedis queueing commands while Redis is down, which is true only for the `createRedisConnection()` clients.
- Files: `apps/api/src/lib/redis.ts`, `apps/api/src/lib/progressBus.ts`, `apps/api/src/services/captureService.ts`, `apps/api/src/services/analysisStateService.ts`
- Trigger: Redis restarts while a capture is being submitted or while a status event is published.
- Workaround: The enqueue path fails the run (`ENQUEUE_FAILED`) and returns 503, so runs do not get stuck. The comments are misleading and should be corrected.

**Stored capture check in `restartRun` is outside the transaction:**

- Symptoms: `restartRun` looks for a stored `PoseCapture` before the quota transaction. If the row changes in between, the retry is queued against a capture id that no longer matches.
- Files: `apps/api/src/services/analysisStateService.ts` (`restartRun`)
- Trigger: Concurrent retry requests for the same failed set.
- Workaround: The `updateMany` guard on `FAILED` status limits the damage to one successful retry.

**Access-token errors use the wrong status for bad signatures:**

- Symptoms: `authenticateToken` returns `ForbiddenError` (403) for invalid or tampered tokens and 401 only for expired ones. The native client's refresh-and-retry path is keyed on 401, so a tampered token is never refreshed.
- Files: `apps/api/src/middlewares/auth/authentication.ts`, `apps/native/src/api/client.ts`
- Trigger: A token signed with an old secret after a rotation, or a corrupted token in SecureStore.
- Workaround: The user must log in again. The error message also includes the raw JWT error text.

## Security Considerations

**Rate limiting is per process, IP-based and incomplete:**

- Risk: `authRateLimiter` uses `express-rate-limit` with its default in-memory store. It applies only to `/auth/register` and `/auth/login`, not to `/auth/refresh` or `/auth/logout`. The app does not set `trust proxy`, so behind a load balancer every client may share one IP key.
- Files: `apps/api/src/middlewares/authRateLimiter.ts`, `apps/api/src/routes/auth.ts`, `apps/api/src/app.ts`
- Current mitigation: 10 requests per 15 minutes per key on register and login.
- Recommendations: Set `trust proxy` to the real hop count, back the limiter with Redis when running more than one API instance, and add limits to refresh.

**Access tokens cannot be revoked:**

- Risk: Access tokens are stateless JWTs. Role changes and logout take effect only after expiry (`JWT_EXPIRES_IN`, default 15 minutes). Logout revokes only the refresh token.
- Files: `apps/api/src/utils/generateJwtToken.ts`, `apps/api/src/middlewares/auth/authentication.ts`, `apps/api/src/services/refreshTokenService.ts`
- Current mitigation: Short default lifetime.
- Recommendations: Keep the lifetime short, and check user status or a token version for sensitive routes.

**Avatar uploads are not bounded and avatar URLs are not restricted:**

- Risk: `UserService.getAvatarUploadUrl` signs a 5-minute PUT with only `ContentType: image/jpeg`. The content length is not signed, so the size is unbounded. `updateProfile` accepts any `z.url()` for `avatarUrl`, so a user can point the profile at any external host, which enables tracking and unvetted content. Replaced avatar objects are never deleted.
- Files: `apps/api/src/services/userService.ts` (`getAvatarUploadUrl`), `packages/common/src/validations/user.ts` (line 24), `apps/api/src/routes/user.ts`
- Current mitigation: Presigned URLs expire after 300 seconds and are scoped to a per-user key prefix.
- Recommendations: Sign `ContentLength` with a max, require `avatarUrl` to begin with `https://${R2_PUBLIC_DOMAIN}/avatars/${uuid}/`, and delete the previous object on change.

**Stack traces and dev surfaces depend on `NODE_ENV` defaulting to development:**

- Risk: `env.ts` defaults `NODE_ENV` to `development`. In that mode `errorHandler` returns `error.stack` in the response body, the OpenAPI routes are mounted (`apps/api/src/routes/index.ts`), and the pino pretty transport is enabled. A deployment that forgets `NODE_ENV` exposes all of these.
- Files: `apps/api/src/config/env.ts`, `apps/api/src/middlewares/errorHandler.ts`, `apps/api/src/routes/index.ts`, `apps/api/src/lib/logger.ts`
- Current mitigation: Production checks require `ANTHROPIC_API_KEY` only when `NODE_ENV=production`.
- Recommendations: Make `NODE_ENV` required in production images, or invert the default so production is the safe fallback.

**Redis URL falls back to localhost:**

- Risk: `REDIS_URL` defaults to `redis://localhost:6379` with no auth. A missing variable in a deployed environment silently points the queue at localhost.
- Files: `apps/api/src/config/env.ts`
- Current mitigation: None beyond the production `ANTHROPIC_API_KEY` check.
- Recommendations: Require `REDIS_URL` when `NODE_ENV=production`, as is done for the API key.

**Goal text is interpolated into the LLM prompt:**

- Risk: `goalText` is inserted between `<goal>` tags without escaping. A value containing `</goal>` can close the delimiter early.
- Files: `apps/api/src/prompts/workoutPlanPrompt.ts` (`buildUserTurn`)
- Current mitigation: The system prompt says to ignore instructions inside `<goal>`. Output is validated against the exercise catalog by `apps/api/src/utils/validateGeneratedPlan.ts`.
- Recommendations: Strip or escape the closing tag before interpolation.

**Refresh endpoint accepts tokens from the body only:**

- Risk: `/auth/refresh` and `/auth/logout` take the raw refresh token in the JSON body and are not rate-limited. A stolen refresh token can be brute-forced only by guessing a 256-bit value, so the practical risk is low, but abuse traffic is unthrottled.
- Files: `apps/api/src/routes/auth.ts`, `apps/api/src/controllers/auth.ts`
- Current mitigation: Refresh tokens are stored as SHA-256 hashes.
- Recommendations: Add the limiter to these routes.

## Performance Bottlenecks

**Form metrics run on the API event loop:**

- Problem: `apps/api/src/index.ts` starts the BullMQ workers in the same process as the HTTP server. `computeFormMetrics` is synchronous, so each capture blocks request handling and SSE heartbeats for its duration.
- Files: `apps/api/src/workers/analysisProcessor.ts` (`measureCapture`), `apps/api/src/metrics/computeFormMetrics.ts`, `apps/api/src/index.ts`
- Cause: Synchronous geometry over the full keypoint series, with `ANALYSIS_WORKER_CONCURRENCY = 5` in one process.
- Improvement path: Run the worker as a separate process (the `SERVICE_NAME=worker` setting already exists in `env.ts`), or move metrics to a worker thread.

**Every status change re-reads the row and publishes:**

- Problem: `AnalysisStateService.publishSnapshot` runs a `findUnique` on each stage change and each terminal transition, plus a Redis publish per event.
- Files: `apps/api/src/services/analysisStateService.ts`
- Cause: Snapshot is re-fetched instead of using the values just written.
- Improvement path: Build the event from the data already in hand in `advanceStage`, `completeRunWithResult` and `failRun`.

**Keypoints stored as Postgres Bytes:**

- Problem: Each capture is a gzip blob in `pose_captures.keypoints`, read in full by the worker and by any row query that includes it.
- Files: `packages/database/prisma/models/pose-capture.prisma`, `apps/api/src/services/analysisStateService.ts` (`getCaptureForJob`)
- Cause: No object storage for captures, so the database carries the payload.
- Improvement path: Store captures in R2 (already configured for avatars) and keep a key on the row.

**Unbounded SSE connections:**

- Problem: `openSseStream` has no limit on concurrent streams per user or per process. Each stream holds a response open with a 15-second heartbeat.
- Files: `apps/api/src/lib/sse.ts`, `apps/api/src/services/analysisStreamService.ts`
- Cause: No connection accounting.
- Improvement path: Cap streams per user and close streams that have been open past the analysis stuck timeout.

## Fragile Areas

**Module-level side effects on import:**

- Files: `apps/api/src/config/env.ts` (parses `process.env` and throws on import), `apps/api/src/lib/redis.ts` (opens connections on import), `apps/api/src/lib/queue.ts` (creates queues on import), `apps/api/src/lib/llm/index.ts` (caches a provider)
- Why fragile: Importing any module that reaches `queue.ts` or `redis.ts` opens Redis connections. Unit tests have to mock these modules to stay free of I/O.
- Safe modification: Keep new I/O behind factory functions or lazy getters, the same way `getPrismaClient()` is used.
- Test coverage: Unit tests mock them, but there is no test that proves a unit test cannot reach Redis.

**Analysis state machine spans five files:**

- Files: `apps/api/src/services/analysisStateService.ts`, `apps/api/src/services/captureService.ts`, `apps/api/src/services/analysisStreamService.ts`, `apps/api/src/workers/analysisProcessor.ts`, `apps/api/src/workers/reaperProcessor.ts`, `apps/api/src/utils/analysisProgress.ts`
- Why fragile: Stage order, progress percentages and terminal rules are split between the worker, the stream and the reaper. The stream drops non-terminal events with lower percentages (`streamProgressToSink`), so a bad ordering elsewhere is hidden.
- Safe modification: Change `progressPercent` and the status event schema in `packages/common` together, then update `analysisStateService` and the integration tests in `apps/api/tests/integration/recordedSetAnalysis/`.
- Test coverage: Integration tests cover the flow end to end; there is no test for a Redis outage during publish.

**Stuck-run budget is coupled to several env values:**

- Files: `apps/api/src/config/env.ts` (`ANALYSIS_COMPUTE_MARGIN_MS`, `ANALYSIS_MAX_PROCESSING_MS`, cross-field `superRefine`), `apps/api/src/lib/queue.ts`, `apps/api/src/workers/reaperProcessor.ts`
- Why fragile: `ANALYSIS_STUCK_TIMEOUT_MS` must exceed the retry budget, and the reaper interval adds to it. Raising `ANALYSIS_MAX_ATTEMPTS` without re-checking the budget fails startup.
- Safe modification: Change the constants and the `superRefine` checks together, and update `apps/api/.env.example`.

**Rubric and metrics versioning:**

- Files: `apps/api/src/metrics/rubrics/index.ts` (`RUBRIC_VERSION = "rubric-v2"`), `apps/api/src/metrics/rubrics/*.ts`, `apps/api/scripts/form-calibration/run.ts`
- Why fragile: CLAUDE.md says rubric values change only with a version bump and that calibration evidence lives in `05-CALIBRATION.md`. Neither `05-RUBRICS.md` nor `05-CALIBRATION.md` is among the tracked files, so the calibration basis for thresholds is not in the repo.
- Safe modification: Bump `RUBRIC_VERSION` for any threshold change and re-run `apps/api/scripts/form-calibration/run.ts`. Restore or locate the calibration document before changing thresholds.

**Request validation mutates Express request objects:**

- Files: `apps/api/src/middlewares/validateSchema.ts`
- Why fragile: `query` is replaced with `Object.defineProperty`, a workaround for Express 5 where `req.query` is a getter. Any middleware that reads `req.query` before validation sees the raw value.
- Safe modification: Keep validation first in every route chain, as `routes/recordedSetAnalysis.ts` does.

**Stored feedback and the worker depend on `recordedSetId` as the seed:**

- Files: `apps/api/src/workers/analysisProcessor.ts` (`composeFeedback` call), `apps/api/src/metrics/composeFeedback.ts`
- Why fragile: Template selection is deterministic only because the seed is the recorded set id. Changing the seed scheme changes wording for existing sets on retry.
- Safe modification: Keep the seed stable, or bump the template version with the rubric version.

**Native app fails at import without its API base:**

- Files: `apps/native/src/api/client.ts`
- Why fragile: `EXPO_PUBLIC_API_BASE_URL` is read at module load and throws if missing, so any screen importing the client crashes at startup with no screen-level message.
- Safe modification: Validate the variable in one place at app start and show an error screen.

## Scaling Limits

**Daily analysis and generation caps:**

- Current capacity: `FORM_ANALYSIS_DAILY_CAP` default 15 (max 30), `FORM_ANALYSIS_DAILY_RETRY_CAP` default 5 (max 10), `AI_GENERATION_DAILY_CAP` default 10 (max 20).
- Limit: Caps are enforced per user by counting rows in a rolling 24-hour window. Each count scans the user's rows, and the analysis cap joins through `recorded_sets`.
- Scaling path: Index `pose_captures` by `created_at` with the recorded set's user, or keep a per-day counter row.

**Single BullMQ concurrency per process:**

- Current capacity: 5 analysis jobs per process (`ANALYSIS_WORKER_CONCURRENCY`) and 1 maintenance job.
- Limit: The worker shares the HTTP process, so throughput rises only with more API instances, each of which also raises the rate-limit state problem described above.
- Scaling path: Separate the worker process and scale it on queue depth.

**Redis for the progress bus:**

- Current capacity: One subscriber connection per API process (`subscriber` in `apps/api/src/lib/progressBus.ts`) plus one publisher connection.
- Limit: Each process holds all channel subscriptions. Redis pub/sub has no delivery guarantee, so an event published during a reconnect is lost. The stream falls back to a snapshot only when it first connects.
- Scaling path: Add a periodic snapshot refresh to the SSE stream, or use Redis Streams.

## Dependencies at Risk

**Anthropic SDK model defaults:**

- Risk: `LLM_MODEL_PRIMARY` and `LLM_MODEL_FALLBACK` default to `claude-sonnet-5-5` in `apps/api/src/config/env.ts`. Model identifiers change, and a retired ID fails every generation.
- Impact: Workout generation returns `UNAVAILABLE` with no fallback if both IDs are retired.
- Migration plan: Pin model IDs per environment, and verify each ID against the current Anthropic model list before release.

**`react-native-vision-camera` and `react-native-fast-tflite`:**

- Risk: Native modules that require a custom dev build (see `apps/native/app.json` and the EAS config). Upgrades are coupled to Expo SDK upgrades.
- Impact: Camera and pose detection break on any SDK bump that is not matched by the native module versions.
- Migration plan: Upgrade through the `upgrading-expo` flow and rebuild the dev client before testing pose capture.

## Missing Critical Features

**No account data export or deletion:**

- Problem: Neither a delete nor an export route exists for user data, including biometric pose captures.
- Blocks: Privacy-notice commitments and store review requirements for account deletion.

**Health check covers the database only:**

- Problem: `apps/api/src/routes/health.ts` runs `SELECT 1` against Postgres and nothing else. Redis and R2 reachability are not reported, so a broken queue still returns `status: "ok"`.
- Blocks: Reliable alerting on queue outages and rollout gating that depends on queue health.

## Test Coverage Gaps

**Native app has no tests:**

- What's not tested: No test files exist under `apps/native`. Pose capture, token refresh in `apps/native/src/api/client.ts` and the execution hook are unverified by automation.
- Files: `apps/native/src/api/client.ts`, `apps/native/src/hooks/usePoseCheck.ts`, `apps/native/src/hooks/useWorkoutPlanExecution.ts`
- Risk: Refresh and 401/403 handling regressions reach users unnoticed.
- Priority: High

**Concurrency paths in the API:**

- What's not tested: Concurrent refresh with the same token, concurrent generation requests against the daily cap, and concurrent retry requests.
- Files: `apps/api/src/services/refreshTokenService.ts`, `apps/api/src/services/workoutGenerationService.ts`, `apps/api/src/services/analysisStateService.ts`
- Risk: The race conditions above ship undetected.
- Priority: High

**Redis outage behavior:**

- What's not tested: Publish and enqueue behavior when Redis is down or reconnecting, including the misleading comments noted above.
- Files: `apps/api/src/lib/progressBus.ts`, `apps/api/src/services/captureService.ts`
- Risk: The enqueue failure path and the stream fallback are untested under a real outage.
- Priority: Medium

**Avatar upload and URL validation:**

- What's not tested: Presigned URL constraints and the `avatarUrl` host restriction (not enforced, so nothing to test yet).
- Files: `apps/api/src/services/userService.ts`, `packages/common/src/validations/user.ts`
- Risk: The unbounded upload and arbitrary URL issues in the security section stay in place.
- Priority: Medium

**Rate limiter behavior behind a proxy:**

- What's not tested: The limiter keyed by client IP, and refresh and logout are not covered by the limiter at all.
- Files: `apps/api/src/middlewares/authRateLimiter.ts`
- Risk: Limits may not apply as intended in production.
- Priority: Medium

---

*Concerns audit: 2026-12-13*
