---
last_mapped_commit: fe3944130331739eb0734d4fc37120f342b5ab39
last_mapped_at: 2026-12-13
---
# External Integrations

**Analysis Date:** 2026-12-13

## APIs & External Services

**LLM (Anthropic Claude):**

- Used for AI workout plan generation (`apps/api/src/services/workoutGenerationService.ts`) through a provider abstraction in `apps/api/src/lib/llm/`
  - Provider implementation: `apps/api/src/lib/llm/anthropicProvider.ts` (`AnthropicProvider.generateWorkoutPlan`)
  - Provider factory: `apps/api/src/lib/llm/index.ts` (`getLlmProvider`, singleton; throws `LlmError("UNAVAILABLE")` when no key is configured)
  - Types and error codes: `apps/api/src/lib/llm/types.ts`
- SDK: `@anthropic-ai/sdk` ^1.4.0. Calls use `client.messages.parse` with `zodOutputFormat(...)` structured output and `output_config.effort`.
- Models: primary and fallback model IDs from `LLM_MODEL_PRIMARY` and `LLM_MODEL_FALLBACK` (both default `claude-sonnet-5-5`). Effort levels from `LLM_EFFORT_PRIMARY` (default `medium`) and `LLM_EFFORT_FALLBACK` (default `high`).
- Retry policy: SDK retries disabled (`maxRetries: 0`) at client construction and per request; retry and fallback are handled by the service. Timeouts: `LLM_PRIMARY_TIMEOUT_MS` (15000), `LLM_FALLBACK_TIMEOUT_MS` (25000), overall `AI_GENERATION_DEADLINE_MS` (60000).
- Quotas: `AI_GENERATION_DAILY_CAP` (default 10), applied to plan generation.
- Auth: `ANTHROPIC_API_KEY` (required when `NODE_ENV=production`; optional in other environments, in which case generation returns `UNAVAILABLE`).
- Tests: `apps/api/tests/unit/lib/llm/anthropicProvider.test.ts` (unit, no network). The CI key is a dummy value.
- Eval and calibration tooling: `apps/api/scripts/workout-eval/` (`yarn eval:workouts`, reads `apps/api/.env`, writes results to a gitignored folder) and `apps/api/scripts/form-calibration/` (`yarn calibrate:form`).

**Email (Resend):**

- Sends transactional email from `mail.cali-ai.com` through the `EmailTransport` type in `apps/api/src/lib/email/`. Only `resendTransport.ts` imports the `resend` SDK; `FakeTransport` keeps messages in memory for development and tests.
- `EMAIL_TRANSPORT` selects the transport (default `fake`). Production requires `resend` and `RESEND_API_KEY`.
- Templates: plain functions in `apps/api/src/lib/email/templates/`, rendered by the worker.
- One-time codes: `apps/api/src/services/emailCodeService.ts` issues and verifies them, stored as HMAC-SHA256 hashes keyed with `EMAIL_CODE_SECRET` in `EmailCode`. Only the newest code per user and purpose works, even if its email failed. Two separate limits apply per user and purpose over 24 hours: `EMAIL_CODE_DAILY_CAP` (default 10) counts only emails that Resend accepted (`sentAt`), and `EMAIL_CODE_DAILY_MAX_WRONG_GUESSES` (default 50) counts wrong guesses on every code. The cooldown applies to every issued code. A code is never deleted because its email failed. Email verification, password reset and account deletion use it.

**Form pose estimation (on device, no server call):**

- MediaPipe pose landmarker (`react-native-mediapipe-posedetection`) runs on the phone.
- Model bundled in `apps/native/assets/models/` (`pose_landmarker_full.task`). Pose code in `apps/native/src/pose/`.
- Only keypoints are sent to the API (`POST /api/recorded-sets/:id/capture`); no video upload is part of the Phase 1 capture flow.

**Speech (on device):**

- `expo-speech` for spoken coaching cues in `apps/native`. No network service.

## Data Storage

**Databases:**

- PostgreSQL (version 18 in CI and docker-compose; `postgres:18-alpine`)
  - Dev: `localhost:5434` (`docker-compose.yaml` service `postgres-dev`, database `app_dev`)
  - Test: `localhost:5433` (service `postgres-test`, database `app_test`)
  - Connection: `DATABASE_URL` (validated as a URL in `apps/api/src/config/env.ts`; also read by `packages/database/prisma.config.ts`)
  - ORM: Prisma 7 with the `@prisma/adapter-pg` driver adapter (`packages/database/src/prisma.ts`, `PrismaPg({ connectionString })`)
  - Client singleton: `getPrismaClient`, `connectPrisma`, `disconnectPrisma` exported from `packages/database/src/index.ts`. Generated client output: `packages/database/generated/prisma`.
  - Schema: `packages/database/prisma/schema.prisma` (generator `prisma-client`, provider `postgresql`), models under `packages/database/prisma/models/`, enums in `packages/database/prisma/enums.prisma`
  - Migrations: `packages/database/prisma/migrations/`. Scripts in `packages/database/package.json`: `db:migrate:dev`, `db:migrate:deploy`, `db:migrate:reset`, `db:seed` (seed at `packages/database/prisma/seed.ts`), `db:studio`.
  - Test isolation: integration tests run against the `:5433` database and apply migrations in `apps/api/tests/globalSetup.ts`; `apps/api/tests/setup.ts` asserts `NODE_ENV=test` and a `_test` database name.

**Redis:**

- Redis 7 (`redis:7-alpine`); dev `localhost:6379`, test `localhost:6380` (docker-compose). CI uses `redis://localhost:6379`.
- Connection: `REDIS_URL` (default `redis://localhost:6379`), read in `apps/api/src/config/env.ts`.
- Clients: `apps/api/src/lib/redis.ts`
  - `redisConnection`: shared client with `maxRetriesPerRequest: 1` and `enableOfflineQueue: false` (publishing and queue operations from the API process)
  - `createRedisConnection()`: dedicated connections with `maxRetriesPerRequest: null` for BullMQ workers and pub/sub subscribers
- Uses:
  - BullMQ queues and workers (see Background Jobs below)
  - Pub/sub for analysis progress: `apps/api/src/lib/progressBus.ts` publishes and subscribes on channels named `analysis:recorded-set:<id>`; events validated with `analysisStatusEventSchema` from `@repo/common`
  - Used by SSE streaming in `apps/api/src/lib/sse.ts`

**File Storage:**

- Cloudflare R2 (S3-compatible object storage), used for avatar storage
  - Client: `apps/api/src/lib/r2.ts` (`S3Client`, region `auto`, endpoint `https://<R2_ACCOUNT_ID>.r2.cloudflarestorage.com`)
  - Transport: `NodeHttpHandler` with keep-alive agent (15 sockets, 5 free), connection timeout 5 s, request timeout 10 s, `maxAttempts: 5`
  - Checksums: `WHEN_REQUIRED` for request and response
  - Upload flow: `apps/api/src/services/userService.ts` uses `PutObjectCommand` and `getSignedUrl` (presigned upload URL returned by `POST /api/user/me/avatar-upload-url`; route in `apps/api/src/routes/user.ts`)
  - Public read: objects served from `R2_PUBLIC_DOMAIN` (scheme stripped by env transform). `avatarUrl` is stored on the user record.
  - Env vars: `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_DOMAIN`. All required at startup.
- Local device storage: `expo-image-picker` and `expo-image-manipulator` process images before upload (`apps/native`).

**Caching:**

- No dedicated cache layer. Redis is used for queues and pub/sub only.
- Client-side: `@tanstack/react-query` in `apps/native`, persisted tokens in `expo-secure-store`, plus `@react-native-async-storage/async-storage`.

## Background Jobs

**BullMQ (on Redis):**

- Queue names in `apps/api/src/lib/queues/`:
  - `form-analysis` (job `analyze-capture`, payload `{ recordedSetId, captureId }`): default attempts `ANALYSIS_MAX_ATTEMPTS` (default 3), exponential backoff from `ANALYSIS_BACKOFF_DELAY_MS` (default 2000), `removeOnComplete` count 1000, `removeOnFail` count 5000
  - `analysis-maintenance` (job `reap-stuck-analyses`): single attempt; runs the stuck-job reaper every `ANALYSIS_REAPER_INTERVAL_MS` (default 15000), marking PROCESSING jobs stuck beyond `ANALYSIS_STUCK_TIMEOUT_MS` (default 150000) as failed and deleting PENDING sets with no capture older than `ANALYSIS_PENDING_TIMEOUT_MS` (default 3600000)
  - `account-cleanup` (job `delete-user-files`): runs 15 minutes after an account deletion and removes the user's files from R2; 10 attempts with exponential backoff, failed jobs are kept
  - `email` (job `send-email`, payload `{ to, codeId?, template, variables }`): 5 attempts over about 2 minutes, permanent Resend errors are not retried, the job ID is the idempotency key, sends are limited to 5 a second, a job whose code is no longer active is skipped, and finished jobs are removed at once because they can hold a code
- Worker: `apps/api/src/workers/index.ts` (`startWorkers`). Analysis and email worker concurrency 5; maintenance and account cleanup workers concurrency 1. Processors: `apps/api/src/workers/analysisProcessor.ts`, `apps/api/src/workers/reaperProcessor.ts`.
- Worker process: same bundle with `SERVICE_NAME=worker` (see `apps/api/.env.example`).
- Logging in worker uses a child logger per job (see `apps/api/src/lib/logger.ts`).

## Authentication & Identity

**Auth Provider:**

- Custom, plus Google sign-in on the API (the app doesn't use it yet).
  - Google: `POST /api/auth/nonce`, then `POST /api/auth/social` with an ID token, verified in `apps/api/src/lib/oidc/` against `GOOGLE_CLIENT_IDS` (empty turns it off). Accounts are linked through `UserIdentity`, never by email
  - Passwords: `bcrypt` (`apps/api/src/services`), stored as `User.passwordHash`
  - Access tokens: JWT signed with `JWT_SECRET` (min 32 chars), lifetime `JWT_EXPIRES_IN` (default `15m`) via `jsonwebtoken`
  - Refresh tokens: lifetime `REFRESH_TOKEN_EXPIRES_IN` (default `7d`), stored server-side in the `RefreshToken` model with reuse detection (integration-tested)
  - Middleware: `apps/api/src/middlewares/auth/authentication.ts` (`authenticateToken`, and `authenticateAllowingUnverified` for the few routes unverified users need; both also check that the user still exists and that the token's `sessionVersion` is current), `optionalAuth.ts`, `authorization.ts` (role checks using `Role` from `@repo/db`)
  - Rate limiting on auth routes: `apps/api/src/middlewares/rateLimiters/auth.ts` (10 requests per 15 minutes; disabled when `NODE_ENV=test`)
  - Routes: `apps/api/src/routes/auth.ts`, `apps/api/src/routes/emailVerification.ts`, `apps/api/src/routes/passwordReset.ts`; account deletion is in `apps/api/src/routes/user.ts`
- Client-side: tokens stored with `expo-secure-store` in `apps/native/src/api/tokenStore.ts`. The API client (`apps/native/src/api/client.ts`) attaches `Authorization: Bearer` and calls a registered handler on unauthenticated responses.

## Monitoring & Observability

**Error Tracking:**

- None detected. No Sentry, Datadog, or similar SDK in the workspaces.

**Logs:**

- `pino` structured logger, `apps/api/src/lib/logger.ts`. Base fields `service` and `env`. Sensitive keys redacted (`password`, `newPassword`, `passwordHash`, `token`, `refreshToken`, `apiKey`, authorization and cookie headers).
- HTTP access logs: `pino-http` mounted in `apps/api/src/app.ts` (auto-logging disabled under `test`).
- Dev output: `pino-pretty` transport (development only). Production writes JSON to stdout.
- Log level: `LOG_LEVEL` override; defaults to `info` in production and `debug` otherwise.
- Mobile logs: `console` only; no remote log shipping detected.

## Health & API Docs

- Health endpoint: `GET /api/health` (`apps/api/src/routes/health.ts`). CI smoke test checks `"status":"ok"`.
- OpenAPI document: `GET /api/openapi.json` (`apps/api/src/routes/openapi.ts`). Scalar UI via `@scalar/express-api-reference`. Registry in `apps/api/src/openapi/`.

## CI/CD & Deployment

**Hosting:**

- API: Not specified in the repository. Build artifact is `apps/api/dist/index.js` (`yarn build`, `yarn start`). No Dockerfile or platform config found for the API.
- Mobile: Expo Application Services (EAS Build and Submit). Project owner `benagami`, EAS project ID in `apps/native/app.json`. Profiles in `apps/native/eas.json`. Bundle IDs: iOS `com.benagami.caliai`, Android `com.cali.ai`.
- Local infrastructure: Docker Compose (`docker-compose.yaml`).

**CI Pipeline:**

- GitHub Actions, `.github/workflows/ci.yml`. Triggers: push to `main`, all pull requests.
- Services: `postgres:18-alpine` on `:5432` and `redis:7-alpine` on `:6379`.
- Steps: install (`yarn install --frozen-lockfile`), build, `yarn format:check`, `yarn knip`, `yarn deps:lint`, lint, `check-types`, `yarn workspace api test:unit`, `yarn workspace api test:integration`, and a production boot smoke test of `apps/api/dist/index.js` with a health check and SIGTERM shutdown check.
- CI uses dummy values for `JWT_SECRET`, `ANTHROPIC_API_KEY`, and R2 variables (set in the workflow `env` block).

## Environment Configuration

**Required env vars (API, per `apps/api/src/config/env.ts`):**

- `DATABASE_URL`, `JWT_SECRET`, `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_DOMAIN`, `EMAIL_CODE_SECRET`
- `ANTHROPIC_API_KEY`, `RESEND_API_KEY` and `EMAIL_TRANSPORT=resend` (required in production)

**Required env vars (native):**

- `EXPO_PUBLIC_API_BASE_URL`

**Optional with defaults:** `PORT`, `SERVICE_NAME`, `LOG_LEVEL`, `NODE_ENV`, `JWT_EXPIRES_IN`, `REFRESH_TOKEN_EXPIRES_IN`, `REDIS_URL`, `CORS_ALLOWED_ORIGINS`, `ANALYSIS_*`, `LLM_*`, `AI_GENERATION_*`, `FORM_ANALYSIS_*`, `EMAIL_*`, `GOOGLE_CLIENT_IDS`. Full list in `apps/api/.env.example`.

**Secrets location:**

- Local: `apps/api/.env`, `apps/api/.env.test`, `packages/database/.env`, `packages/database/.env.test`, `apps/native/.env` (all gitignored). Templates: `apps/api/.env.example`, `packages/database/.env.example`.
- CI: GitHub Actions workflow `env` block in `.github/workflows/ci.yml` (dummy values only).
- Production secret store: not defined in the repository.
- Note: `apps/native/src/api/client.ts` reads `EXPO_PUBLIC_*` values, which are embedded in the client bundle and must never hold secrets.

## Webhooks & Callbacks

**Incoming:**

- None. No webhook endpoints detected in `apps/api/src/routes/`.

**Outgoing:**

- None. The API calls Anthropic, Cloudflare R2 and Resend only.

## Real-Time Streaming

- Server-Sent Events: `GET /api/recorded-sets/:id/status` streams analysis progress (`apps/api/src/lib/sse.ts`, route in `apps/api/src/routes/recordedSetAnalysis.ts`), backed by the Redis pub/sub bus in `apps/api/src/lib/progressBus.ts`.
- Client: `react-native-sse` in `apps/native/src/hooks/useAnalysisStatus.ts` (reconnects on its own for non-status errors).

## Push & Device Notifications

- `expo-notifications` for local scheduled workout reminders (`apps/native/src/hooks/useNotificationReminder.ts`). No push service (FCM/APNs token registration) detected.

---

*Integration audit: 2026-12-13*
