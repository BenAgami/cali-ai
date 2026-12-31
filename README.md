# Cali AI

Cali AI gives calisthenics athletes feedback on their form. The phone tracks the body during a set, and the server turns that movement into a rep count, a form rating and at most two corrections. Video never leaves the device.

It supports push-ups, pull-ups, dips and squats, and can also generate workout plans with Claude.

**Status:** in active development. There is no public release yet, and the app has only been run on Android.

## How it works

```mermaid
flowchart LR
    App["Mobile app<br/>React Native"] -->|"gzipped keypoints"| API["API<br/>Express 5"]
    API -->|"capture"| DB[("PostgreSQL")]
    API -->|"job"| Queue[("Redis / BullMQ")]
    Queue --> Worker["Analysis worker"]
    Worker -->|"result"| DB
    Worker -->|"progress, pub/sub"| API
    API -->|"SSE"| App
```

1. MediaPipe runs on the phone and finds 33 body keypoints per frame.
2. The API validates the capture, stores it, queues a job and returns `202`.
3. A worker counts the reps, scores them against a rubric for that exercise and writes the feedback.
4. Progress and the final result reach the phone over SSE.

## Engineering decisions

**Scoring is deterministic.** The same capture always gets the same score from the same rubric version, so scoring can be unit tested. Claude is used only to plan workouts.

**A failed job can't corrupt a result.** Jobs retry with exponential backoff, and a scheduled job fails runs that get stuck. A worker can only update a run that is still in progress under its own job ID, so a late or duplicate job can't overwrite a finished one.

**LLM output is treated as untrusted input.** Structured output limits Claude to exercises in the catalog, and the server validates every plan again. An invalid plan is retried with the validation errors, then sent to a fallback configuration, all within one deadline and a daily cap per user.

**Refresh tokens rotate.** Only their hashes are stored. Reusing a revoked token revokes every token in its family.

**The pose model was chosen by measurement.** BlazePose Full passed the evaluation on all four exercises; both MoveNet variants passed on one. See the [results](scripts/pose-eval/results/summary.md).

## Where to start reading

| Topic                            | File                                                                               |
| -------------------------------- | ---------------------------------------------------------------------------------- |
| Analysis job                     | [`analysisProcessor.ts`](apps/api/src/workers/analysisProcessor.ts)                |
| Run state and concurrency guards | [`analysisStateService.ts`](apps/api/src/services/analysisStateService.ts)         |
| Form scoring                     | [`computeFormMetrics.ts`](apps/api/src/metrics/computeFormMetrics.ts)              |
| Token rotation                   | [`refreshTokenService.ts`](apps/api/src/services/refreshTokenService.ts)           |
| Workout generation               | [`workoutGenerationService.ts`](apps/api/src/services/workoutGenerationService.ts) |
| On-device pose tracking          | [`useMediaPipePose.ts`](apps/native/src/pose/useMediaPipePose.ts)                  |

## Repository

A Yarn workspaces monorepo, run with Turborepo.

| Folder                                                               | What it is                                      |
| -------------------------------------------------------------------- | ----------------------------------------------- |
| [`apps/api`](apps/api/README.md)                                     | Express 5 REST API and background workers       |
| [`apps/native`](apps/native/README.md)                               | React Native app, built with Expo               |
| [`packages/common`](packages/common/README.md)                       | Schemas and logic shared by the API and the app |
| [`packages/database`](packages/database/README.md)                   | Prisma schema, migrations and PostgreSQL client |
| [`packages/eslint-config`](packages/eslint-config/README.md)         | Shared ESLint config                            |
| [`packages/typescript-config`](packages/typescript-config/README.md) | Shared TypeScript configs                       |

## Getting started

You need Node 24+, Yarn 1.22, Docker, and an Android phone or emulator.

1. **Run the API.** Follow the [API setup](apps/api/README.md#setup), which also covers installing dependencies and the database.
2. **Run the app.** Follow the [app setup](apps/native/README.md#setup). It needs a development build, because Expo Go doesn't support the camera tracking.

After that first setup, start everything with:

```sh
docker compose up -d
yarn dev
```

## Commands

Run these from the repo root.

| Command                                          | Purpose                                                         |
| ------------------------------------------------ | --------------------------------------------------------------- |
| `yarn dev`                                       | Start the API and the app's dev server, and watch the packages  |
| `yarn build`                                     | Build every workspace                                           |
| `yarn test`                                      | Run all tests; needs Docker and `apps/api/.env.test`            |
| `yarn workspace api test:unit`                   | Run the unit tests only; no Docker needed                       |
| `yarn lint` / `yarn check-types`                 | Lint and type-check                                             |
| `yarn format`                                    | Format with Prettier                                            |
| `yarn knip`                                      | Find unused files, exports and dependencies                     |
| `yarn deps:lint` / `yarn deps:fix`               | Check or align dependency versions across workspaces            |
| `yarn media:check`                               | Check that the bundled images and videos fit their size budgets |
| `yarn licences:check` / `yarn licences:generate` | Check or rebuild the list on the app's Licences screen          |

[CI](.github/workflows/ci.yml) runs the build, these checks and the tests on every pull request, with integration tests against real PostgreSQL and Redis. It then boots the production build and verifies that it shuts down cleanly.

## Documentation

- [Vision](docs/vision.md): the problem, the users and the long-term direction
- [Features](docs/features.md): what the app does
- [Architecture](docs/architecture.md): components, request flow and design principles
- [Data model](docs/data-model.md): tables and how they relate
- [Form analysis glossary](docs/form-analysis-glossary.md): the scoring terms in plain words
- [CLAUDE.md](CLAUDE.md): code conventions, for people as well as Claude Code
