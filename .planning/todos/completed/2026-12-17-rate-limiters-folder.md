---
created: 2026-12-17T13:55:13.000Z
title: Move the rate limiters into their own folder
area: api
files:
  - apps/api/src/middlewares/authRateLimiter.ts
  - apps/api/src/middlewares/accountDeletionRateLimiter.ts
  - apps/api/src/routes/auth.ts
  - apps/api/src/routes/user.ts
---

# Move the rate limiters into their own folder

**Status:** planned for a PR after account deletion. Branch from `main` once that has merged, because it adds the second limiter.

## Why

The two rate limiters sit loose in `middlewares/`, more are likely, and they repeat almost all of their options. This is a refactor. Nothing the API does should change.

## Target layout

```
apps/api/src/middlewares/rateLimiters/
  createRateLimiter.ts   shared defaults: window, headers, test skip, 429 response
  auth.ts                10 requests, per IP
  accountDeletion.ts     5 requests, per user
  index.ts               re-exports, like middlewares/auth/index.ts
```

## Steps

1. **Add `createRateLimiter(options)`** with the shared defaults. Each limiter passes only what differs.
2. **Move both limiters**, keeping the comment that the account deletion one must be mounted after `authenticateToken`.
3. **Update the imports** in `routes/auth.ts` and `routes/user.ts`, and any mentions in `.planning/codebase/`.

## Must not change

- Each limiter's limit, window, key and response, including the different messages.
- Each limiter keeps its own counter: call `rateLimit` once per limiter.

## Done when

- [x] No rate limiter is left directly in `middlewares/`
- [x] Lint, type checks, formatting, Knip, and the unit and integration tests pass
- [x] This file is moved to `.planning/todos/completed/`
