# api

The Express 5 REST API for the native app. The same process also runs the background workers that analyse recorded sets.

For how the system fits together, see [docs/architecture.md](../../docs/architecture.md).

## Setup

You need Node 24+, Yarn 1.22 and Docker. Run everything from the repo root.

1. Install dependencies with `yarn install`, then start Postgres and Redis with `docker compose up -d`.
2. Set up the database by following [`@repo/db`](../../packages/database/README.md#setup).
3. Copy `apps/api/.env.example` to `apps/api/.env` and set:
   - `DATABASE_URL`: `postgresql://postgres:postgres@localhost:5434/app_dev?schema=public`.
   - `JWT_SECRET`: a random string of at least 32 characters.
   - `R2_*`: must not be empty, but the placeholders are enough unless you upload avatars.
   - `ANTHROPIC_API_KEY`: a real key, only if you use workout generation. Form analysis doesn't call an LLM.
4. Build the shared packages and start the API:

   ```sh
   yarn build
   yarn workspace api dev
   ```

Check it at <http://localhost:3000/api/health>. The API reference is at <http://localhost:3000/api/docs>, and its OpenAPI spec at `/api/openapi.json`; neither is served in production.

`yarn workspace api dev` restarts on API changes only. After changing a shared package, rebuild it, or use `yarn dev` from the root, which rebuilds them on save and also starts the native app's dev server.

## Environment

`src/config/env.ts` validates every variable at startup and is the source of truth for defaults and limits. `.env.example` lists the ones you're likely to set.

To add a variable, update `env.ts`, `.env.example` and `tests/unit/helpers/unitEnv.ts`.

## Layout

```
src/
├── index.ts        startup: database, workers, then HTTP server
├── app.ts          Express app and global middleware
├── config/         validated environment
├── routes/         paths, auth and request validation
├── controllers/    read the request, call a service, send the response
├── services/       business logic and Prisma queries
├── middlewares/    auth, validation, rate limits, error handler
├── errors/         typed HTTP errors
├── workers/        BullMQ job processors
├── metrics/        form scoring and feedback; pure functions
├── prompts/        LLM prompt for workout generation
├── openapi/        API reference definitions
├── lib/            Redis, queues, R2, LLM, logger, SSE, shutdown
├── types/          Express and JWT types
└── utils/          small shared helpers
scripts/            form calibration and workout generation evals
tests/              unit and integration tests
```

A request goes route → controller → service → Prisma. Throw a typed error from `errors/` and the error handler turns it into a response.

## Background jobs

The workers start with the API; there is no separate worker process. `SERVICE_NAME` only labels log lines.

| Worker          | Purpose                                                                                                                                        |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Form analysis   | Scores a capture and writes its feedback                                                                                                       |
| Maintenance     | On a timer, fails stuck analyses, deletes recorded sets whose capture never arrived, and deletes accounts still unverified 7 days after signup |
| Account cleanup | Deletes a user's R2 files after they delete their account                                                                                      |

## Adding an endpoint

1. Define the request and response schemas in [`@repo/common`](../../packages/common/README.md) and rebuild it.
2. Add the service method, the controller and the route. Validate input in the route with `validateSchema`.
3. Mount a new router in `src/routes/index.ts`.
4. Describe the endpoint in `src/openapi/paths/`.
5. Add tests.

## Testing

| Command                               | Needs                                            |
| ------------------------------------- | ------------------------------------------------ |
| `yarn workspace api test:unit`        | Built shared packages; no Docker or `.env` files |
| `yarn workspace api test:integration` | Docker and `apps/api/.env.test`                  |
| `yarn workspace api test`             | Both of the above                                |
| `yarn workspace api test:coverage`    | Both of the above                                |

For `.env.test`, copy your `.env` and change two values:

```
DATABASE_URL="postgresql://postgres:postgres@localhost:5433/app_test?schema=public"
REDIS_URL="redis://localhost:6380"
```

Integration tests apply migrations themselves and **delete data** as they run. They refuse to start unless `DATABASE_URL` contains `_test`.

Unit tests mirror `src/`. Those for `@repo/common` are here too, in `tests/unit/common/`.

## Other scripts

Run with `yarn workspace api <script>`.

| Script           | Purpose                                                                              |
| ---------------- | ------------------------------------------------------------------------------------ |
| `build`          | Type-check and bundle to `dist/`                                                     |
| `start`          | Run the bundle. Loads no `.env` file, so set the variables, including `NODE_ENV`     |
| `calibrate:form` | Score the recorded fixtures and **overwrite** `05-CALIBRATION.md`; see options below |
| `eval:workouts`  | Compare LLM models on workout generation. Makes paid API calls                       |

`calibrate:form` accepts `--out <file>` to write elsewhere, `--append` to keep the existing report, and `--label <text>` to name the run.
