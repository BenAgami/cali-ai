# @repo/db

The Prisma 7 schema, migrations and PostgreSQL client. Only `apps/api` uses it; the native app gets its types from `@repo/common`.

## Setup

1. Start the databases from the repo root: `docker compose up -d`.
2. Copy `.env.example` to `.env` and point it at the dev database:

   ```
   DATABASE_URL="postgresql://postgres:postgres@localhost:5434/app_dev?schema=public"
   ```

3. Generate the client, apply the migrations, seed the exercises and build:

   ```sh
   yarn workspace @repo/db db:generate
   yarn workspace @repo/db db:migrate:deploy
   yarn workspace @repo/db db:seed
   yarn workspace @repo/db build
   ```

PostgreSQL 18 or later is required, because `users.uuid` defaults to its built-in `uuidv7()`.

This `.env` is only for the Prisma CLI, and every `db:*` script needs `DATABASE_URL` to be set, even `db:generate`. A `DATABASE_URL` already in the environment wins over the file, which is how the integration tests migrate the test database on `:5433`. At runtime this package reads no env; the API passes its own validated URL to `connectPrisma`.

## Usage

Connect once at startup:

```ts
import { connectPrisma } from "@repo/db";

await connectPrisma(env.databaseUrl, env.runtimeEnv === "production");
```

Then get the client inside services:

```ts
import { getPrismaClient, ProcessingStatus } from "@repo/db";

const pendingSets = await getPrismaClient().recordedSet.findMany({
  where: { userId, processingStatus: ProcessingStatus.PENDING },
});
```

- `getPrismaClient()` throws until `connectPrisma` has resolved, so call it inside functions, not at module level.
- `disconnectPrisma()` closes the connection on shutdown.
- Generated enums, model types and the `Prisma` namespace come from the same entry point.
- Never create another `PrismaClient` in the API.

## Layout

```
prisma/
├── schema.prisma     generator and datasource
├── enums.prisma      all enums
├── models/           models, grouped by domain
├── migrations/       committed SQL migrations
└── seed.ts           upserts the base exercises
src/
├── index.ts          public exports
└── prisma.ts         client lifecycle
generated/prisma/     generated client (gitignored)
```

`models/workout-plan.prisma` also holds `WorkoutExercise` and `WorkoutRun`. For what each table is for, see [docs/data-model.md](../../docs/data-model.md); the schema is the source of truth where they differ.

## Scripts

Run with `yarn workspace @repo/db <script>`.

| Script              | Purpose                                                           |
| ------------------- | ----------------------------------------------------------------- |
| `db:generate`       | Regenerate the client from the schema                             |
| `db:migrate:dev`    | Create a migration from schema changes and apply it               |
| `db:migrate:deploy` | Apply pending migrations                                          |
| `db:migrate:reset`  | **Delete all data** without asking, then re-apply every migration |
| `db:seed`           | Upsert the base exercises; safe to run again                      |
| `db:studio`         | Open Prisma Studio                                                |
| `build` / `dev`     | Bundle to `dist/`, once or on every change                        |

Prisma 7 no longer chains these steps: `db:migrate:dev` doesn't regenerate the client, and `db:migrate:reset` doesn't seed.

## Changing the schema

1. Edit the files in `prisma/models/` or `prisma/enums.prisma`.
2. Run `yarn workspace @repo/db db:migrate:dev --name <change>`. Read the generated SQL: Prisma turns a rename into a drop and a create, which loses data unless you edit it (add `--create-only` to edit before applying).
3. Run `db:generate`, then `build`. The API imports `dist/`, not the source.
4. If you changed an enum that `@repo/common` mirrors, update it there too.
5. If you added a model, add it to `MODELS` in `apps/api/tests/unit/helpers/prismaMock.ts` so unit tests can mock it.
6. Commit the migration with the schema change. Never edit a migration that has been merged.

## Testing

Integration tests use the real test database. Unit tests mock `getPrismaClient`, and the mock must be partial: a full one drops the generated enums that the code under test reads.

```ts
vi.mock("@repo/db", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@repo/db")>()),
  getPrismaClient: vi.fn(),
}));

let prisma: PrismaMock;

beforeEach(() => {
  prisma = createPrismaMock();
  vi.mocked(getPrismaClient).mockReturnValue(asPrismaClient(prisma));
});
```

The helpers come from `apps/api/tests/unit/helpers/prismaMock.ts`; `exerciseService.test.ts` is a full example.
