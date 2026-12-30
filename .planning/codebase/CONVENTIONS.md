---
last_mapped_commit: fe3944130331739eb0734d4fc37120f342b5ab39
last_mapped_at: 2026-12-13
---
# Coding Conventions

**Analysis Date:** 2026-12-13

## Naming Patterns

**Files:**

- camelCase for every TypeScript module, in all workspaces: `apps/api/src/services/workoutPlanService.ts`, `apps/api/src/utils/getUserIdByUuid.ts`, `apps/native/src/hooks/useRecordedSet.ts`.
- Service modules end in `Service` and controllers are named by domain noun: `apps/api/src/controllers/recordedSetAnalysis.ts` pairs with `apps/api/src/services/analysisResultQueryService.ts`.
- React components are PascalCase `.tsx` files: `apps/native/src/components/ExerciseCard.tsx`, `apps/native/src/components/formAnalysis/BandBadge.tsx`.
- Error classes are PascalCase, one per file, named `<Thing>Error.ts` under `apps/api/src/errors/`. Each file has a default export; `apps/api/src/errors/index.ts` re-exports them by name.
- Zod schemas live in `packages/common/src/schemas/*.ts`, named `<thing>Schema` in camelCase: `createWorkoutPlanSchema`, `exerciseSummarySchema`, `workoutPlanIdParamSchema`.
- Exported TypeScript types inferred from schemas take the bare name: `export type ExerciseSummary = z.infer<typeof exerciseSummarySchema>;` (`packages/common/src/schemas/exercise.ts`).

**Functions:**

- Arrow functions everywhere for module-level functions, controllers, middlewares, utilities, and hooks. Examples: `export const listExercises = async (...) => {}` in `apps/api/src/controllers/exercise.ts`; `const errorHandler = (...) => {}` in `apps/api/src/middlewares/errorHandler.ts`; `export const useExercises = () => {}` in `apps/native/src/hooks/queries/useExercises.ts`.
- No `function` declarations appear in `apps/api/src`, `apps/native/src`, or `packages/*/src`. Keep it that way.
- Hooks start with `use` (`useStartWorkoutRun`, `useCountdown`). Mutation hooks live in `apps/native/src/hooks/mutations/`, query hooks in `apps/native/src/hooks/queries/`.
- Event/callback props are `on<Event>` (`onPress` in `apps/native/src/components/ExerciseCard.tsx`). Handlers local to a component are `handle<Event>` or inline.
- Two exceptions where classes are used on purpose:
  - Services are classes with a private lazy Prisma getter, exported as a singleton instance: `export class ExerciseService { private get prisma() { return getPrismaClient(); } ... }` followed by `export default new ExerciseService();` (`apps/api/src/services/exerciseService.ts`).
  - Error types extend `ApiError` (`apps/api/src/errors/ApiError.ts`).

**Variables:**

- `camelCase` for locals; `SCREAMING_SNAKE_CASE` for module-level constants: `ANALYSIS_COMPUTE_MARGIN_MS` in `apps/api/src/config/env.ts`, `TIMEOUT_MS` in `apps/native/src/api/client.ts`, `API_ERROR_CODES` in `packages/common/src/constants/apiErrors.ts`.
- Constant objects and tuples use `as const`: `API_ERROR_CODES`, `EXERCISE_TYPES = ["DYNAMIC", "STATIC_HOLD"] as const` in `packages/common/src/schemas/exercise.ts`.
- Unused parameters and variables are prefixed with `_` (`_next` in `apps/api/src/middlewares/errorHandler.ts`, `_req` in `apps/api/src/routes/health.ts`). The lint config ignores `^_` names.
- TanStack Query keys are built per feature in `apps/native/src/api/keys.ts` (`workoutPlanKeys`, `analysisKeys`, `exerciseKeys`), with `as const` tuples.

**Booleans:**

- Boolean names read as a yes/no question, prefixed `is`, `has`, `can`, or `should`. Apply this to variables, parameters, properties and type fields.
- Good examples in the code: `isFinalised` (`apps/api/src/services/workoutGenerationService.ts`), `shouldIncludeInactive` (`apps/api/src/services/exerciseService.ts`), `isActive`, `isStatic` (`apps/native/src/components/ExerciseCard.tsx`), `hasMore` (`apps/api/src/utils/pagination.ts`).
- Known violations to avoid copying:
  - `includeInactive?: boolean` on `ListExercisesQuery` in `apps/api/src/controllers/exercise.ts` (the query parameter is named for a verb phrase). Use `shouldIncludeInactive` when adding code.
  - `created: boolean` in the return type of `apps/api/src/services/bodyMetricService.ts` (should be `isCreated`).

**Types:**

- Request-scoped and service-input shapes are local `type` aliases: `type ListExercisesInput = {...}` in `apps/api/src/services/exerciseService.ts`.
- Shared shapes that cross the API boundary are Zod schemas in `@repo/common` (see "Response shapes are shared" below), with the type inferred from them.
- `interface` is used for React props (`export interface ExerciseCardProps` in `apps/native/src/components/ExerciseCard.tsx`) and for integration test DTOs (`apps/api/tests/integration/builders/workoutPlanBuilder.ts`). Use `type` for everything else.
- Prisma enums come from `@repo/db` (`Role`, `ProcessingStatus`, `ExerciseType`). Do not redefine them.
- Prisma schema naming (`packages/database/prisma/schema.prisma` with `packages/database/prisma/models/*.prisma` and `enums.prisma`): PascalCase models and enums, camelCase fields mapped to snake_case columns with `@map("user_id")`.

## Code Style

**Formatting:**

- Prettier, configured at the root `.prettierrc`: `printWidth` 80, `tabWidth` 2, double quotes, semicolons, trailing commas `all`, `arrowParens: "always"`, `endOfLine: "lf"`.
- Enforced in CI with `yarn format:check`. Run `yarn format` before pushing. Prettier ignores `.claude`, `.planning`, `apps/native/android`, `apps/native/ios`, and `yarn.lock` (see `.prettierignore`).
- The editor is set to format on save with Prettier (`.vscode/settings.json`).
- Wrap long call arguments onto separate lines, one argument per line, with a trailing comma, as in `apps/api/src/services/exerciseService.ts`.

**Linting:**

- ESLint 9 flat config. The root `eslint.config.mjs` delegates to `packages/eslint-config/src/index.ts` (`baseRules`, `sharedIgnores`). Each workspace extends it with its own `eslint.config.mjs`.
- Base rules: `js.configs.recommended` plus `tseslint.configs.recommendedTypeChecked`. Type-aware rules are on, so type errors and unsafe `any` flow are lint errors.
- Enforced rules beyond the presets:
  - `@typescript-eslint/consistent-type-imports` with `fixStyle: "inline-type-imports"`. Write `import { type Foo, bar } from "..."` and `import type { Foo } from "..."` for type-only modules.
  - `no-duplicate-imports: error`. Merge imports from one module into one statement.
  - `@typescript-eslint/no-unused-vars` is a warning; ignore with `_` prefix.
- `apps/native` also loads `eslint-plugin-react-hooks` (`recommended-latest`). One `eslint-disable-next-line react-hooks/exhaustive-deps` is used in `apps/native/src/hooks/useWorkoutPlanExecution.ts`; treat new disables as a last resort.
- `apps/api/tests/**` relaxes the `no-unsafe-*` rules and `unbound-method` (see `apps/api/eslint.config.mjs`).
- Type checking: `yarn check-types` per workspace (`tsc --noEmit`). `apps/api` and `apps/native` both run `strict: true`.
- Other CI gates: `yarn knip` (unused deps, files, exports; tag deliberate public exports `/** @public */`), `yarn deps:lint` (syncpack; internal `@repo/*` deps pinned to `*`), `yarn licences:check` (the generated licence list is up to date).

**Lint suppression:**

- Avoid `as any`, `: any`, `@ts-ignore`. Existing code uses `as unknown as` for deliberate casts, e.g. `asPrismaClient` in `apps/api/tests/unit/helpers/prismaMock.ts`.
- Narrow `catch` bindings with `toError` before use (see "Error Handling").

## Import Organization

**Order (observed in `apps/api/src/services/recordedSetService.ts` and `apps/native/src/hooks/useRecordedSet.ts`):**

1. Third-party packages (`express`, `zod`, `http-status-codes`, `@tanstack/react-query`, `react-native-vision-camera`).
2. Workspace packages (`@repo/db`, `@repo/common`).
3. Local `errors` and `middlewares`, then `utils`, then `services`, then `controllers`. Blank lines separate the groups.
4. Native app: `@src/*` alias imports come after the workspace packages.

**Path aliases:**

- `apps/native` uses `@src/*` (maps to `apps/native/src/*`) and `@assets/*`, configured in `apps/native/tsconfig.json`. Example: `import { useAuth } from "@src/context/AuthContext";`.
- `apps/api` has no alias. Use relative imports (`../errors`, `../utils/pagination`).
- Packages are imported by name: `@repo/db`, `@repo/common`.

**Barrel files:**

- `apps/api/src/errors/index.ts` re-exports every error class. Import from `"../errors"`.
- `apps/native/src/api/index.ts` and `apps/native/src/api/endpoints/index.ts` re-export the API layer. Import from `"@src/api"`.
- `packages/common/src/index.ts` and `packages/database/src/index.ts` are the public surfaces of their packages.
- Avoid adding barrels to feature folders; most modules import their sibling directly.

## Error Handling

**Strategy (API):**

- Throw typed errors from `apps/api/src/errors/`, never build responses by hand from services or controllers. Pick the class that matches the status: `NotFoundError`, `BadRequestError`, `ConflictError`, `UnauthorizedError`, `ForbiddenError`, `TooManyRequestsError`, `PayloadTooLargeError`, `PreconditionRequiredError`, `ServiceUnavailableError`, `InternalError`.
- Typed errors take `(message, code?)`. Pass a `code` from `API_ERROR_CODES` (`packages/common/src/constants/apiErrors.ts`) when a client needs to branch on it:
  ```typescript
  throw new ConflictError(ANALYSIS_ALREADY_STARTED_MESSAGE);
  ```
  (`apps/api/src/services/captureService.ts`)
- Shared user-facing text is kept in constants (`ONLY_FAILED_RETRYABLE_MESSAGE`, `ANALYSIS_LIMIT_MESSAGES`) rather than inline strings where the same text is asserted in tests.
- Controllers are plain `async` functions with no `try/catch` and no `asyncWrapper`. Express 5 forwards rejected promises to `next`. Example from `apps/api/src/controllers/exercise.ts`:
  ```typescript
  export const getExerciseByCode = async (req: Request<GetExerciseParams>, res: Response) => {
    const { code } = req.params;
    const exercise = await exerciseService.getExerciseByCode(code, !!req.user);
    res.status(StatusCodes.OK).json({ success: true, message: "...", data: exercise });
  };
  ```
- The global handler is `apps/api/src/middlewares/errorHandler.ts`. It maps `error.status` (default 500), logs 5xx as errors, hides 5xx messages behind `"Internal Server Error"`, and adds `details` (stack) outside production.
- Response envelope: success is `{ success: true, message, data }`; failure is `{ success: false, message, code }`.

**Catch blocks:**

- A `catch (error)` binding is `unknown`. Normalize it with `toError` (`apps/api/src/utils/toError.ts`) before handing it to the logger or rethrowing as an `Error`:
  ```typescript
  } catch (error) {
    logger.warn({ err: toError(error), channel }, "Dropped analysis event: invalid JSON");
    return;
  }
  ```
  (`apps/api/src/lib/progressBus.ts`)
- Re-throw with `throw error;` after cleanup, as in `apps/api/src/services/workoutGenerationService.ts`.

**Validation errors:**

- Zod runs in the `validateSchema` middleware (`apps/api/src/middlewares/validateSchema.ts`) before controllers. A `ZodError` returns 400 with `message: "Validation Error"` and `details` built by `getZodErrorMessage` (`apps/api/src/utils/zodErrorMessage.ts`).
- Service-level business rules throw `BadRequestError` (e.g. `"Cannot specify both reps and durationSecs"` in `apps/api/src/services/workoutPlanService.ts`).

**Known deviations (do not copy):**

- `apps/api/src/middlewares/auth/authorization.ts` writes 401/403 responses directly instead of throwing `UnauthorizedError`/`ForbiddenError`. New middleware should throw.
- `apps/api/src/routes/health.ts` calls `getPrismaClient().$queryRaw` inside a route instead of a service.

**Client (native):**

- All HTTP goes through `apps/native/src/api/client.ts`, which throws `ApiError` (`apps/native/src/api/errors.ts`) with a backend message or a fallback from `FALLBACK_MESSAGES`, else `GENERIC_ERROR_MESSAGE` (`apps/native/src/constants/messages.ts`).
- Wrap `AsyncStorage`/storage access in try/catch and log a warning, as in `apps/native/src/context/AuthContext.tsx`.

## Logging

**Framework (API):** `pino` singleton exported from `apps/api/src/lib/logger.ts`. Never use `console.*` in `apps/api/src`.

**Patterns:**

- Errors go under the `err` key, never interpolated into the message: `logger.error({ err: toError(error) }, "Failed to enqueue analysis job")`.
- Put identifiers in the context object, not the message: `{ err, recordedSetId, jobId }`.
- Job workers derive a child logger once per job and log through it: `const log = logger.child({ jobId, recordedSetId });` in `apps/api/src/workers/analysisProcessor.ts`. Do not log through the bare `logger` inside job processing.
- Redaction paths (`password`, `newPassword`, `passwordHash`, `token`, `refreshToken`, `apiKey`, authorization headers) are defined in `apps/api/src/lib/logger.ts`. Do not log those values explicitly.
- Log levels in use: `debug` for expected client errors (`errorHandler`), `warn` for dropped or recoverable events, `error` for failures, `fatal` for process-level crashes (`apps/api/src/lib/shutdown.ts`), `info` for lifecycle.
- Only documented exception: `apps/api/src/config/env.ts` uses `console.error` for startup validation failures, before the logger is available.

**Framework (native):** `console.warn` with a bracketed prefix: `console.warn("[AuthContext] Failed to load token from storage", e);` (`apps/native/src/context/AuthContext.tsx`, `apps/native/src/context/ThemeContext.tsx`).

## Comments

**When to comment:**

- Comments explain why, not what. Code is expected to be self-describing.
- Explain non-obvious constraints with a short block comment, e.g. the `Object.setPrototypeOf` note in `apps/api/src/errors/ApiError.ts` or `lookAheadTake` in `apps/api/src/utils/pagination.ts`.
- Avoid restating the code in comments. Keep rationale for PR descriptions and commit messages.

**JSDoc/TSDoc:**

- Public API functions and route handlers carry a JSDoc block with the route: `/** List exercises @route GET /api/exercises */` in `apps/api/src/controllers/exercise.ts`.
- Route modules document each endpoint with `GET /` / `POST /:id` style headers (`apps/api/src/routes/exercise.ts`).
- Hooks and shared utilities use one-line `/** ... */` summaries (`apps/native/src/hooks/mutations/useStartWorkoutRun.ts`).

## Function Design

**Size:** Keep functions to a single responsibility. Services split private helpers (`getExerciseByCode`, `assertWorkoutPlanContainsExercise` in `apps/api/src/services/recordedSetService.ts`). Long flows, such as the LLM generation pipeline, are split into named private methods on the service class.

**Parameters:**

- Use an input object for functions with more than two parameters: `listExercises({ limit, offset, shouldIncludeInactive })` (`apps/api/src/services/exerciseService.ts`).
- Services take `userUuid` as the public identifier and resolve the internal numeric id via `getUserIdByUuid(prisma, uuid)` (`apps/api/src/utils/getUserIdByUuid.ts`). Do not expose internal ids to clients.

**Return values:**

- Services return plain objects or the shared paginated shape. Use `paginate`/`lookAheadTake` for list endpoints (`apps/api/src/utils/pagination.ts`); do not add a separate count query.
- Services throw on missing records instead of returning `null` (`throw new NotFoundError("Exercise not found")`).

## Module Design

**Exports:**

- Named exports for controllers, utils, schemas, and metric functions.
- Default exports for: singleton service instances, error classes, middlewares (`validateSchema`, `errorHandler`), and route routers.
- Keep the `.test.ts` boundary intact. Test files live under `apps/api/tests/`, never next to source.

**Shared schemas and response shapes:**

- `@repo/common` (`packages/common/src/schemas/`) defines every request and response shape that crosses the API boundary. Both `apps/api` and `apps/native` import from it:
  - Request bodies: `createWorkoutPlanSchema`, `registerSchema` and similar.
  - Responses: `exerciseListResponseSchema`, `paginatedSchema(...)`.
- `@repo/common` schemas stay framework-agnostic. Do not call `.openapi()` in this package.
- OpenAPI presentation metadata is added at registration in `apps/api/src/openapi/schemas.ts` and `apps/api/src/openapi/registry.ts`.
- `apps/native/src/types/` holds only local UI or form-state shapes (`apps/native/src/types/reminder.ts`, `apps/native/src/types/user.ts`). Do not hand-write server shapes there.
- Known drift to avoid: `apps/api/src/openapi/schemas.ts` defines inline `z.object` response bodies such as `RegisterUser` and `LoginUser`. Prefer importing from `@repo/common` where a shared schema exists.

**Barrel files:** See "Import Organization".

**Environment variables:**

- Add new variables to the zod schema in `apps/api/src/config/env.ts` and to `apps/api/tests/unit/helpers/unitEnv.ts`. Read them only through `env`; `process.env` is read in that module alone.

**Metrics purity:**

- `apps/api/src/metrics/` contains pure functions: no I/O and no logger imports. Verified by the imports in `computeFormMetrics.ts`, `scoring.ts`, `selectFindings.ts`, `preprocess.ts`.
- Rubric values come from `apps/api/src/metrics/rubrics/` and change only with a `RUBRIC_VERSION` bump.
- The LLM only phrases server-selected findings; scores and bands are computed deterministically.

## Native App Patterns

- Screens are thin; data flows through hooks: `useWorkoutPlanBuilder`, `useRecordedSet`, `useAnalysisResultScreen` under `apps/native/src/hooks/`.
- Server state uses TanStack Query (`useQuery`/`useMutation`); cross-screen client state uses small stores under `apps/native/src/state/` and React contexts under `apps/native/src/context/`.
- Styling uses `StyleSheet.create` inside each component file (`apps/native/src/components/WorkoutPlanCard.tsx`). Theme tokens are in `apps/native/src/theme/colors.ts` and `apps/native/src/theme/formBands.ts`; read them rather than hardcoding colors.
- Known deviation: `apps/native/src/components/ExerciseCard.tsx` hardcodes `CARD_PALETTE` hex values inside the component file. Move new palettes into `apps/native/src/theme/`.
- Components are `React.FC<Props>` with a named `Props` interface and a default export (`apps/native/src/components/ExerciseCard.tsx`, `apps/native/src/components/AvatarPickerModal.tsx`).
- Strings shown to users live in `apps/native/src/constants/*Messages.ts` (`formMessages.ts`, `recordingMessages.ts`, `aiMessages.ts`) rather than inline JSX.

## Integration Patterns

- Use `@repo/common` for shared constants and types; avoid duplicating enums as string literals.
- Use the analysis constants from `packages/common/src/schemas/analysis.ts` (`PROCESSING_STATUSES`, `ANALYSIS_STAGES`, `ANALYSIS_FAILURE_REASONS`).
- Prisma `Role`, `ExerciseType`, `GoalStatus` and similar are imported from `@repo/db`, never from a copied array.

---

*Convention analysis: 2026-12-13*
