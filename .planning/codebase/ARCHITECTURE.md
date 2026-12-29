---
last_mapped_commit: fe3944130331739eb0734d4fc37120f342b5ab39
last_mapped_at: 2026-12-13
---
<!-- refreshed: 2026-12-13 -->

# Architecture

**Analysis Date:** 2026-12-13

## System Overview

```text
┌─────────────────────────────────────────────────────────────────────┐
│                 Native client (apps/native, Expo Router)             │
│  app/ screens → src/hooks (React Query) → src/api/endpoints         │
│  pose on device: src/pose/ (MediaPipe) → src/state/recordedSetStore │
└───────────────┬───────────────────────────────────▲─────────────────┘
                │ REST JSON / gzip capture          │ SSE status stream
                ▼                                   │
┌─────────────────────────────────────────────────────────────────────┐
│             API process (apps/api, Express 5, src/index.ts)         │
│  routes/ → middlewares/ → controllers/ → services/ → Prisma         │
│                                  │                                  │
│   lib/progressBus.ts (Redis pub/sub)   lib/queues/ (BullMQ enqueue) │
└───────────────┬───────────────────────────────┬─────────────────────┘
                │                               │
                ▼                               ▼
┌──────────────────────────────┐   ┌──────────────────────────────────┐
│ Postgres (Prisma 7)          │   │ Redis: BullMQ queues + pub/sub   │
│ packages/database            │   │ form-analysis, analysis-maint.   │
└──────────────────────────────┘   └───────────────┬──────────────────┘
                ▲                                  │
                │ results, state                   ▼
┌───────────────┴──────────────────────────────────────────────────────┐
│ Workers (apps/api/src/workers/, started in the same process)        │
│ analysisProcessor → metrics/ (pure) → composeFeedback → services    │
│ reaperProcessor   → fails PROCESSING sets past the stuck timeout    │
└──────────────────────────────────────────────────────────────────────┘
```

Shared contracts live in `packages/common` (`@repo/common`, Zod schemas). The Prisma client and generated enums live in `packages/database` (`@repo/db`). Video is never stored; pose keypoints are the only capture payload.

## Pattern Overview

**Overall:** Layered modular monolith (API) with an in-process BullMQ worker, plus a feature-sliced Expo Router client that uses a thin data layer.

**Key Characteristics:**

- Strict three-tier API flow: route → controller → service → Prisma. Services are classes exposed as default-exported singletons (e.g. `recordedSetService` in `apps/api/src/services/recordedSetService.ts`).
- Deterministic form analysis: score, band, dimensions, findings and feedback are computed in pure TypeScript (`apps/api/src/metrics/`). No LLM call exists in the analysis path.
- The LLM is used only for AI workout-plan generation, through the provider interface in `apps/api/src/lib/llm/`.
- Asynchronous analysis: `POST /api/recorded-sets/:id/capture` returns 202, a BullMQ job runs the metrics pipeline, and progress is streamed over SSE. Redis pub/sub bridges worker events to the HTTP process.
- Shared Zod schemas define each boundary once: `packages/common/src/schemas/` is imported by both `apps/api` and `apps/native`.
- Server-side state machine: `RecordedSet.processingStatus` moves PENDING → PROCESSING → COMPLETED | FAILED, with retries tracked separately.

## Layers

**Routes (HTTP surface):**

- Purpose: map paths to middleware chains and controllers; declare request validation.
- Location: `apps/api/src/routes/`
- Contains: one router per resource (`auth.ts`, `user.ts`, `exercise.ts`, `workoutPlan.ts`, `recordedSet.ts`, `recordedSetAnalysis.ts`, `health.ts`, `openapi.ts`). `routes/index.ts` mounts them under `/api`.
- Depends on: `middlewares/`, `controllers/`, `@repo/common` schemas.
- Used by: `apps/api/src/app.ts`.
- Note: `recordedSetAnalysis` router is mounted on the same `/recorded-sets` prefix as `recordedSet`, so capture, status and retry endpoints sit beside CRUD endpoints.

**Middleware:**

- Purpose: cross-cutting request handling (security headers, CORS, body limits, auth, validation, errors).
- Location: `apps/api/src/middlewares/`
- Contains: `auth/authentication.ts` (`authenticateToken`), `auth/authorization.ts` (role checks), `auth/optionalAuth.ts`, `rateLimiters/` (`createRateLimiter.ts`, `auth.ts`, `accountDeletion.ts`, `index.ts`), `validateSchema.ts` (Zod over `{ body, query, params }`), `rejectOversizedBody.ts`, `gunzipCaptureBody.ts`, `errorHandler.ts`.
- Depends on: `utils/`, `errors/`, `config/env.ts`.
- Used by: routes.

**Controllers (HTTP adapters):**

- Purpose: read validated input from `req`, call one service, and shape the HTTP response.
- Location: `apps/api/src/controllers/`
- Contains: `auth.ts`, `user.ts`, `exercise.ts`, `workoutPlan.ts`, `recordedSet.ts`, `recordedSetAnalysis.ts`.
- Depends on: services, `utils/requireUserUuid.ts`, `lib/sse.ts` (SSE only).
- Used by: routes.
- Pattern: plain `async` functions, no try/catch; Express 5 forwards rejections to `errorHandler`.

**Services (business logic and data access):**

- Purpose: enforce rules, orchestrate state transitions, and perform all Prisma access.
- Location: `apps/api/src/services/`
- Contains: `authService.ts`, `refreshTokenService.ts`, `userService.ts`, `bodyMetricService.ts`, `aiPrerequisitesService.ts`, `exerciseService.ts`, `workoutPlanService.ts`, `workoutGenerationService.ts`, `recordedSetService.ts`, `captureService.ts`, `analysisStateService.ts`, `analysisStreamService.ts`, `analysisResultQueryService.ts`, `formAnalysisResultService.ts`.
- Depends on: `@repo/db` (`getPrismaClient()`), `lib/queues/`, `lib/progressBus.ts`, `lib/llm/`, `errors/`, `utils/`.
- Used by: controllers and workers.
- Pattern: services read Prisma through a lazy `private get prisma()` getter (`recordedSetService.ts`), which keeps unit tests able to rewire the client per call.

**Metrics (pure form analysis):**

- Purpose: turn a pose capture into dimension scores, a band, reps, findings and feedback text.
- Location: `apps/api/src/metrics/`
- Contains: `preprocess.ts` (capture series, side selection), `trackability.ts`, `segmentReps.ts`, `geometry.ts`, `scoring.ts`, `selectFindings.ts`, `computeFormMetrics.ts`, `composeFeedback.ts`, and `rubrics/` (one file per exercise: `pushUp.ts`, `pullUp.ts`, `dip.ts`, `squat.ts`, plus `shared.ts`, `types.ts`, `index.ts`).
- Depends on: `@repo/common` types only. Has no I/O and no logger, and must not import Prisma, Redis or `pino`.
- Used by: `workers/analysisProcessor.ts`.
- Versioning: `RUBRIC_VERSION` in `rubrics/index.ts`. Results store `metrics-v2`, `rubric-v2` and `feedback-templates-v1` (per `docs/architecture.md`).

**Workers (asynchronous execution):**

- Purpose: run the analysis pipeline and the stuck-job reaper off the request path.
- Location: `apps/api/src/workers/`
- Contains: `index.ts` (`startWorkers`, `stopWorkers`), `analysisProcessor.ts` (`processAnalysisJob`, `onAnalysisJobFailed`), `reaperProcessor.ts` (`processReapJob`).
- Depends on: `lib/queues/`, `lib/redis.ts`, `metrics/`, services, `utils/captureCodec.ts`.
- Used by: `apps/api/src/index.ts`, which calls `startWorkers()` before `app.listen`.

**Infrastructure libraries:**

- Purpose: wrap external clients behind small modules.
- Location: `apps/api/src/lib/`
- Contains: `logger.ts` (pino), `redis.ts` (`redisConnection` and `createRedisConnection`), `queues/` (one file per BullMQ queue, plus `closeQueues`), `progressBus.ts` (Redis pub/sub per recorded set), `sse.ts` (`openSseStream`), `r2.ts` (Cloudflare R2 for avatars), `llm/` (Anthropic provider), `shutdown.ts`.

**Shared contracts:**

- Purpose: one definition of every shape crossing the API boundary.
- Location: `packages/common/src/schemas/` (`recordedSet.ts`, `workoutPlan.ts`, `poseCapture.ts`, `formAnalysis.ts`, `analysis.ts`, `auth.ts`, `user.ts`, `bodyMetric.ts`, `exercise.ts`, `pagination.ts`, and more), plus constants in `packages/common/src/constants/` (`apiErrors.ts`, `form.ts`, `messages.ts`) and pure shared functions in `packages/common/src/logic/` (`formSetup.ts`, `formSetEnd.ts`, `formFeedback.ts`, `poseCapture.ts`, `aiPrerequisites.ts`).
- Depends on: `zod`.
- Used by: `apps/api` and `apps/native`.

**Persistence:**

- Purpose: typed access to Postgres.
- Location: `packages/database/src/`: `prisma.ts` (`getPrismaClient`, `connectPrisma`, `disconnectPrisma`) and `index.ts` (re-exports the generated client and enums).
- Schema: `packages/database/prisma/schema.prisma` plus `prisma/models/*.prisma` and `prisma/enums.prisma`. Migrations are under `prisma/migrations/`.

**Native client (apps/native):**

- Purpose: screens, camera and pose capture, and server-state caching.
- Location: `apps/native/app/` (Expo Router screens), `apps/native/src/`.
- Layers, top to bottom:
  - Screens: `app/(auth)/`, `app/(main)/`, `app/(main)/(tabs)/`. Screens stay thin.
  - Hooks: `src/hooks/queries/` and `src/hooks/mutations/` wrap React Query. Screen-level orchestration lives in hooks such as `src/hooks/useWorkoutPlanExecution.ts` and `src/hooks/useRecordedSet.ts`.
  - Endpoints: `src/api/endpoints/` (`auth.ts`, `user.ts`, `exercises.ts`, `workoutPlans.ts`, `recordedSets.ts`), with query keys in `src/api/keys.ts`.
  - Transport: `src/api/client.ts` (fetch with timeout, Bearer token, gzip for capture bodies via `fflate`, 401 handler), `src/api/tokenStore.ts`, `src/api/errors.ts`.
  - Context: `src/context/AuthContext.tsx`, `ThemeContext.tsx`, `AnalysisTrackerContext.tsx`.
  - Local stores: `src/state/recordedSetStore.ts`, `generatedPlanStore.ts`, `pickedExerciseStore.ts`. These hold UI or in-flight data that never crosses the API boundary.
  - Pose: `src/pose/` (`usePoseSource.ts`, `useMediaPipePose.ts`, `types.ts`) feeds keypoints into the recording flow.

## Data Flow

### Primary Request Path (form analysis, from set end to feedback)

1. The screen `apps/native/app/(main)/record-set.tsx` drives recording. Keypoints are buffered on device (`src/pose/`), and no video is kept.
2. The client gzips the payload (`src/api/client.ts`) and calls `POST /api/recorded-sets/:id/capture`.
3. `routes/recordedSetAnalysis.ts` applies `authenticateToken`, `rejectOversizedBody`, `express.raw` (gzip only), `gunzipCaptureBody`, and `validateSchema(poseCapturePayloadSchema)`.
4. `controllers/recordedSetAnalysis.ts` `submitCapture` delegates to `services/captureService.ts`, which stores a `PoseCapture`, sets the set to PROCESSING through `analysisStateService`, and enqueues `analyze-capture` on `form-analysis` (`lib/queues/`). It responds 202 with the job ID.
5. The client opens the SSE endpoint `GET /api/recorded-sets/:id/status`. `controllers/recordedSetAnalysis.ts` `streamAnalysisStatus` checks access with `analysisStreamService.assertStreamable`, then `lib/sse.ts` streams events fed by `lib/progressBus.ts` (`subscribeToAnalysisEvents`).
6. The worker `workers/analysisProcessor.ts` `processAnalysisJob` decodes the capture (`utils/captureCodec.ts`), runs `computeFormMetrics`, and short-circuits to camera advice if the set is `UNTRACKABLE`. Otherwise it loads the previous scored set via `analysisResultQueryService.getPreviousSet`, runs `composeFeedback`, and persists through `formAnalysisResultService`.
7. `analysisStateService.completeRunWithResult` writes the result with a guarded, idempotent update, so a late or duplicate job cannot overwrite a finished one. The progress bus publishes the completion event, and the set reaches COMPLETED or FAILED.
8. The client's `useAnalysisStatus` and `useAnalysisResultScreen` hooks react to the event and load the stored result from the GET analysis endpoint in `routes/recordedSetAnalysis.ts`.

### Asynchronous Recovery Path

- `workers/index.ts` upserts a repeatable job scheduler (`reap-stuck-analyses`) on the `analysis-maintenance` queue at `ANALYSIS_REAPER_INTERVAL_MS`.
- `workers/reaperProcessor.ts` calls `analysisStateService` to find PROCESSING sets older than `ANALYSIS_STUCK_TIMEOUT_MS` and mark them FAILED, then deletes PENDING sets with no capture older than `ANALYSIS_PENDING_TIMEOUT_MS`.
- Retries: `POST /api/recorded-sets/:id/analysis/retry` requeues a FAILED set from its stored capture. Job-level retries use `attempts: ANALYSIS_MAX_ATTEMPTS` with exponential backoff. `onAnalysisJobFailed` decides whether a failure is final.

### AI Workout Generation Path

1. `POST /api/workout-plans/generate` → `controllers/workoutPlan.ts` → `services/workoutGenerationService.ts`.
2. The service creates a `workoutGeneration` row, counts generations in the last 24 hours against `AI_GENERATION_DAILY_CAP`, checks consent and prerequisites (`services/aiPrerequisitesService.ts`), then calls `getLlmProvider().generateWorkoutPlan` from `lib/llm/index.ts` under the `AI_GENERATION_DEADLINE_MS` deadline.
3. The draft is checked by `utils/validateGeneratedPlan.ts` before it is returned to the client.

### Authentication Path

- `services/authService.ts` issues a JWT (`utils/generateJwtToken.ts`, payload type `types/myJwtPayload.ts`). Refresh tokens are stored and rotated by `services/refreshTokenService.ts` (`utils/generateRefreshToken.ts`).
- `middlewares/auth/authentication.ts` verifies the Bearer token and sets the user UUID. `utils/requireUserUuid.ts` reads it in controllers. The native client stores tokens in `src/api/tokenStore.ts`.

**State Management:**

- Server state: PostgreSQL via Prisma. `RecordedSet.processingStatus` is the analysis state machine.
- Queue state: BullMQ in Redis (`removeOnComplete` keeps 1000 jobs, `removeOnFail` keeps 5000).
- Client server-state cache: React Query, configured in `apps/native/app/_layout.tsx` with `staleTime` of 5 minutes and retries limited to 2, skipped on 401.
- Client local state: React Context for auth, theme and the analysis tracker; module stores in `apps/native/src/state/`.

## Key Abstractions

**Service classes with a singleton export:**

- Purpose: own a domain's rules and Prisma access.
- Examples: `apps/api/src/services/recordedSetService.ts` (`RecordedSetService`), `apps/api/src/services/workoutPlanService.ts`, `apps/api/src/services/analysisStateService.ts`.
- Pattern: class with private getters for the Prisma client, exported as a default instance.

**Rubrics as data:**

- Purpose: define per-exercise keypoints, metrics, thresholds, error tags and feedback templates.
- Examples: `apps/api/src/metrics/rubrics/pushUp.ts`, `pullUp.ts`, `dip.ts`, `squat.ts`, registered in `rubrics/index.ts` (`getRubric`).
- Pattern: adding an exercise means adding a rubric file and registering it. The pipeline itself does not change.

**Typed API errors:**

- Purpose: map failures to HTTP status and message.
- Examples: `apps/api/src/errors/ApiError.ts` (base) with `NotFoundError`, `ConflictError`, `ForbiddenError`, `UnauthorizedError`, `BadRequestError`, `PayloadTooLargeError`, `TooManyRequestsError`, `PreconditionRequiredError`, `ServiceUnavailableError`, `InternalError`. `middlewares/errorHandler.ts` turns them into responses.

**Typed LLM provider:**

- Purpose: keep the Anthropic SDK behind an interface.
- Examples: `apps/api/src/lib/llm/types.ts` (`LlmProvider`, `LlmError`, `WorkoutPlanDraft`), `apps/api/src/lib/llm/anthropicProvider.ts`.
- Pattern: `getLlmProvider()` memoizes the instance and throws `LlmError("UNAVAILABLE")` when `ANTHROPIC_API_KEY` is absent.

**Job envelope:**

- Purpose: type the data each queue carries.
- Examples: `AnalysisJobData` (`{ recordedSetId, captureId }`) in `apps/api/src/lib/queues/`.

**Progress event:**

- Purpose: one schema for progress and completion events on both the worker and the SSE stream.
- Examples: `analysisStatusEventSchema` in `packages/common/src/schemas/analysis.ts`, consumed in `apps/api/src/lib/progressBus.ts`.

## Entry Points

**API server and worker:**

- Location: `apps/api/src/index.ts`
- Triggers: `node dist/index.js` (`start` script after `tsup` build) or `tsx watch --env-file=.env src/index.ts` (`dev` script).
- Responsibilities: connect Prisma, start BullMQ workers, create the Express app, listen on `env.port`, and register shutdown handlers (`lib/shutdown.ts`).
- The worker is not a separate process. `SERVICE_NAME` (`apps/api/src/config/env.ts`) only sets the `service` field in log lines.

**Express application:**

- Location: `apps/api/src/app.ts` (`createApp`)
- Middleware order: `helmet`, `cors` (from `CORS_ALLOWED_ORIGINS`), `express.json` (100 kb), `pino-http`, the `/api` router, a 404 handler, then `errorHandler`.

**Route registry:**

- Location: `apps/api/src/routes/index.ts`
- Public: `/api/auth`, `/api/users`, `/api/exercises`, `/api/workout-plans`, `/api/recorded-sets`.
- Internal: `/api/health`. `/api` OpenAPI routes are mounted only when `NODE_ENV` is not `production`.

**Worker registry:**

- Location: `apps/api/src/workers/index.ts`
- Queues: `form-analysis` (`processAnalysisJob`, concurrency 5, job `analyze-capture`), `analysis-maintenance` (`processReapJob`, concurrency 1, repeatable `reap-stuck-analyses`) and `account-cleanup` (`processAccountCleanupJob`, concurrency 1, job `delete-user-files`, delayed 15 minutes; deletes a deleted user's R2 files).

**Mobile app root:**

- Location: `apps/native/app/_layout.tsx`
- Providers, outside in: `GestureHandlerRootView`, `QueryClientProvider`, `AuthProvider`, `ThemeProvider`, `SafeAreaProvider`, then a `Stack` with `(auth)` and `(main)` groups.

**Auth gate:**

- Location: `apps/native/app/(main)/_layout.tsx` mounts `AnalysisTrackerProvider` and the `AnalysisToast` for the whole main group. Welcome, login and register screens live in `apps/native/app/(auth)/`. The auth gate is not in this file.

**Database package:**

- Location: `packages/database/src/index.ts`. Consumed by `apps/api` only.

## Architectural Constraints

- **Threading:** Single Node.js event loop per process. The BullMQ analysis worker runs with concurrency 5 in the same process as the HTTP server, so heavy metrics work shares the event loop with request handling.
- **Global state:** Module-level singletons: `provider` in `apps/api/src/lib/llm/index.ts`, `redisConnection` in `apps/api/src/lib/redis.ts`, `formAnalysisQueue` and `maintenanceQueue` in `apps/api/src/lib/queues/`, `subscriber` and `listeners` in `apps/api/src/lib/progressBus.ts`, `running` workers in `apps/api/src/workers/index.ts`, and the `server` handle in `apps/api/src/index.ts`. `apps/api/src/config/env.ts` parses the environment once at import time.
- **Circular imports:** Not checked exhaustively. `services/recordedSetService.ts` imports `services/workoutPlanService.ts`.
- **Pure metrics boundary:** `apps/api/src/metrics/` must stay free of I/O, Prisma, Redis and logger imports. This is verified by its unit tests under `apps/api/tests/unit/metrics/`.
- **Env access:** all API configuration comes from `apps/api/src/config/env.ts`. The `process.env` reads in the API are confined to that file.
- **Client is server-agnostic:** `apps/native` imports only `@repo/common` for shared shapes and does not import `@repo/db`.

## Anti-Patterns

### Direct Prisma call in a route module

**What happens:** `apps/api/src/routes/health.ts` calls `getPrismaClient().$queryRaw` directly inside the route file.
**Why it's wrong:** It bypasses the service layer that the rest of the API follows, so any health-specific logic or failure handling lives outside the layer that owns data access.
**Do this instead:** Move the readiness probe into a small service (for example `services/healthService.ts`) and call it from the route, matching the other domains.

## Error Handling

**Strategy:** Throw typed errors in services and let Express 5 forward rejections to one handler.

**Patterns:**

- Services throw subclasses of `ApiError` from `apps/api/src/errors/`. `middlewares/errorHandler.ts` maps them to status codes and messages, and logs 5xx errors through `lib/logger.ts` as `{ err: error }`.
- Input validation runs in `middlewares/validateSchema.ts` before controllers, returning a 400 (`BAD_REQUEST`) with messages built by `utils/zodErrorMessage.ts`.
- Prisma error codes are mapped through `utils/prismaErrorCodes.ts`.
- Worker failures: `workers/analysisProcessor.ts` throws `UnrecoverableError` from BullMQ for invalid or unsupported captures (`InvalidCaptureError`, `UnsupportedCaptureError`), which skips retries. Other errors retry with backoff. `onAnalysisJobFailed` writes the final FAILED state.
- The client maps HTTP failures to `ApiError` in `apps/native/src/api/errors.ts`, and a 401 triggers `registerUnauthenticatedHandler` in `apps/native/src/api/client.ts`.

## Cross-Cutting Concerns

**Logging:** `pino` via `apps/api/src/lib/logger.ts`, with `base` fields `service` and `env`. `pino-http` is mounted in `app.ts` and disabled under `test`. Workers log through `logger.child({ jobId, recordedSetId })`.

**Validation:** Zod schemas from `packages/common/src/schemas/` are applied at the boundary by `validateSchema.ts`. The client reuses the same schemas.

**Authentication:** JWT Bearer tokens verified in `middlewares/auth/authentication.ts`; role checks in `middlewares/auth/authorization.ts`; `optionalAuth.ts` for routes that personalize when a token is present.

**Configuration:** Zod-validated in `apps/api/src/config/env.ts`. Test environment values are supplied inline from `apps/api/tests/unit/helpers/unitEnv.ts`.

**Security headers and CORS:** `helmet` and `cors` in `apps/api/src/app.ts`.

---

*Architecture analysis: 2026-12-13*
