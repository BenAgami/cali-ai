# @repo/common

The contract between `apps/api` and `apps/native`: Zod schemas with their inferred types, plus the constants and pure functions both sides must agree on.

## Usage

```ts
import { loginSchema, type LoginValues } from "@repo/common";

const parseLogin = (body: unknown): LoginValues => loginSchema.parse(body);
```

The API validates request bodies with these schemas in middleware and builds its OpenAPI spec from them. The app uses them for form validation and response types.

## Contents

Everything is imported from `@repo/common`; there are no subpath imports.

| Folder       | Holds                                           |
| ------------ | ----------------------------------------------- |
| `schemas/`   | Data that crosses the API                       |
| `logic/`     | Pure functions that compute or decide something |
| `constants/` | Fixed values that the other two share           |

Imports go one way: `logic` → `schemas` → `constants`. A one-line guard stays beside the type it checks.

### API shapes (`src/schemas/`)

| File                | Covers                                                                                                                      |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `auth`              | Login, register, social sign-in, refresh, logout, email verification and password reset inputs; token and session responses |
| `user`              | Profile update, goal upsert, account deletion with a code or below the minimum age; `UserProfile`                           |
| `birthDate`         | `birthDateSchema`, a `YYYY-MM-DD` date that exists, isn't in the future and isn't over the maximum age. Internal            |
| `bodyMetric`        | Height and weight input (either one or both) and response; `hasHeightAndWeight`                                             |
| `exercise`          | `ExerciseSummary`, `ExerciseDetail`, list response                                                                          |
| `workoutPlan`       | Plan create/update inputs, route params, plan and workout run responses                                                     |
| `workoutGeneration` | AI plan generation input and preview                                                                                        |
| `recordedSet`       | Recorded set creation, detail and list responses                                                                            |
| `poseCapture`       | Keypoint upload payload and accepted response, `CAPTURE_LIMITS`                                                             |
| `analysis`          | Status stream (SSE) event, processing statuses, stages, failure reasons                                                     |
| `formAnalysis`      | Form analysis response, recorded set summary and page                                                                       |
| `aiConsent`         | AI consent input and status, `AI_CONSENT_VERSION`                                                                           |
| `pagination`        | `paginatedSchema(item)`, `PageMeta`                                                                                         |

### Shared logic (`src/logic/`)

| File              | Covers                                                                                                                                 |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `formSetup`       | `evaluateSetup` gates the recording countdown on camera framing; `exitEdgeOf` names the edge the body left by                          |
| `formSetEnd`      | `evaluateSetEnd` detects that a set is over, so recording stops without a tap                                                          |
| `poseCapture`     | `buildPoseCapturePayload` prepares the upload; `quantizeCapture` rounds it to save space                                               |
| `formFeedback`    | `bandFromScore` turns a score into a band; `buildUntrackableAdvice` words the advice for a set that couldn't be scored                 |
| `passwordRules`   | `isPasswordRuleMet` checks one rule of a new password, to tick it off while the user types                                             |
| `emailSuggestion` | `getEmailCompletion` suggests the rest of a common email domain while the user types                                                   |
| `age`             | `calculateAge` and `isBelowMinimumAge`, from a birth date and the current time, in UTC                                                 |
| `aboutYou`        | `getAboutYouSteps` lists what About you asks: sex and birth date, plus the height and weight that aren't saved yet                      |
| `aiPrerequisites` | `getMissingAiPrerequisites` lists what a user still needs to use generation; `hasCurrentAiConsent`                                     |
| `bodyMetrics`     | `getBodyMetricEdit` finds which of height and weight a user changed or removed in a form                                               |
| `units`           | Converts and formats heights and weights, and picks the default units for a region                                                     |
| `bodyScale`       | `BODY_SCALES` and the conversions behind the height and weight pickers, from cm or kg to a unit and back; reads and formats the number |
| `birthDate`       | Splits and joins a birth date for the wheels, with the days of each month and the years to choose from                                 |
| `picker`          | `getPickerGlide` decides where a wheel, ruler or dial comes to rest                                                                    |
| `typicalBody`     | `getTypicalHeightAndWeight`, where the height and weight pickers start                                                                 |

### Constants (`src/constants/`)

- `age`: the minimum and maximum age. Internal, not exported from the index.
- `apiErrors`: the error `code` values clients branch on, and the analysis limit messages.
- `bodyMetrics`: the lowest and highest height and weight. Internal, not exported from the index.
- `emailCode`: the length of emailed codes.
- `emailDomains`: the email domains that `getEmailCompletion` suggests. Internal, not exported from the index.
- `form`: supported exercises, camera setup, BlazePose joints, bands, dimensions, and untrackable reasons with their advice text.
- `messages`: auth validation messages. Internal, not exported from the index.
- `passwordRules`: the length and patterns behind the password schema and `isPasswordRuleMet`. Internal, not exported from the index.

## Rules

- **Define once.** Never re-declare a response shape in `apps/native/src/types/` or in the OpenAPI registry.
- **Stay framework-agnostic.** No React, Express or Node imports, and no `.openapi()` calls. OpenAPI metadata is added in `apps/api/src/openapi/schemas.ts`.
- **Keep functions pure.** No I/O and no clock reads; callers pass the time in. `birthDateSchema` is the one exception: it compares with today's UTC date, because a schema gets only the value.
- **Dates are strings in responses**, because that is what JSON delivers.
- **Keep enum arrays in sync with Prisma by hand.** `EXERCISE_TYPES`, `GOAL_TYPES`, `EXPERIENCE_LEVELS`, `SEXES`, `PROCESSING_STATUSES`, `ANALYSIS_STAGES` and `ANALYSIS_OUTCOMES` mirror `packages/database/prisma/enums.prisma`. The app can't import `@repo/db`, so change both together.

## Making a change

1. Add or edit a file in the folder that fits (see [Contents](#contents)). Export each schema with its `z.infer` type.
2. Export a new file from `src/index.ts`.
3. Run `yarn workspace @repo/common build`. Consumers import `dist/`, so they don't see source changes until then. `yarn dev` from the repo root rebuilds on save.

## Testing

This package has no test runner. Its tests live in `apps/api/tests/unit/common/`, mirroring the folders in `src/`, and run with `yarn workspace api test:unit`.
