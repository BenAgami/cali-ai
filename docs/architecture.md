# CaliAI – System Architecture

---

# 1. High-Level Overview

CaliAI is a Turborepo monorepo with three runtime pieces:

- Mobile client (React Native / Expo custom dev build)
- Backend API and analysis worker (Node.js / Express 5)
- Database (Postgres) and Redis (job queue)

Pose estimation runs **on the phone**. Video never leaves the device; the server
receives body keypoints and turns them into feedback. There is no separate AI
microservice.

```mermaid
flowchart TD
    Mobile["Mobile App (React Native)"]
    API["Backend API (Express)"]
    Worker["Analysis Worker (BullMQ)"]
    DB["Postgres"]
    Redis["Redis"]

    Mobile -->|"Keypoints, gzipped"| API
    API -->|"Store capture, enqueue"| DB
    API --> Redis
    Redis --> Worker
    Worker -->|"Store result"| DB
    Worker -->|"Progress events"| API
    API -->|"SSE"| Mobile
```

---

# 2. System Components

## 2.1 Mobile Application

- Camera capture with `react-native-vision-camera`
- A frame processor runs MediaPipe PoseLandmarker (33 keypoints, GPU delegate,
  about 30 fps) through `react-native-mediapipe-posedetection`; see
  `.planning/phases/05-ai-form-analysis-camera-post-set/05-POSE-RUNTIME-DECISION.md`
- Keypoints are buffered with timestamps; no video file is recorded
- A setup check (framing guide, trackability, light) gates the countdown that
  starts recording
- Sends the keypoints to the API when the set ends, then listens for progress
  and results over SSE; an in-app banner announces the result
- Asks for, and records, consent to send profile data to the LLM provider
  for workout generation

Requires a custom Expo dev build (`expo-dev-client`); it does not run in Expo Go.

## 2.2 Backend API

Three tiers: route → controller → service → Prisma.

- Authentication, recorded sets, workouts, profile
- `POST /api/recorded-sets/:id/capture`: validates and stores the keypoints,
  enqueues an analysis job, returns 202 with a job ID
- `GET /api/recorded-sets/:id/status`: SSE stream of job progress

## 2.3 Analysis Worker

A BullMQ worker. For each job it:

1. Decodes the stored keypoints (gzip-json-v1)
2. Runs `computeFormMetrics` (pure TypeScript in `apps/api/src/metrics/`):
   preprocess, trackability, rep segmentation, rubric evaluation, scoring and
   finding selection
3. If the set is `UNTRACKABLE`, short-circuits: no feedback text, the result
   holds camera advice
4. Otherwise loads the user's previous scored set of the same exercise and runs
   `composeFeedback` (also pure, in `apps/api/src/metrics/`), which writes the
   feedback from reviewed template text in the rubrics
5. Persists the result with a guarded, idempotent write (a late or duplicate
   run cannot overwrite a finished one)
6. Completes the run and emits the completion event

**Score, band and feedback are deterministic; no LLM is involved.** The rubric
decides the dimension results, the 0-100 score and the band, and chooses which
findings are reported. `composeFeedback` words them from template text: it
picks a phrasing variant per set (seeded by the recorded set id), links related
findings (a rubric's known pairs, findings on the same reps, findings only in
the last reps), and compares the set with the previous one. The raw score is
stored for trends and is never returned by the API.

Versions stored with every result: `metrics-v2` (metrics pipeline),
`rubric-v2` (calibrated thresholds, see `05-RUBRICS.md` and
`05-CALIBRATION.md`) and `feedback-templates-v1` (template text and
composition rules).

## 2.4 Database (Postgres)

Stores users, exercises, recorded sets, pose captures, analysis results,
and findings. See `data-model.md`.

## 2.5 Object Storage (Cloudflare R2)

Used for user avatars only. No video or frames are stored.

---

# 3. Request Flow – Form Analysis

1. User picks an exercise and is offered the option to record the set. If they
   decline, the set is logged without analysis and nothing below runs.
2. If they accept, the camera opens. The phone runs pose estimation on live
   frames and buffers keypoints.
3. The set ends. The phone compresses the keypoints and calls
   `POST /api/recorded-sets/:id/capture`.
4. The API validates (Zod), stores a `PoseCapture`, sets the recorded set to
   `PROCESSING`, enqueues the job and returns 202.
5. The phone subscribes to the SSE status stream.
6. The worker analyzes the capture and stores the result.
7. The recorded set becomes `COMPLETED` (or `FAILED`); the phone receives the event
   and shows the feedback.

Recorded sets stuck in `PROCESSING` for more than 3 minutes are failed
automatically.

---

# 4. Feedback Quality

- No form data leaves our servers: feedback is composed from reviewed template
  text, so nothing about a set is sent to an LLM provider.
- The template text follows the rules a unit test enforces: no joint-angle
  numbers, no medical or injury language, nothing about the user's body.
- Output is structured: up to 2 corrections, positives first.
- Every result records the template version, rubric version and metrics
  version so results can be compared and recomputed.
- Per-exercise definitions (keypoints used, metrics, target ranges, error tags,
  rubric) are data in `@repo/common`, so adding an exercise is configuration,
  not a new pipeline.

---

# 5. Training Data

The rubric (deterministic metrics) scores each set, and templates write the
coaching text. No own model is planned: it was meant to replace the LLM's
per-set cost, and a model trained on rubric labels can only match a rubric
that already costs nothing.

- Each result stores its label: the score, per-rep error tags and the
  metrics, rubric and template versions (`rawFeedback`), with the pose model
  version on the capture.
- Every recorded set currently keeps its raw keypoints. Retention (opt-in
  consent or deletion after analysis) is decided before launch.
- Past sets are not re-scored when the rubric changes.

---

# 6. Turborepo Structure

- `apps/api` – Express API and worker
- `apps/native` – Expo app
- `packages/database` – Prisma schema and client
- `packages/common` – Zod schemas, analysis functions, exercise definitions

---

# 6a. AI Workout Generation

- Synchronous `POST /api/workout-plans/generate` (no queue); returns a draft plan the client previews, then saves through the normal workout endpoint.
- Consent can be withdrawn (`DELETE /api/users/me/ai-consent`, from Your data in Settings). Generation then fails with 428 `AI_CONSENT_REQUIRED`, and a running one stops before its next attempt.
- Shared gate `aiPrerequisitesService.assertAiPrerequisites` checks profile completeness, AI consent and catalog; Phase 5 reuses it for form analysis (where it now only supplies the experience level).
- The prompt carries the fitness level, goal, height, weight, age and typed goal, plus the sex when it is saved. The birth date is never sent. The model decides how age affects volume and rest; sex only adjusts lightly within the level's ranges. A skipped sex is not mentioned at all.
- `LlmProvider` interface with `AnthropicProvider`: structured outputs, a per-request exercise-code enum (no exercise outside the catalog), `maxRetries: 0`, `AbortSignal` for timeouts (no `withTimeout`).
- Attempt ladder: the primary model, the primary again with validation feedback, then the fallback. Both default to Claude Sonnet 5.5, with higher effort on the fallback (`LLM_MODEL_*`, `LLM_EFFORT_*`).
- Errors: 428 `PROFILE_INCOMPLETE` / `BIRTH_DATE_REQUIRED` / `BODY_METRICS_REQUIRED` / `AI_CONSENT_REQUIRED`, 429 `DAILY_LIMIT_REACHED`, 409 `GENERATION_IN_PROGRESS`, 503 `GENERATION_FAILED` / `CATALOG_EMPTY`.
- Daily cap via `AI_GENERATION_DAILY_CAP` (rolling 24h, counts all `workout_generations` rows).
- Provenance: saved plans carry `ai_model` and `generation_id`.
- Deploy: run `yarn workspace @repo/db db:seed` after `db:migrate:deploy` so the `dip` exercise exists.

---

# 7. Architecture Principles

- Pose runs where the video is, so video stays on the device.
- Deterministic code measures and explains; the LLM only plans workouts.
- Store the least data that serves the purpose; ask before keeping more.
- Version everything that affects a result (pose model, metrics, rubric,
  feedback templates; prompt and LLM model for generated workouts).
- Exercises are data, not code.

---

# 8. Open Decisions

- Pricing model and the cost cap per analysis
- Keypoint retention after analysis (opt-in consent or deletion), before launch
- Consent wording, minimum age and legal review
