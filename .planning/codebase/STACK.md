---
last_mapped_commit: fe3944130331739eb0734d4fc37120f342b5ab39
last_mapped_at: 2026-12-13
---
# Technology Stack

**Analysis Date:** 2026-12-13

## Languages

**Primary:**

- TypeScript ^5.9.3 - All workspaces: `apps/api`, `apps/native`, `packages/database`, `packages/common`, `packages/ui`, root tooling (`tsconfig.json`, `knip.ts`, `eslint.config.mjs`)

**Secondary:**

- JavaScript (CommonJS) - Expo/Metro/Babel config only: `apps/native/metro.config.js`, `apps/native/babel.config.js`, `apps/native/index.js`
- Prisma schema language - Data model: `packages/database/prisma/schema.prisma`, `packages/database/prisma/enums.prisma`, `packages/database/prisma/models/`
- SQL - Migrations: `packages/database/prisma/migrations/` (20 migration directories, from `20251220154536_init` to `20261125120000_drop_analysis_ai_model`)
- Bash - CI smoke test in `.github/workflows/ci.yml`

## Runtime

**Environment:**

- Node.js >=24 (declared in root `package.json` `engines`; CI uses `NODE_VERSION: "24"` in `.github/workflows/ci.yml`; EAS builds pin `node` `24.19.0` in `apps/native/eas.json`)
- Target for API bundle: `node24` (`apps/api/tsup.config.ts`)
- React Native runtime via Expo SDK 54 with the new architecture enabled (`newArchEnabled: true` in `apps/native/app.json`)

**Package Manager:**

- Yarn Classic 1.22.19 (`packageManager` in root `package.json`)
- Workspaces: `apps/*`, `packages/*`
- Lockfile: present (`yarn.lock`, CI uses `yarn install --frozen-lockfile`)
- Corepack used in CI (`corepack enable`)
- Postinstall hook: `patch-package` (root `package.json`); patch file at `patches/react-native-mediapipe-posedetection+0.4.0.patch`

## Frameworks

**Core (API - `apps/api`):**

- Express 5.1.x - HTTP server; entry `apps/api/src/index.ts`, app factory `apps/api/src/app.ts`
- Prisma 7.x (`prisma` ^7.2.0, `@prisma/client` ^7.3.0) - ORM; generator `prisma-client` writes to `packages/database/generated/prisma`
- `@prisma/adapter-pg` ^7.2.0 - Driver adapter; `PrismaPg` used in `packages/database/src/prisma.ts`
- BullMQ ^5.71.1 - Redis-backed job queue and worker (`apps/api/src/lib/queue.ts`, `apps/api/src/workers/index.ts`)
- Zod ^4.3.6 - Env and request validation (`apps/api/src/config/env.ts`, `packages/common`)
- `@asteasolutions/zod-to-openapi` ^8.5.0 - OpenAPI generation (`apps/api/src/openapi/`)
- `@scalar/express-api-reference` ^0.10.6 - API docs UI

**Core (Native - `apps/native`):**

- Expo SDK ~54.0.37 (`expo` in `apps/native/package.json`)
- Expo Router ~6.0.24 - File-based routing; root `apps/native/app/_layout.tsx`
- React 19.1.0 and React Native 0.81.5
- `@tanstack/react-query` ^5.96.2 - Server state; provider in `apps/native/app/_layout.tsx`
- `react-hook-form` ^7.66.0 with `@hookform/resolvers` ^5.2.2 - Forms
- `react-native-reanimated` ~4.1.1 with `react-native-worklets` 0.5.1 and `react-native-worklets-core` ^1.6.3 - Animation/worklets; Babel plugin `react-native-worklets-core/plugin` in `apps/native/babel.config.js`
- `react-native-gesture-handler` ~2.28.0, `react-native-safe-area-context` ~5.6.0, `react-native-screens` ~4.16.0
- `react-native-web` ^0.21.0 - Web target (`expo start --web`)

**Shared UI:**

- `packages/ui` (`@repo/ui`) - React Native component library; `react`, `react-native`, `@expo/vector-icons` are peer dependencies plus matching devDependencies

**Testing:**

- Vitest ^4.0.17 - Runner; config `apps/api/vitest.config.ts` (projects `unit` and `integration`)
- `@vitest/coverage-v8` 4.0.18 - Coverage (kept nohoisted per root `package.json` `nohoist`)
- Supertest ^7.2.2 - HTTP integration tests

**Build/Dev:**

- Turborepo ^2.5.6 - Task runner; `turbo.json`
- tsup ^8.5.1 - API bundle (`apps/api/tsup.config.ts`, ESM, splitting, sourcemaps, externals = dependencies) and workspace package builds (`packages/common`, `packages/database`, `packages/ui`)
- tsx ^4.22.4 - Dev server (`tsx watch`) and scripts
- cross-env ^10.1.0 - Cross-platform `NODE_ENV`
- TypeScript ^5.9.3 - `tsc --noEmit` type checks
- ESLint ^9 flat config with typescript-eslint type-checked rules; shared config `@repo/eslint-config` (root `eslint.config.mjs`); `eslint-plugin-react-hooks` ^5 in `apps/native`
- Prettier ^3.1.1 - Root `.prettierrc` (printWidth 80, double quotes, trailing commas `all`, LF)
- Knip ^6.38.0 - Unused deps/exports (`knip.ts`)
- syncpack ^15.3.3 - Version consistency (`.syncpackrc.json`)
- patch-package ^8.0.1 - Dependency patches
- Babel (`@babel/core` ^7.23.7, `babel-preset-expo` via Expo)
- Metro bundler - Expo default; customized in `apps/native/metro.config.js` (monorepo watch folders, `tflite` asset extension)
- EAS CLI - Native builds (`apps/native/eas.json`, profiles `development`, `development-simulator`, `preview`, `production`; `appVersionSource: remote`)

**Native capabilities (Expo / native modules):**

- `react-native-vision-camera` ^4.7.3 - Camera for recording sets (permission text in `apps/native/app.json`)
- `react-native-fast-tflite` ^2.0.0 - TFLite inference; `.tflite` asset extension in `apps/native/metro.config.js`
- `react-native-mediapipe-posedetection` 0.4.0 (patched) - MediaPipe pose detection; models in `apps/native/assets/models/` (`pose_landmarker_full.task`, `movenet_singlepose_lightning_int8.tflite`)
- `vision-camera-resize-plugin` ^3.2.0, `react-native-worklets-core` ^1.6.3 - Frame processing
- `expo-dev-client` ~6.0.21 - Custom dev build (required for camera/ML native modules)
- `expo-secure-store` ~15.0.8 - Token storage (`apps/native/src/api/tokenStore.ts`)
- `@react-native-async-storage/async-storage` 2.2.0
- `expo-image-picker` ~17.0.11, `expo-image-manipulator` ~14.0.8 - Avatar selection and resizing
- `expo-notifications` ~0.32.17 - Local workout reminders (`apps/native/src/hooks/useNotificationReminder.ts`)
- `expo-speech` ~14.0.8 - Spoken coaching
- `expo-keep-awake` ~15.0.8, `expo-screen-orientation` ~9.0.9, `expo-linking` ~8.0.12, `expo-constants` ~18.0.14, `expo-system-ui` ~6.0.7, `expo-linear-gradient` ~15.0.7, `expo-status-bar` ~3.0.8
- `@react-native-community/datetimepicker` 8.4.4 - Date inputs
- `react-native-draggable-flatlist` ^4.0.3 - Reordering lists
- `fflate` ^0.8.2 - Gzip of request bodies (`apps/native/src/api/client.ts`)
- `react-native-sse` ^1.2.1 - Server-Sent Events client (`apps/native/src/hooks/useAnalysisStatus.ts`)

## Key Dependencies

**Critical (API):**

- `@anthropic-ai/sdk` ^1.4.0 - LLM calls; `apps/api/src/lib/llm/anthropicProvider.ts`, constructed with `maxRetries: 0` in `apps/api/src/lib/llm/index.ts` (retries handled by the app)
- `@aws-sdk/client-s3` ^3.1019.0 and `@aws-sdk/s3-request-presigner` ^3.1019.0 - S3-compatible client pointed at Cloudflare R2 (`apps/api/src/lib/r2.ts`)
- `@smithy/node-http-handler` ^4.5.0 - Timeouts and keep-alive agent for the R2 client
- `ioredis` ^5.10.1 - Redis client for BullMQ and pub/sub (`apps/api/src/lib/redis.ts`)
- `bullmq` ^5.71.1 - Queues `form-analysis` and `analysis-maintenance` (`apps/api/src/lib/queue.ts`)
- `jsonwebtoken` ^9.0.3 - JWT auth (`apps/api/src/middlewares/auth/authentication.ts`)
- `bcrypt` ^5.1.1 - Password hashing (native addon; requires build tooling on install)
- `helmet` ^8.1.0, `cors` ^2.8.5, `express-rate-limit` ^8.5.2 - Security middleware (`apps/api/src/app.ts`, `apps/api/src/middlewares/authRateLimiter.ts`)
- `pino` ^10.3.1, `pino-http` ^11.0.0 - Structured logging (`apps/api/src/lib/logger.ts`)
- `ms` ^2.1.3 - Duration parsing for `JWT_EXPIRES_IN` / `REFRESH_TOKEN_EXPIRES_IN`
- `http-status-codes` ^2.3.0 - Status constants (API and native)
- `@repo/common` (`packages/common`) - Shared Zod schemas, including `analysisStatusEventSchema`
- `@repo/db` (`packages/database`) - Prisma client singleton, re-exported generated enums (`Role`, `ProcessingStatus`, etc.)

**Critical (Native):**

- `@tanstack/react-query` - Data fetching and caching
- `react-native-vision-camera` and `react-native-mediapipe-posedetection` - Pose capture pipeline (`apps/native/src/pose/`)
- `expo-secure-store` - Refresh/access token persistence

**Infrastructure / tooling:**

- `dotenv` ^17.2.3 - Loads `.env` for Prisma CLI (`packages/database/prisma.config.ts`) and the API devDependency
- `pino-pretty` ^13.1.3 - Dev-only log transport (API devDependency)
- `supertest` ^7.2.2 - Integration tests

## Configuration

**Environment (API):**

- Validated at startup with Zod in `apps/api/src/config/env.ts`; the process throws on invalid values. Never read `process.env` elsewhere in the API.
- Variable names (from `apps/api/.env.example` and `env.ts`):
  - Server: `PORT`, `SERVICE_NAME` (`api` | `worker`), `LOG_LEVEL`, `NODE_ENV` (`development` | `production` | `test`)
  - Database: `DATABASE_URL` (PostgreSQL)
  - Auth: `JWT_SECRET` (min 32 chars), `JWT_EXPIRES_IN` (default `15m`), `REFRESH_TOKEN_EXPIRES_IN` (default `7d`)
  - Redis: `REDIS_URL` (default `redis://localhost:6379`)
  - CORS: `CORS_ALLOWED_ORIGINS` (comma-separated, default `http://localhost:8081`)
  - Form analysis pipeline: `ANALYSIS_MAX_ATTEMPTS`, `ANALYSIS_BACKOFF_DELAY_MS`, `ANALYSIS_STUCK_TIMEOUT_MS`, `ANALYSIS_REAPER_INTERVAL_MS`, `ANALYSIS_PENDING_TIMEOUT_MS`
  - LLM: `ANTHROPIC_API_KEY` (optional outside production, required when `NODE_ENV=production`), `LLM_MODEL_PRIMARY` and `LLM_MODEL_FALLBACK` (default `claude-sonnet-5-5`), `LLM_EFFORT_PRIMARY` (default `medium`), `LLM_EFFORT_FALLBACK` (default `high`), `LLM_PRIMARY_TIMEOUT_MS`, `LLM_FALLBACK_TIMEOUT_MS`, `LLM_MAX_TOKENS`
  - Quotas: `AI_GENERATION_DAILY_CAP`, `AI_GENERATION_DEADLINE_MS`, `FORM_ANALYSIS_DAILY_CAP`, `FORM_ANALYSIS_DAILY_RETRY_CAP`
  - Storage: `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_DOMAIN`
- Cross-field constraints enforced in `env.ts` (e.g. `ANALYSIS_STUCK_TIMEOUT_MS` must exceed the worst-case retry budget and `ANALYSIS_STUCK_TIMEOUT_MS + ANALYSIS_REAPER_INTERVAL_MS` must not exceed 180000 ms)
- Env files: `apps/api/.env`, `apps/api/.env.test`, `packages/database/.env`, `packages/database/.env.test` exist locally and are gitignored (`.env`, `.env.test`, `.env.production`, `.env.development`). Templates: `apps/api/.env.example`, `packages/database/.env.example`.
- Unit tests supply env inline from `apps/api/tests/unit/helpers/unitEnv.ts` (wired via `test.env` in `apps/api/vitest.config.ts`); they do not read `.env.test`.
- Loading: the `dev`, `eval:workouts` scripts use `--env-file=.env`; `packages/database/prisma.config.ts` imports `dotenv/config`.

**Environment (Native):**

- `EXPO_PUBLIC_API_BASE_URL` - Read by `apps/native/src/api/client.ts`; throws at import if unset. Expo inlines `EXPO_PUBLIC_*` variables at build time. Template: `apps/native/.env` (gitignored).
- App identity and plugin config in `apps/native/app.json` (bundle ID `com.benagami.caliai` on iOS, package `com.cali.ai` on Android, scheme `cali-ai`, EAS project ID in `extra.eas.projectId`).
- EAS build profiles in `apps/native/eas.json`.

**Build and tooling config:**

- Root: `package.json`, `turbo.json` (tasks `build`, `dev`, `test`, `lint`, `check-types`, `db:generate`, `db:migrate:*`), `tsconfig.json`, `eslint.config.mjs`, `knip.ts`, `.syncpackrc.json`, `.prettierrc`, `.prettierignore`
- API: `apps/api/package.json`, `apps/api/tsconfig.json` (extends `@repo/typescript-config/node.json`, types `node` and `vitest/globals`), `apps/api/tsup.config.ts`, `apps/api/vitest.config.ts`, `apps/api/eslint.config.mjs`
- Database: `packages/database/prisma.config.ts` (migrations path `prisma/migrations`, seed `tsx prisma/seed.ts`), `packages/database/tsup.config.ts`
- Native: `apps/native/app.json`, `apps/native/eas.json`, `apps/native/metro.config.js`, `apps/native/babel.config.js`, `apps/native/tsconfig.json`, `apps/native/eslint.config.mjs`
- Docker: `docker-compose.yaml` (Postgres 18 alpine on `:5434` dev and `:5433` test; Redis 7 alpine on `:6379` dev and `:6380` test)

## Platform Requirements

**Development:**

- Node.js 24+, Yarn 1.22.19 (via Corepack)
- Docker for Postgres and Redis (`docker-compose.yaml`)
- Prisma client generation: `yarn workspace @repo/db db:generate` (output `packages/database/generated/prisma`)
- Native: Expo custom dev build (`expo-dev-client`), Android Studio or Xcode for native builds; run Expo and EAS commands from `apps/native`
- `bcrypt` native compilation requires a working C++ toolchain

**Production:**

- API: Node.js 24 running the tsup bundle (`apps/api/dist/index.js`, `yarn start`); `NODE_ENV=production` requires `ANTHROPIC_API_KEY`. Worker runs the same bundle with `SERVICE_NAME=worker`.
- PostgreSQL 18 (per CI and docker-compose images)
- Redis 7 (BullMQ and progress pub/sub)
- Cloudflare R2 bucket for avatar and object storage
- Mobile: iOS and Android via EAS Build (profiles `preview` distribution internal, `production` with autoIncrement and `submit.production`)

---

*Stack analysis: 2026-12-13*
