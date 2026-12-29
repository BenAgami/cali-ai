---
last_mapped_commit: fe3944130331739eb0734d4fc37120f342b5ab39
last_mapped_at: 2026-12-13
---
# Codebase Structure

**Analysis Date:** 2026-12-13

## Directory Layout

```
cali-ai/
├── apps/
│   ├── api/                  # Express 5 REST API + BullMQ worker (TypeScript)
│   │   ├── src/              # Production source (tsup entry: src/index.ts)
│   │   ├── tests/            # Vitest: unit/ and integration/ (never under src/)
│   │   └── scripts/          # Offline evals and calibration (tsx)
│   └── native/               # React Native + Expo SDK 57 (Expo Router)
│       ├── app/              # File-based routes (screens)
│       ├── src/              # Non-route app code (@src alias)
│       ├── assets/models/    # On-device pose model (.task)
│       └── .expo-shared/     # Expo shared asset metadata
├── packages/
│   ├── common/               # @repo/common: Zod schemas and shared constants
│   ├── database/             # @repo/db: Prisma schema, migrations, client singleton
│   ├── ui/                   # @repo/ui: shared React Native component library
│   ├── eslint-config/        # Shared ESLint flat-config presets
│   └── typescript-config/    # Shared tsconfig bases
├── docs/                     # architecture.md, data-model.md, features.md, vision.md
├── scripts/pose-eval/        # Python pose-model evaluation tooling (not part of the apps)
├── patches/                  # patch-package patches (react-native-mediapipe-posedetection)
├── .claude/                  # Claude commands and project skills
├── .github/workflows/        # CI (ci.yml)
├── docker-compose.yaml       # Local Postgres (:5434 dev, :5433 test) and Redis
├── eslint.config.mjs         # Root ESLint config
├── knip.ts                   # Unused file/dependency/export detection
├── turbo.json                # Turborepo task graph
└── package.json              # Yarn workspaces root (apps/*, packages/*)
```

## Directory Purposes

**`apps/api/src/routes/`:**

- Purpose: HTTP path declarations, one router per resource.
- Contains: `auth.ts`, `user.ts`, `exercise.ts`, `workoutPlan.ts`, `recordedSet.ts`, `recordedSetAnalysis.ts`, `health.ts`, `openapi.ts`, and `index.ts` (mounts them).
- Key files: `apps/api/src/routes/index.ts` (route registry).

**`apps/api/src/controllers/`:**

- Purpose: thin HTTP adapters that call exactly one service method per handler.
- Contains: `auth.ts`, `user.ts`, `exercise.ts`, `workoutPlan.ts`, `recordedSet.ts`, `recordedSetAnalysis.ts`.

**`apps/api/src/services/`:**

- Purpose: business rules and all Prisma access.
- Contains: one `*Service.ts` per domain (`authService.ts`, `userService.ts`, `workoutPlanService.ts`, `recordedSetService.ts`, `exerciseService.ts`, ...) and analysis helpers (`captureService.ts`, `analysisStateService.ts`, `analysisStreamService.ts`, `analysisResultQueryService.ts`, `formAnalysisResultService.ts`).

**`apps/api/src/middlewares/`:**

- Purpose: request-pipeline steps.
- Contains: `auth/` (`authentication.ts`, `authorization.ts`, `optionalAuth.ts`, `index.ts`), `rateLimiters/` (`createRateLimiter.ts`, `auth.ts`, `accountDeletion.ts`, `index.ts`), `validateSchema.ts`, `rejectOversizedBody.ts`, `gunzipCaptureBody.ts`, `errorHandler.ts`.

**`apps/api/src/metrics/`:**

- Purpose: pure form-analysis engine. No I/O, no logger, no Prisma.
- Contains: `preprocess.ts`, `trackability.ts`, `segmentReps.ts`, `geometry.ts`, `scoring.ts`, `selectFindings.ts`, `computeFormMetrics.ts`, `composeFeedback.ts`, `types.ts`.
- Subdirectory: `rubrics/` with `pushUp.ts`, `pullUp.ts`, `dip.ts`, `squat.ts`, `shared.ts`, `types.ts`, `index.ts`.

**`apps/api/src/workers/`:**

- Purpose: BullMQ processors and worker lifecycle.
- Contains: `index.ts` (start and stop), `analysisProcessor.ts`, `reaperProcessor.ts`.

**`apps/api/src/lib/`:**

- Purpose: wrappers around external clients and process-wide singletons.
- Contains: `logger.ts`, `redis.ts`, `progressBus.ts`, `sse.ts`, `r2.ts`, `shutdown.ts`, `queues/` (one file per BullMQ queue, plus `index.ts` with `closeQueues`), and `llm/` (`index.ts`, `anthropicProvider.ts`, `types.ts`).

**`apps/api/src/config/`:**

- Purpose: environment parsing.
- Contains: `env.ts` (only file allowed to read the process environment).

**`apps/api/src/errors/`:**

- Purpose: typed HTTP errors.
- Contains: `ApiError.ts` (base) plus one class per status, exported through `index.ts`.

**`apps/api/src/utils/`:**

- Purpose: small, separately tested helpers.
- Contains: `pagination.ts` (`lookAheadTake`, `paginate`), `parseDate.ts` (`parseOptionalDate`), `captureCodec.ts`, `analysisProgress.ts`, `storedAnalysis.ts`, `validateGeneratedPlan.ts`, `requireUserUuid.ts`, `getUserIdByUuid.ts`, `toError.ts`, `withTimeout.ts`, `zodErrorMessage.ts`, `prismaErrorCodes.ts`, `generateJwtToken.ts`, `generateRefreshToken.ts`, `normalizeString.ts`.

**`apps/api/src/prompts/`:**

- Purpose: LLM prompt text for workout generation.
- Contains: `workoutPlanPrompt.ts`.

**`apps/api/src/openapi/`:**

- Purpose: OpenAPI registry and spec, mounted in non-production only.
- Contains: `registry.ts`, `spec.ts`, `extend.ts` (imported first in `app.ts`), `schemas.ts` (OpenAPI-only metadata on `@repo/common` schemas), `paths/*.ts` (one file per resource).

**`apps/api/src/types/`:**

- Purpose: ambient and shared API types.
- Contains: `express.d.ts` (Express type augmentation), `myJwtPayload.ts` (JWT payload type).

**`apps/api/tests/`:**

- Purpose: all API tests. The layout mirrors `src/`.
- Contains: `unit/` (no DB, no network; `pool: "threads"`), `integration/` (Supertest against real Postgres on `:5433`, `pool: "forks"`), `globalSetup.ts`, `setup.ts`.
- Subdirectories under `unit/`: `utils`, `errors`, `config`, `middlewares`, `services`, `controllers`, `metrics`, `prompts`, `workers`, `lib`, `common` (tests `@repo/common`, mirroring `packages/common/src/`), `helpers`.
- Subdirectories under `integration/`: `auth`, `builders`, `exercises`, `helpers` (including `db/` and `requestSender/`), `recordedSetAnalysis`, `recordedSets`, `users`, `workers`, `workoutPlans`.
- Fixtures: `unit/metrics/fixtures/*.json.gz` (recorded pose captures) and `manifest.json`.

**`apps/api/scripts/`:**

- Purpose: offline tools run with `tsx`, not part of the server build.
- Contains: `workout-eval/` (`run.ts`, `goldenSet.ts`), `form-calibration/run.ts`.

**`apps/native/app/`:**

- Purpose: Expo Router routes. File names define URLs; `_layout.tsx` files define navigators.
- Contains: `_layout.tsx` (root), `(auth)/` (`welcome.tsx`, `login.tsx`, `register.tsx`), `(main)/` (feature screens), `(main)/(tabs)/` (`index.tsx`, `workouts.tsx`, `settings.tsx`).
- Key screens: `record-set.tsx` (camera and pose capture), `analysis-result.tsx`, `workout-builder.tsx`, `workout-execute.tsx`, `workout-generate.tsx`, `exercise-catalog.tsx`, `exercise-detail.tsx`, `profile.tsx`, `profile-edit.tsx`, `onboarding-body-metrics.tsx`.
- Dev-only screens: `dev-pose-check.tsx`, `dev-blazepose-check.tsx`, `dev-pipeline-check.tsx`, under `(main)/`. They are for pose-pipeline verification.

**`apps/native/src/api/`:**

- Purpose: the only code that talks to HTTP.
- Contains: `client.ts`, `errors.ts`, `tokenStore.ts`, `keys.ts` (React Query keys), `withQuery.ts`, `index.ts`, and `endpoints/` (`auth.ts`, `user.ts`, `exercises.ts`, `recordedSets.ts`, `workoutPlans.ts`, `index.ts`).

**`apps/native/src/hooks/`:**

- Purpose: React Query and screen-orchestration hooks.
- Contains: `queries/` (`useExercises.ts`, `useRecordedSets.ts`, `useWorkoutPlans.ts`, `useWorkoutPlanDetail.ts`, `useRecordedSetAnalysis.ts`, `useProfile.ts`, `useExerciseDetail.ts`), `mutations/` (`useCreateWorkoutPlan.ts`, `useGenerateWorkoutPlan.ts`, `useStartWorkoutRun.ts`, `useCompleteWorkoutRun.ts`, `useSaveBodyMetrics.ts`, `useAcceptAiConsent.ts`, and others), plus top-level orchestration hooks such as `useWorkoutPlanExecution.ts`, `useRecordedSet.ts`, `useAnalysisStatus.ts`, `usePoseCheck.ts`, `useSpokenCues.ts`.

**`apps/native/src/components/`:**

- Purpose: app-specific UI.
- Contains: feature components (`WorkoutPlanCard.tsx`, `ExerciseCard.tsx`, `RestTimer.tsx`, `BodyMetricsForm.tsx`, `AiConsentNotice.tsx`, `AiPrerequisiteSteps.tsx`, `ReminderPicker.tsx`, ...) and `formAnalysis/` (`RecordedSetCard.tsx`, `FeedbackBlocks.tsx`, `FramingGuide.tsx`, `AnalysisToast.tsx`, `BandBadge.tsx`, `DimensionRow.tsx`, `CameraAdvice.tsx`, `AnalysingRow.tsx`, `ShowEarlierSetsButton.tsx`).

**`apps/native/src/context/`:** `AuthContext.tsx`, `ThemeContext.tsx`, `AnalysisTrackerContext.tsx`.

**`apps/native/src/state/`:** `recordedSetStore.ts`, `generatedPlanStore.ts`, `pickedExerciseStore.ts`. Local UI and in-flight data only.

**`apps/native/src/pose/`:** on-device pose pipeline. `usePoseSource.ts`, `useMediaPipePose.ts`, `types.ts`.

**`apps/native/src/theme/`:** `colors.ts`, `formBands.ts`. Theme tokens and form-band colors.

**`apps/native/src/constants/`:** user-facing strings and route paths (`routes.ts`, `messages.ts`, `aiMessages.ts`, `formMessages.ts`, `recordingMessages.ts`, `workoutRunMessages.ts`).

**`apps/native/src/types/`:** local-only UI and form-state shapes (`user.ts`, `reminder.ts`, `images.d.ts`). Server response shapes do not belong here; they come from `@repo/common`.

**`apps/native/src/utils/`:** `aiPrerequisites.ts`, `groupRecordedSetsByRun.ts`, `parsePositiveIntParam.ts`, `units.ts`.

**`packages/common/src/`:**

- Purpose: framework-agnostic Zod schemas, logic and constants shared by API and client.
- Contains: `index.ts` (barrel), `schemas/*.ts` (API shapes), `logic/*.ts` (pure functions), `constants/*.ts` (fixed values).
- Rule: no `.openapi()` calls here. OpenAPI presentation metadata goes in `apps/api/src/openapi/schemas.ts`.

**`packages/database/`:**

- Purpose: Prisma client and schema.
- Contains: `src/index.ts`, `src/prisma.ts`, `prisma.config.ts`, `prisma/schema.prisma`, `prisma/models/*.prisma` (one file per model, for example `recorded-set.prisma`, `workout-plan.prisma`, `analysis-result.prisma`), `prisma/enums.prisma`, `prisma/migrations/`, `prisma/seed.ts`, and `generated/` (client output, gitignored).

**`packages/ui/src/`:**

- Purpose: shared React Native components used by `apps/native`.
- Contains: `ScreenHeader.tsx`, `SwitchRow.tsx`, `index.tsx` (barrel), and `auth/` (`AuthHeader.tsx`, `AuthInput.tsx`, `AuthFooter.tsx`, `AuthOrDivider.tsx`, `AuthRememberRow.tsx`, `AuthImageHeader.tsx`, `GoogleSignInButton.tsx`).
- Peer dependencies: `react`, `react-native`, `@expo/vector-icons`.

**`packages/eslint-config/`, `packages/typescript-config/`:** shared configuration presets consumed by each workspace's config.

**`docs/`:** Project documentation. `architecture.md` and `data-model.md` describe the system at a higher level than this analysis.

**`scripts/pose-eval/`:** Python tooling for evaluating pose models (`dump_keypoints.py`, `evaluate.py`, `download_models.py`), with results under `results/`. Not part of the Node build.

## Key File Locations

**Entry Points:**

- `apps/api/src/index.ts`: server and worker process start.
- `apps/api/src/app.ts`: Express app factory (`createApp`).
- `apps/native/app/_layout.tsx`: client root providers and navigator.
- `apps/native/index.js`: Expo entry.

**Configuration:**

- `apps/api/src/config/env.ts`: all API environment variables and their schema.
- `apps/api/.env.example`: variable names and examples (the only env file to read or edit by hand).
- `apps/api/vitest.config.ts`: unit and integration projects.
- `apps/api/tsup.config.ts`: API bundle.
- `apps/native/app.json`, `apps/native/eas.json`, `apps/native/metro.config.js`, `apps/native/babel.config.js`: Expo and build config.
- `packages/database/prisma.config.ts`: Prisma configuration.
- `turbo.json`, `.syncpackrc.json`, `knip.ts`, `.prettierrc`: monorepo tooling.

**Core Logic:**

- `apps/api/src/services/recordedSetService.ts`: recorded set lifecycle.
- `apps/api/src/services/analysisStateService.ts`: processing-status transitions and stuck-set handling.
- `apps/api/src/services/workoutGenerationService.ts`: AI workout generation.
- `apps/api/src/workers/analysisProcessor.ts`: analysis pipeline.
- `apps/api/src/metrics/computeFormMetrics.ts`, `composeFeedback.ts`: pure form analysis.
- `apps/api/src/metrics/rubrics/`: per-exercise rubrics.
- `packages/common/src/schemas/poseCapture.ts`, `analysis.ts`: capture and event contracts.

**Testing:**

- `apps/api/tests/unit/`: unit tests, mirroring `src/`.
- `apps/api/tests/integration/`: integration tests grouped by resource.
- `apps/api/tests/unit/helpers/`: `prismaMock.ts`, `expressMocks.ts`, `unitEnv.ts`, `syntheticPose.ts`, `poseFixtures.ts`, `fakeLlmProvider.ts`.
- `apps/api/tests/integration/helpers/`: `testSetup.ts`, `sseClient.ts`, `queue.ts`, and `requestSender/` helpers.
- `packages/common` has no test runner. Its tests live at `apps/api/tests/unit/common/`.

## Naming Conventions

**Files:**

- API source: camelCase `.ts` named after the domain or role, for example `recordedSetService.ts`, `analysisProcessor.ts`, `authentication.ts`.
- Services end in `Service.ts`; controllers and routes are named after the resource (`recordedSet.ts` in both `controllers/` and `routes/`).
- Client screens: kebab-case route files in `app/` (`record-set.tsx`, `workout-builder.tsx`), following Expo Router convention. Route groups use parentheses: `(auth)`, `(main)`, `(tabs)`.
- Client components: PascalCase `.tsx` (`WorkoutPlanCard.tsx`).
- Client hooks: `use` prefix, camelCase (`useRecordedSet.ts`). Mutations and queries sit in `hooks/mutations/` and `hooks/queries/`.
- Prisma models: kebab-case files (`recorded-set.prisma`, `workout-plan.prisma`) with PascalCase model names inside.
- Tests: `*.test.ts`. Test helpers and builders have no suffix (`prismaMock.ts`, `recordedSetBuilder.ts`).
- Migrations: `YYYYMMDDHHMMSS_snake_case_description/migration.sql`.

**Directories:**

- API: lowercase single words (`controllers`, `services`, `lib`, `metrics`).
- Client: lowercase single words under `src/`. Route segments in `app/` are kebab-case or grouped in parentheses.
- Packages: kebab-case names under `packages/` (`eslint-config`, `typescript-config`).

**Identifiers:**

- Queue names: kebab-case strings (`form-analysis`, `analysis-maintenance`, `account-cleanup`). Job names: kebab-case (`analyze-capture`, `reap-stuck-analyses`, `delete-user-files`).
- Redis channels: `analysis:recorded-set:{id}`.
- API paths: kebab-case plural (`/api/workout-plans`, `/api/recorded-sets`).
- Booleans: prefix `is`, `has`, `can`, or `should`.

## Where to Add New Code

**New API endpoint on an existing resource:**

1. Zod request schema in `packages/common/src/schemas/<resource>.ts`.
2. Route in `apps/api/src/routes/<resource>.ts` with `authenticateToken` and `validateSchema`.
3. Controller in `apps/api/src/controllers/<resource>.ts`: one service call, then the response.
4. Service method in `apps/api/src/services/<resource>Service.ts`. All Prisma calls go here.
5. OpenAPI path in `apps/api/src/openapi/paths/<resource>.ts`, with presentation metadata in `apps/api/src/openapi/schemas.ts`.
6. Tests: `apps/api/tests/unit/services/<resource>Service.test.ts`, `apps/api/tests/unit/controllers/`, and `apps/api/tests/integration/<resource>/<action>.test.ts`.

**New API resource:**

- Add `apps/api/src/routes/<resource>.ts`, `controllers/<resource>.ts`, `services/<resource>Service.ts`, and `openapi/paths/<resource>.ts`.
- Mount it in `apps/api/src/routes/index.ts` under `registerPublicRoutes`.
- Add the model in `packages/database/prisma/models/<model>.prisma`, then run `yarn workspace @repo/db db:generate` and add a migration.

**New database model or field:**

- Edit `packages/database/prisma/models/<model>.prisma` (enums in `enums.prisma`). Generate the client with `yarn workspace @repo/db db:generate`.

**New form-analysis exercise:**

- Add `apps/api/src/metrics/rubrics/<exercise>.ts`, register it in `apps/api/src/metrics/rubrics/index.ts`, and add the exercise code in `packages/common/src/constants/form.ts` if it is not already present.
- Any change to thresholds or wording bumps `RUBRIC_VERSION` (see `apps/api/src/metrics/rubrics/index.ts`).

**New background job:**

- Add the queue, its names and job data type in `apps/api/src/lib/queues/<name>.ts`, re-export it from `index.ts` there and add it to `closeQueues`. Import from `lib/queues`, never from a single queue's file, and add jobs with `enqueueJob` (`apps/api/src/utils/enqueueJob.ts`).
- Add the processor in `apps/api/src/workers/<name>Processor.ts`, and the registration in `apps/api/src/workers/index.ts`.

**New environment variable:**

- Add the schema entry in `apps/api/src/config/env.ts`, the name in `apps/api/.env.example`, and the value in `apps/api/tests/unit/helpers/unitEnv.ts`.

**New mobile screen:**

- Add a file under `apps/native/app/(main)/` (or `(auth)/`). Register it in the nearest `_layout.tsx` if it needs options such as `headerShown`.
- Put data access in `apps/native/src/hooks/queries/` or `mutations/`, and the request in `apps/native/src/api/endpoints/`. Put screen logic in a hook under `apps/native/src/hooks/`.
- Put the route path in `apps/native/src/constants/routes.ts`.

**New shared type or schema:**

- Put it in `packages/common/src/schemas/` and export it from `packages/common/src/index.ts`. Import it from both apps. Do not redefine it in `apps/native/src/types/`.

**New reusable UI component:**

- Shared across apps: `packages/ui/src/` and export it from `packages/ui/src/index.tsx`.
- Feature-specific to the native app: `apps/native/src/components/` (or `components/formAnalysis/` for the analysis flow).

**Utilities:**

- API: `apps/api/src/utils/<name>.ts`, with a test in `apps/api/tests/unit/utils/`.
- Client: `apps/native/src/utils/<name>.ts`.

**Pose and form-analysis tooling outside the app:**

- Python evaluation scripts go in `scripts/pose-eval/`. API eval scripts go in `apps/api/scripts/`.

## Special Directories

**`apps/api/dist/`:**

- Purpose: tsup build output.
- Generated: Yes. Committed: No.

**`packages/database/generated/`:**

- Purpose: Prisma client output that `@repo/db` re-exports.
- Generated: Yes (`db:generate`). Committed: No.

**`apps/native/.expo/`, `apps/native/android/`, `apps/native/ios/` (if present):**

- Purpose: Expo and native build output. Generated: Yes. Committed: No (see `apps/native/.gitignore`).

**`apps/native/.expo-shared/`:**

- Purpose: Expo shared asset metadata.
- Generated: Yes. Committed: Yes.

**`apps/native/assets/models/`:**

- Purpose: bundled pose model (`pose_landmarker_full.task`).
- Generated: No. Committed: Yes.

**`patches/`:**

- Purpose: `patch-package` patches applied at install (`postinstall` in the root `package.json`).
- Generated: No. Committed: Yes.

**`.planning/`:**

- Purpose: GSD planning artifacts, including this codebase map. Updated only by GSD commands.
- Generated: Partly. Committed: Yes.

**`apps/api/tests/unit/metrics/fixtures/`:**

- Purpose: recorded pose captures (`*.json.gz`) and `manifest.json` used by metrics and rubric tests.
- Generated: No. Committed: Yes.

---

*Structure analysis: 2026-12-13*
