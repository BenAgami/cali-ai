---
created: 2026-12-17T13:01:57.000Z
title: Split lib/queue.ts into one file per queue
area: api
files:
  - apps/api/src/lib/queue.ts
  - apps/api/src/lib/shutdown.ts
  - apps/api/src/services/captureService.ts
  - apps/api/src/services/accountDeletionService.ts
  - apps/api/src/workers/index.ts
  - apps/api/tests/integration/helpers/queue.ts
  - apps/api/tests/integration/workers/analysisWorker.test.ts
  - apps/api/vitest.config.ts
---

# Split `lib/queue.ts` into one file per queue

**Status:** planned for the PR after account deletion (#78). Branch from `main` once that has merged, because both change the same files.

## Why

`apps/api/src/lib/queue.ts` defines three unrelated queues, and two things are repeated around it:

- **Closing queues:** `lib/shutdown.ts`, `tests/integration/helpers/queue.ts` and `tests/integration/workers/analysisWorker.test.ts` each list the queues to close by hand. A new queue is easy to miss: `analysisWorker.test.ts` doesn't close `accountCleanupQueue` today.
- **Adding jobs:** `captureService` and `accountDeletionService` both wrap `queue.add` in `withTimeout` with their own `ENQUEUE_TIMEOUT_MS`.

This is a refactor. Nothing the API does should change.

## Target layout

```
apps/api/src/lib/queues/
  formAnalysis.ts     queue and job names, AnalysisJobData, formAnalysisQueue
  maintenance.ts      queue and job names, maintenanceQueue
  accountCleanup.ts   queue and job names, AccountCleanupJobData, retry settings, accountCleanupQueue
  index.ts            re-exports, closeQueues()
apps/api/src/utils/
  enqueueJob.ts       queue.add with a timeout
```

## Steps

1. **Split the file.** Move each queue with its constants, types and comments, then delete `lib/queue.ts`. Everything imports from `lib/queues`, never from a single queue's file, so one test mock covers them all.
2. **Add `closeQueues()`** to `index.ts`. It closes every queue, one after another as `shutdown.ts` does now. Use it in the three places listed above.
3. **Add `enqueueJob(queue, name, data, jobId)`** with the shared 5-second timeout, and use it in both services. Move the comment that explains the timeout from `captureService.enqueue` with it. If BullMQ's generics need casts, export only the shared timeout constant instead.
4. **Update the references:**
   - Imports in `services/`, `workers/` and `lib/shutdown.ts`.
   - `vi.mock` paths in the unit tests for `shutdown`, `captureService` and `accountDeletionService`. The `shutdown` test should mock `closeQueues` and keep checking the order: workers, progress bus, queues, Redis, Prisma.
   - The coverage exclusion in `apps/api/vitest.config.ts`.
   - `lib/queue.ts` mentions in `.planning/codebase/`, including the "New background job" steps in `STRUCTURE.md`.

## Must not change

- **Queue names, job names and job data.** Jobs already waiting in Redis depend on them. Account cleanup jobs wait at least 15 minutes, so some may be pending during a deploy.
- **Each queue's retry, delay and retention settings.**
- **Error handling in each service.** Both return 503 when the job can't be added, but `captureService` must also mark the run as failed, and `accountDeletionService` must delete nothing. `enqueueJob` only throws; the services keep their own `catch`.

## Out of scope

- Splitting `workers/index.ts`.
- New queues, or changes to concurrency.

## Done when

- [x] `lib/queue.ts` is gone and nothing refers to it
- [x] `shutdown.ts` and the test helpers close queues only through `closeQueues()`
- [x] Only `enqueueJob.ts` sets the enqueue timeout
- [x] Lint, type checks, formatting, Knip, and the unit and integration tests pass, with no assertions changed except in the `shutdown` test
- [x] This file is moved to `.planning/todos/completed/`
