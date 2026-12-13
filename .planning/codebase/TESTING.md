---
last_mapped_commit: fe3944130331739eb0734d4fc37120f342b5ab39
last_mapped_at: 2026-12-13
---
# Testing Patterns

**Analysis Date:** 2026-12-13

## Test Framework

**Runner:**

- Vitest 4 (`apps/api/package.json`: `vitest ^4.0.17`, `@vitest/coverage-v8 4.0.18`).
- Config: `apps/api/vitest.config.ts`. Two projects, `unit` and `integration`, both extending the base config.
- Base settings: `environment: "node"`, `globals: true`, `clearMocks: true`, `restoreMocks: true`, `unstubEnvs: true`.
- Only `apps/api` has a test runner. `apps/native`, `packages/ui`, `packages/common`, and `packages/database` have no test scripts or test files. Native and common logic is covered indirectly through API tests that import `@repo/common`.

**Assertion Library:**

- Vitest built-in `expect` (Jest-compatible matchers). Supertest provides the HTTP client for integration tests.

**Run Commands:**

```bash
yarn test                              # Turbo: both projects in every workspace with a test task
yarn workspace api test                # Both projects (apps/api)
yarn workspace api test:unit           # Unit project only; must pass with Docker stopped
yarn workspace api test:integration    # Integration project; requires Postgres :5433 and Redis
yarn workspace api test:coverage       # Runs with v8 coverage (text, html, lcov reports)
yarn workspace api vitest run tests/unit/services/exerciseService.test.ts   # Single file
yarn workspace api vitest run -t "rejects an unknown user uuid"             # Single test by name
```

**Data stores for tests:**

- Postgres test database on `:5433` (dev runs on `:5434`). `DATABASE_URL` must contain `_test`; enforced by `apps/api/tests/setup.ts` and `apps/api/tests/globalSetup.ts`.
- Redis is required by integration tests via `REDIS_URL` (CI uses `redis:7-alpine`, see `.github/workflows/ci.yml`).
- Test migrations are applied by `globalSetup.ts`, which runs `yarn --cwd packages/database db:migrate:deploy` with `NODE_ENV=test`.

**Coverage:**

- Provider `v8`, reporters `text`, `html`, `lcov`. Coverage includes `src/**/*.ts` and excludes entry points and plumbing: `src/index.ts`, `src/app.ts`, `src/openapi/**`, `src/routes/**`, `src/types/**`, `src/lib/logger.ts`, `src/lib/queue.ts`, `src/lib/r2.ts`, `src/lib/redis.ts`.
- No coverage thresholds are configured. Coverage is reported only; CI does not run `test:coverage`.

## Test File Organization

**Location:**

- All test files live under `apps/api/tests/`. Never co-locate tests in `src/` (the `tsconfig`, the ESLint test-file relaxation, and the tsup build key off this boundary).
- Unit tests mirror `apps/api/src/`:
  ```
  apps/api/tests/unit/
  ├── common/        # tests @repo/common, mirroring packages/common/src/validations/
  ├── config/        # env.test.ts (validates envSchema)
  ├── controllers/
  ├── errors/
  ├── helpers/       # shared fixtures and mocks (not test files)
  ├── lib/           # llm, progressBus, shutdown, sse
  ├── metrics/       # fixtures/ holds gzipped pose fixtures and manifest.json
  ├── middlewares/   # auth/, errorHandler, validateSchema, etc.
  ├── prompts/
  ├── services/
  ├── utils/
  ├── workers/
  └── smoke.test.ts  # boots the unit project (imports env without .env)
  ```
- Integration tests are grouped by feature: `apps/api/tests/integration/{auth,exercises,recordedSets,recordedSetAnalysis,users,workers,workoutPlans}/` plus `health.test.ts` at the root of the folder.
- Helpers and builders for integration tests: `apps/api/tests/integration/helpers/` and `apps/api/tests/integration/builders/`.

**Naming:**

- `*.test.ts` for every test file. Helpers use plain names (`prismaMock.ts`, `expressMocks.ts`, `unitEnv.ts`) and are not picked up by the include globs.
- Integration suites are named after the route or domain file: `createWorkoutPlan.test.ts`, `listRecordedSets.test.ts`, `workoutRuns.test.ts`.
- Unit suites are named after the module under test: `workoutPlanService.test.ts`, `analysisProcessor.test.ts`.

**Structure:**

```
apps/api/tests/
├── globalSetup.ts          # migrates the _test database once per run
├── setup.ts                # guards NODE_ENV=test and *_test DATABASE_URL
├── unit/                   # no DB, no network, no globalSetup/setupFiles
│   ├── helpers/            # prismaMock, expressMocks, unitEnv, fakeLlmProvider, poseFixtures, ...
│   └── ...
└── integration/            # Supertest against real Postgres + Redis
    ├── builders/           # *Builder classes with fluent setters and build()
    ├── helpers/
    │   ├── testSetup.ts    # setupIntegrationTest / teardownIntegrationTest
    │   ├── db/             # *Helper.ts: create rows directly through prisma
    │   ├── requestSender/  # *Requests.ts: thin supertest wrappers per API area
    │   ├── queue.ts        # obliterate and close BullMQ queues
    │   └── sseClient.ts    # incremental SSE reader for streaming endpoints
    └── <feature>/*.test.ts
```

## Test Structure

**Suite Organization (unit, `apps/api/tests/unit/services/workoutPlanService.test.ts`):**

```typescript
import { getPrismaClient } from "@repo/db";
import { NotFoundError } from "../../../src/errors";
import { asPrismaClient, createPrismaMock, type PrismaMock } from "../helpers/prismaMock";

vi.mock("@repo/db", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@repo/db")>()),
  getPrismaClient: vi.fn(),
}));

const { WorkoutPlanService } = await import("../../../src/services/workoutPlanService");

let prisma: PrismaMock;
let workoutPlanService: InstanceType<typeof WorkoutPlanService>;

beforeEach(() => {
  prisma = createPrismaMock();
  vi.mocked(getPrismaClient).mockReturnValue(asPrismaClient(prisma));
  workoutPlanService = new WorkoutPlanService();
});

describe("WorkoutPlanService validateExerciseInput", () => {
  beforeEach(() => {
    prisma.user.findUnique.mockResolvedValue({ id: 42 });
  });

  it("rejects an exercise specifying both reps and durationSecs", async () => {
    await expect(create([...])).rejects.toThrow(
      new BadRequestError("Cannot specify both reps and durationSecs"),
    );
  });
});
```

**Suite Organization (integration, `apps/api/tests/integration/workoutPlans/createWorkoutPlan.test.ts`):**

```typescript
describe("POST /api/workout-plans", () => {
  let app: Application;
  let prisma: ReturnType<typeof getPrismaClient>;

  beforeAll(async () => {
    ({ app, prisma } = await setupIntegrationTest());
  });

  afterAll(async () => {
    await teardownIntegrationTest(prisma);
  });

  it("should create a workout with one dynamic exercise", async () => {
    const registerUserDto = new RegisterUserBuilder().build();
    const registerRes = await registerUser(app, registerUserDto);
    const token = registerRes.body.data.token;
    // ...arrange with helpers, act with requestSender, assert on response and DB rows
    expect(response.status).toBe(StatusCodes.CREATED);
  });
});
```

**Patterns:**

- Unit: create a fresh `createPrismaMock()` and rewire `getPrismaClient` in a top-level `beforeEach`. Add per-`describe` `beforeEach` blocks for shared happy-path setup (e.g. `prisma.user.findUnique.mockResolvedValue({ id: 42 })`).
- Unit: `vi.mock(...)` calls are hoisted, so use `await import(...)` after them for the module under test (as in the examples above). This is the established pattern for services and controllers.
- Unit: `it.for` parameterises a suite over `[name, call]` tuples (`apps/api/tests/unit/services/workoutPlanService.test.ts`). 58 `it.for`/`it.each`/`describe.each` usages across unit tests.
- Integration: `beforeAll` calls `setupIntegrationTest()` (creates the Express app and connects Prisma), `afterAll` calls `teardownIntegrationTest(prisma)` (wipes tables, then disconnects).
- Integration: the table wipe lives in one place, `cleanupDatabase` in `apps/api/tests/integration/helpers/testSetup.ts`. Add new tables there in child-first order.
- Setup/teardown for fake timers: `vi.useFakeTimers()` in `beforeEach` and `vi.useRealTimers()` in `afterEach` (used in `apps/api/tests/unit/workers/reaperProcessor.test.ts`).
- Unit tests of `vi.mocked` helpers use `vi.resetAllMocks()` at the top of `beforeEach` when a file needs a clean slate (`reaperProcessor.test.ts`). `clearMocks` and `restoreMocks` in the base config already reset state between tests.

**Test descriptions:**

- Unit tests describe behaviour in a sentence: `it("defaults limit to 20, offset to 0 and includeInactive to false", ...)`.
- Integration tests often start with `it("should ...")` (about 100 occurrences). Either style is accepted; match the neighbouring file.
- Route-level integration `describe` blocks name the HTTP verb and path: `describe("POST /api/workout-plans", ...)`, `describe("GET /api/health", ...)`.

## Mocking

**Framework:** Vitest `vi` (`vi.fn`, `vi.mock`, `vi.mocked`, `vi.useFakeTimers`). Globals are enabled, so `describe`, `it`, `expect`, `vi`, `beforeEach` are not imported in test files. Only helper modules import from `"vitest"` (e.g. `apps/api/tests/unit/helpers/prismaMock.ts`).

**Prisma (`@repo/db`):**

- Always a partial mock through `importOriginal`, because `@repo/db` also re-exports generated enums (`Role`, `ProcessingStatus`) that the code needs at runtime:
  ```typescript
  vi.mock("@repo/db", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@repo/db")>()),
    getPrismaClient: vi.fn(),
  }));
  ```
- Use `createPrismaMock()` from `apps/api/tests/unit/helpers/prismaMock.ts`. It produces `vi.fn()` delegates for 14 models (`user`, `workoutPlan`, `recordedSet`, `analysisResult`, ...) each with `findUnique`, `findFirst`, `findMany`, `create`, `update`, `upsert`, `delete`, `count`, etc. It also has `$transaction` (runs a callback with the mock itself, or resolves an array), `$queryRaw`, `$executeRaw`.
- Wrap with `asPrismaClient(prisma)` to cast to the real client type. Use `prismaError("P2002", target)` to build Prisma-shaped error objects for error-mapping branches.
- Services read the client through a lazy `private get prisma()` getter, so the `vi.mocked(getPrismaClient).mockReturnValue(...)` rewiring takes effect per test.

**Other true I/O boundaries (mocked with `vi.mock`):**

- `../../../src/lib/logger` (9 test files). The mock is an object with `vi.fn()` for `info`, `warn`, `error`, `debug`, `child` (returning the same mock). Example from `apps/api/tests/unit/workers/analysisProcessor.test.ts`: `vi.mock("../../../src/lib/logger", () => ({ logger: mockLogger }));`.
- `../../../src/lib/redis`, `../../../src/lib/queue`, `../../../src/lib/progressBus`, `../../../src/lib/sse`, `../../../src/lib/r2` (BullMQ, ioredis, pub/sub, SSE sinks, R2 client).
- `../../../src/lib/llm` and the Anthropic provider. Use the fake in `apps/api/tests/unit/helpers/fakeLlmProvider.ts` rather than the SDK:
  ```typescript
  const llm = createFakeLlmProvider({ workoutPlanSteps: [plan, new Error("boom")] });
  ```
- `bcrypt` and `@aws-sdk/s3-request-presigner`.
- `../../../src/config/env` only when a test needs to force a configuration value. Otherwise use `unitEnv`.
- Internal service modules are mocked when the unit under test is a controller (e.g. `vi.mock("../../../src/services/exerciseService", () => ({ default: { listExercises: vi.fn(), getExerciseByCode: vi.fn() } }))` in `apps/api/tests/unit/controllers/exercise.test.ts`).

**Env vars (unit):**

- `apps/api/tests/unit/helpers/unitEnv.ts` supplies every variable inline, wired through `test.env` in `vitest.config.ts`. Unit tests never read `.env.test`.
- When adding a variable to `apps/api/src/config/env.ts`, add it to `unitEnv.ts` too. `apps/api/tests/unit/config/env.test.ts` asserts the two stay in sync.

**Express mocks:**

- `createMockRequest(overrides)`, `createMockResponse()`, `createMockNext()`, and `jsonBody(res)` from `apps/api/tests/unit/helpers/expressMocks.ts`:
  ```typescript
  const res = createMockResponse();
  await getExerciseByCode(createMockRequest({ params: { code: "push_up" } }) as ..., res);
  expect(res.status).toHaveBeenCalledWith(StatusCodes.OK);
  ```
- Controllers are plain async functions. `await` the call directly; there is no need to route through Express.
- `runListExercises`-style local helpers wrap the call and capture a thrown error in `{ res, error }` when the test needs to assert on rejection (`apps/api/tests/unit/controllers/exercise.test.ts`).

**Integration mocking:**

- Never mock Prisma, Redis, or Postgres in integration tests. Integration suites run against the real `_test` database and real BullMQ queues.
- External calls are the exception. Integration tests stub them at the module boundary when they must be deterministic: the LLM in `apps/api/tests/integration/workoutPlans/generateWorkoutPlan.test.ts` and the R2/S3 presigner in `apps/api/tests/integration/users/avatarUpload.test.ts`.

**What to Mock:**

- True I/O: Prisma (unit only), Redis, BullMQ, the LLM SDK, R2/S3, bcrypt, pino (via the logger module), and `config/env` when needed.
- Collaborating service classes when testing a controller.

**What NOT to Mock:**

- Zod schemas. Use the real schemas from `@repo/common` (the unit tests parse real payloads).
- `jsonwebtoken`. Use the real `generateJwtToken` and sign with `unitEnv.JWT_SECRET`.
- Pure metrics functions in `apps/api/src/metrics/`. Test them directly with fixtures.
- `toError`, `paginate`, `lookAheadTake`, `normalizeString`. Test them directly in `apps/api/tests/unit/utils/`.
- The error classes in `apps/api/src/errors/`.

**Mock hygiene:**

- Keep mocked module names identical to the import path used by the module under test, including the `../../../src/...` relative form.
- Use `vi.mocked(fn)` for type-safe access to mocked functions.
- Use `as never` when a mock's resolved value is intentionally partial (`mockResolvedValue(serviceResult as never)`).

## Fixtures and Factories

**Unit fixtures:**

- Synthetic pose data: `apps/api/tests/unit/helpers/syntheticPose.ts` and `apps/api/tests/unit/helpers/poseFixtures.ts`.
- Recorded metric fixtures: `apps/api/tests/unit/metrics/fixtures/` holds gzipped JSON keypoint captures named `<exercise>__<variant>.json.gz` (e.g. `push_up__side_1.json.gz`) plus `manifest.json`. Helpers `apps/api/tests/unit/helpers/rubricRun.ts` and `scoredMetrics.ts` sit alongside them for the metrics tests.
- BullMQ job stubs: `apps/api/tests/unit/helpers/bullmqJob.ts`.
- Shared rows and data factories for services: define small local factories inside the test file (`const rows = (count: number) => Array.from(...)` in `workoutPlanService.test.ts`, `const exerciseInput = (overrides) => ({...})`).

**Integration builders (`apps/api/tests/integration/builders/`):**

- Classes with a default in the constructor, fluent setters returning `this`, and a `build()` that returns a copied DTO:
  ```typescript
  const dto = new WorkoutPlanBuilder()
    .setExercises([{ exerciseId: exercise.id, sets: 3, reps: 10, restSecs: 60 }])
    .build();
  ```
- Builders: `RegisterUserBuilder`, `LoginUserBuilder`, `ExerciseBuilder`, `PoseCaptureBuilder`, `RecordedSetBuilder`, `WorkoutPlanBuilder`.
- Note: these are classes, which differs from the arrow-function default. Keep the fluent style for new builders.

**DB helpers (`apps/api/tests/integration/helpers/db/`):**

- `createWorkoutPlanFixture` (`workoutPlanHelper.ts`), `grantAiPrerequisites` (`aiPrerequisitesHelper.ts`), `createAdminUserWithToken` (`userHelper.ts`), `createExercise` (`exerciseHelper.ts`). They write through Prisma directly so a test can arrange rows without going through the API.

**Request helpers (`apps/api/tests/integration/helpers/requestSender/`):**

- One file per API area (`authRequests.ts`, `workoutPlansRequests.ts`, `usersRequests.ts`, `recordedSetsRequests.ts`, `recordedSetAnalysisRequests.ts`, `exercisesRequests.ts`). Each exports functions like `registerUser(app, dto)` and `createWorkoutPlan(app, token, dto)` that return the Supertest response.
- Authenticated calls take the bearer token as the second argument.

**Location:**

- Unit: `apps/api/tests/unit/helpers/`.
- Integration: `apps/api/tests/integration/builders/` and `apps/api/tests/integration/helpers/`.

## Coverage

**Requirements:** None enforced. Coverage is available through `yarn workspace api test:coverage`.

**View Coverage:**

```bash
yarn workspace api test:coverage

# HTML report: apps/api/coverage/index.html

```

## Test Types

**Unit Tests (`apps/api/tests/unit/`):**

- Scope: one module, with collaborators mocked at I/O boundaries. Must pass with Docker stopped; `unitEnv` makes `DATABASE_URL` point at an unreachable address on purpose.
- Use them for branches integration cannot reach: error mapping, retry exhaustion, time-dependent logic under fake timers, exact Prisma call shapes, and pure logic (metrics, codecs, pagination, date parsing).
- Do not duplicate what integration already proves end to end (pagination over HTTP, duplicate-email 409, refresh-token reuse).
- 569 `it(` cases in unit tests (approx.). Unit runs in `pool: "threads"` with full file parallelism.

**Integration Tests (`apps/api/tests/integration/`):**

- Scope: a real Express app (`createApp()` from `apps/api/src/app.ts`) with real Postgres and Redis. Calls go through `supertest` (`request(app).get(...)`).
- Runs in `pool: "forks"`, `fileParallelism: false`, `sequence.concurrent: false`. Suites run one at a time because they share the database.
- 199 `it(` cases across 31 files (approx.). Covers auth, users, exercises, workout plans and runs, recorded sets, analysis, and workers.
- Streaming endpoints are tested with `apps/api/tests/integration/helpers/sseClient.ts` (`openSse`, `waitForEvents`), since Supertest buffers the full response.
- Worker tests use `apps/api/tests/integration/helpers/queue.ts` (`resetAnalysisQueue`, `closeQueueConnections`) in `beforeAll`/`afterAll` to keep BullMQ state clean.

**E2E Tests:** Not used. The native app has no automated UI tests. The CI boot smoke test (`.github/workflows/ci.yml`) starts the built API, polls `/api/health`, and checks graceful SIGTERM shutdown.

**Other static gates run in CI (`.github/workflows/ci.yml`):**

- `yarn build`, `yarn format:check`, `yarn knip`, `yarn deps:lint`, `yarn lint`, `yarn check-types`, then `yarn workspace api test:unit` and `test:integration`.
- `apps/api/tsconfig.json` includes `tests/**/*.ts`, so `yarn check-types` type-checks test files too (with `vitest/globals` in `types`). ESLint's type-aware rules apply to them, with `no-unsafe-*` and `unbound-method` relaxed under `apps/api/tests/**`.

## Common Patterns

**Async Testing:**

```typescript
it("rejects an unknown user uuid", async () => {
  prisma.user.findUnique.mockResolvedValue(null);

  await expect(call()).rejects.toThrow(new NotFoundError("User not found"));
});
```

**Error Testing:**

- Prefer `rejects.toThrow(new ErrorClass("message"))` for service-level errors. Vitest matches on message for `toThrow(errorInstance)`.
- For controllers that throw, capture the error through a helper and assert on it:
  ```typescript
  const { res, error } = await runListExercises({ includeInactive: true });
  expect(error).toBeInstanceOf(ForbiddenError);
  ```
- For HTTP assertions in integration tests, compare against `StatusCodes`, never raw numbers:
  ```typescript
  expect(res.status).toBe(StatusCodes.FORBIDDEN);
  ```
  (`apps/api/tests/integration/`.) Unit tests of `ApiError` and `toError` assert the raw numeric `status` on error objects, which is acceptable since they test the error type, not HTTP responses.

**Time-dependent Testing:**

```typescript
beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});
```

Use `vi.setSystemTime(...)` or `vi.advanceTimersByTimeAsync(ms)` for async retry and reaper logic (`apps/api/tests/unit/workers/reaperProcessor.test.ts`).

**Parameterised Cases:**

```typescript
it.for<[string, () => Promise<unknown>]>([
  ["listWorkoutPlans", () => workoutPlanService.listWorkoutPlans({ ... })],
  ["createWorkoutPlan", () => workoutPlanService.createWorkoutPlan(USER_UUID, { ... })],
])("%s rejects an unknown user uuid", async ([_name, call]) => {
  prisma.user.findUnique.mockResolvedValue(null);
  await expect(call()).rejects.toThrow(new NotFoundError("User not found"));
});
```

**Pinning Known-Bad Behaviour:**

- Where a test documents behaviour that is arguably wrong, say so in a comment on the test, e.g. that `getExerciseByCode` grants access to inactive exercises to any authenticated user. The comment records that the behaviour is not an endorsement.

**Schema Tests (`apps/api/tests/unit/common/`):**

- These test the real `@repo/common` schemas. They cover `formAnalysis.test.ts`, `formSetEnd.test.ts`, `formSetup.test.ts`, `poseCapture.test.ts`.
- Coverage: test files are named after the validation module they cover. 4 of the 15 modules have one (`formAnalysis`, `formSetEnd`, `formSetup`, `poseCapture`); the rest (`aiPrerequisites`, `analysis`, `apiErrors`, `auth`, `bodyMetric`, `exercise`, `pagination`, `recordedSet`, `user`, `workoutGeneration`, `workoutPlan`) are exercised through the integration suite's request validation. Add a unit file only for logic integration can't reach (refinements, transforms).

**Unit Test Coverage Map (what exists vs. source):**

- Services: all 14 services in `apps/api/src/services/` have a unit test.
- Controllers: `exercise`, `recordedSet`, `recordedSetAnalysis` have unit tests. `auth`, `user`, `workoutPlan` are covered only by integration tests.
- Middlewares: `auth/` (authentication, authorization, optionalAuth), `errorHandler`, `gunzipCaptureBody`, `rejectOversizedBody`, `validateSchema` have unit tests. `authRateLimiter` has no unit test.
- Workers: `analysisProcessor`, `reaperProcessor` have unit tests.

## Conventions to Follow

- Globals are on. Do not import `describe`, `it`, `expect`, or `vi` in unit or integration test files. Import only from helper modules and from `vitest` when using types.
- Arrow functions for helpers and factories in test files (`const runGetExercise = async (user?) => {...}`).
- Assert HTTP status with `StatusCodes` from `http-status-codes`.
- Never import `src/` modules that read real infrastructure into a unit test without mocking the boundary first.
- Keep `vi.mock` calls above the dynamic `await import` of the module under test.
- Name test files after the module or route they test, and place them in the mirrored folder.
- Run `yarn format` on test files; Prettier applies to `apps/api/tests` as well.

---

*Testing analysis: 2026-12-13*
