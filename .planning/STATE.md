---
gsd_state_version: 1.0
milestone: v1.0
milestone_name: milestone
status: ready_to_plan
stopped_at: Completed 05.4-02-PLAN.md; Phase 5.4 device-verified and merged in PR #75
last_updated: "2026-12-16T00:00:00.000Z"
progress:
  total_phases: 13
  completed_phases: 8
  total_plans: 57
  completed_plans: 57
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-03-21)

**Core value:** Users can record themselves doing calisthenics exercises and get actionable AI feedback on their form — what they did well and what to fix.
**Current focus:** Phase 5.4 — Expo SDK 55 → 57 (Expo upgrade PR 5)

## Current Position

Phase: 05.4 (expo-sdk-55-57) — COMPLETE, device-verified and merged in PR #75 (2026-12-16). `v0.6.0` tags that merge commit, whose files still say `0.5.1`. The app still has no tested release build, see `codebase/CONCERNS.md`. The Expo upgrade path is 54 → 55 → 57 → 58; the SDK 58 step is blocked, see Blockers/Concerns.
After it, outside the phases: email verification, password reset and account deletion (#78, #91; PRs #87, #92, #96, #98, #99, #100), complete on 2026-12-28 and versioned `v0.7.0`. Social sign-in (#77) is not part of it.
Previous: 05.3 (expo-sdk-54-55) — COMPLETE, device-verified and merged in PR #74 (2026-12-15).
Before that: 05.2 (fix-pr-review-findings-for-phase-5) — COMPLETE and merged with Phase 5 in PR #53, released as `v0.5.0` (2026-12-13). Follow-up fixes (#54, #55, #58–#63, #65) released as `v0.5.1` (2026-12-14).
Next: Phase 7 (Progress Tracking). The SDK 58 step waits for a fix in the camera libraries; check again before each new phase. Phase 5.1 (Training Data & Labeling) was removed on 2026-12-14; see Roadmap Evolution.
Plan: 2 of 2 (complete)

## Performance Metrics

**Velocity:**

- Total plans completed: 0
- Average duration: - min
- Total execution time: 0.0 hours

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
| ----- | ----- | ----- | -------- |
| -     | -     | -     | -        |

**Recent Trend:**

- Last 5 plans: -
- Trend: -

_Updated after each plan completion_
| Phase 02-user-profile P01 | 9 | 2 tasks | 12 files |
| Phase 02-user-profile P02 | 5 | 2 tasks | 8 files |
| Phase 02-user-profile P03 | 15 | 2 tasks | 5 files |
| Phase 01 P02 | 25min | 3 tasks | 11 files |
| Phase 01 P01 | 40min | 3 tasks | 20 files |
| Phase 01 P06 | 15min | 2 tasks | 6 files |
| Phase 01 P05 | 25min | 2 tasks | 5 files |
| Phase 01 P08 | 35min | 3 tasks | 12 files |
| Phase 01 P07 | 30min | 3 tasks | 18 files |
| Phase 01 P09 | 30min | 3 tasks | 12 files |
| Phase 01 P10 | multi-session | 3 tasks | 11 files |
| Phase 04 P01 | 20min | 3 tasks | 20 files |
| Phase 04 P07 | 25min | 3 tasks | 13 files |
| Phase 04 P03 | 20min | 3 tasks | 13 files |
| Phase 04 P04 | 20min | 2 tasks | 8 files |
| Phase 04 P05 | 20min | 2 tasks | 5 files |
| Phase 04 P08 | 20min | 3 tasks | 13 files |
| Phase 04 P10 | 10min | 2 tasks | 6 files |
| Phase 04 P06 | 20min | 3 tasks | 9 files |
| Phase 04 P11 | n/a | 2 tasks | 4 files |
| Phase 05 P03 | 15min | 2 tasks | 7 files |
| Phase 05 P04 | 25min | 2 tasks | 10 files |
| Phase 05 P01 | multi-session | 3 tasks | 8 files |
| Phase 05 P02 | 15min | 3 tasks | 5 files |
| Phase 05 P08 | resumed | 2 tasks | 11 files |
| Phase 05 P05 | interrupted | 2 tasks | 20 files |
| Phase 5 P06 | 25min | 3 tasks | 10 files |
| Phase 05 P12 | 25min | 3 tasks | 13 files |
| Phase 05 P13 | 40min | 2 tasks | 8 files |
| Phase 5 P11 | 60min | 3 tasks | 21 files |
| Phase 05 P09 | 40min | 2 tasks | 13 files |
| Phase 05 P15 | ~35min | 3 tasks | 10 files |
| Phase 05 P14 | 25min | 2 tasks | 8 files |
| Phase 05 P16 | n/a | 3 tasks | 12 files |
| Phase 05 P17 | n/a | 3 tasks | 20 files |
| Phase 05.2 P06 | 10min | 3 tasks | 11 files |
| Phase 05.2 P02 | 25min | 3 tasks | 11 files |
| Phase 05.2 P04 | 15min | 2 tasks | 7 files |
| Phase 05.2 P05 | 40min | 2 tasks | 9 files |
| Phase 05.2 P01 | 25min | 2 tasks | 5 files |
| Phase 05.2 P10 | 10min | 2 tasks | 6 files |
| Phase 05.2 P08 | 15min | 2 tasks | 4 files |
| Phase 05.2 P09 | 25min | 3 tasks | 5 files |
| Phase 05.2 P07 | 35min | 2 tasks | 12 files |
| Phase 05.2 P12 | 10min | 2 tasks | 7 files |
| Phase 05.2 P11 | 30min | 3 tasks | 12 files |
| Phase 05.2 P13 | 25min | 2 tasks | 8 files |

## Accumulated Context

### Decisions

Decisions are logged in PROJECT.md Key Decisions table.
Recent decisions affecting current work:

- Phase 1: Custom Expo dev build (react-native-vision-camera + react-native-fast-tflite) is a hard gate — validate on both simulators before writing any ML code. If it fails, on-device pose (Phase 5) is blocked and a new decision is needed.
- Phase 1: processingStatus state machine must implement full PENDING → PROCESSING → COMPLETED / FAILED with a 3-minute server-side timeout cleanup job. It currently never advances beyond PENDING.
- Phase 6 (real-time cues) is deferred (2026-10-21). When it returns, it follows Phase 5: post-set analysis validates the angle-detection approach and locks the feedback format that the real-time rule engine keys off.
- Phase 2 before Phase 4: AI workout generation prompt requires fitness level and goal from user profile for calibration.
- [Phase 02-user-profile]: Catch P2002 without meta.target check — Prisma 7 with pg driver adapter omits target field; code check alone is sufficient
- [Phase 02-user-profile]: Mock getSignedUrl in avatar upload tests — appropriate exception to no-mock rule for external AWS SDK I/O
- [Phase 02-user-profile]: useFocusEffect not useEffect on profile screen: Expo Router stack does not remount on back-navigation; useEffect with [] shows stale data after returning from profile-edit
- [Phase 02-user-profile]: Goal change detection snapshots initial goal on load, compares all fields before POST /me/goals to prevent duplicate UserGoal records on unchanged Save
- [Phase 02-user-profile]: AuthContext created as Rule 3 fix: native app had no JWT persistence; stores token in AsyncStorage under @cali_auth_token
- [Phase 02-user-profile]: One scheduleNotificationAsync call per selected weekday — WeeklyTriggerInput only accepts one weekday, so scheduling N days requires N calls
- [Phase 02-user-profile]: AsyncStorage stores both notification IDs (for cancellation) and config (for display) under separate keys workoutReminderIds and workoutReminderConfig
- [Phase 01]: Analysis env refuses boot unless stuck timeout > retry budget and stuck + reaper interval <= 180000 ms
- [Phase 01]: Analysis stage and sub-progress persisted as WorkoutSession columns (not an AnalysisJob table); queue form-analysis with { sessionId, captureId }
- [Phase 01]: Capture storage format gzip-json-v1; payload caps 1 MiB/3600 frames/180 s/5-60 fps/17-33 keypoints in @repo/common
- [Phase 01]: Session becomes PROCESSING at capture accept (QUEUED is a persisted stage); status events published fire-and-forget
- [Phase 01]: Workers run in the API process on dedicated Redis connections; session FAILED only on final attempt, capture errors are UnrecoverableError; reaper is a BullMQ job scheduler
- [Phase 01]: Capture/retry served at /api/sessions/:id/capture and /analysis/retry; retry reuses stored capture with a new job id; failed enqueue (5s timeout) fails the run ENQUEUE_FAILED and returns 503
- [Phase 01]: SSE stream orchestration lives in analysisStreamService (subscribe-then-read, monotonic filter, terminal close); 404/409 thrown before headers, post-flush errors logged and stream closed
- [Phase 04]: Saved workout is AI-generated iff aiModel non-null; ANTHROPIC_API_KEY required only in production
- [Phase 04]: BodyMetricsForm reports stored metric until edited so imperial rounding never counts as a change
- [Phase 04]: Shared assertAiPrerequisites gate throws 428 with first missing code; body metrics compared after 1-decimal rounding
- [Phase 04]: LLM calls use SDK signal+timeout with maxRetries 0; vendor errors normalized to five LlmError codes
- [Phase 04]: Plan validator re-checks numeric ranges server-side; failed generations count toward the daily cap; a shared AbortController deadline replaces withTimeout
- [Phase 04]: Generate screen derives its step from getMissingAiPrerequisites; a 428 refetches the profile; consent copy lives in aiMessages.ts
- [Phase 04]: Edited AI plans stay flagged: builder sends generationId on create only; disclaimer shows on Start when aiModel is non-null
- [Phase 04]: Generation save: foreign/failed generationId is 404, double save 409 GENERATION_ALREADY_SAVED; edits never clear aiModel
- [Phase 04]: Sonnet (claude-sonnet-5-5, effort medium) is primary per D-22 eval; fallback rung is Sonnet at high effort. Haiku missed thresholds (58% catalogValid, 33% levelDiffers) with timeouts/UNAVAILABLE.
- [Phase 05]: Pose runtime is MediaPipe PoseLandmarker via react-native-mediapipe-posedetection 0.4.0 (GPU, about 30 fps with targetFps 60); Android returns raw landscape landmarks so the adapter rotates per camera in portrait; C4 squat 88% marginal, pull-up/dim-light unverified
- [Phase 05]: Form analysis caps: 15 accepted captures/day and 5 accepted retries/day per user (`FORM_ANALYSIS_DAILY_RETRY_CAP`, added in Phase 5.2; refused retries do not count; retries do not count toward the capture cap). Both are checked in the write transaction under a per-user lock. The per-exercise-per-workout cap was removed 2026-11-12.
- [Phase 05]: 05-14: band cutoffs already match approved rubric; no segmentation params changed
- [Phase 05]: 05-17: fixed fixture dump rotation (180 deg tag), squat ROM ramp tightened, rubric-v1
- [Phase 05]: 05-18: device UAT 23/23 on a Galaxy S25+; hands-free start (D-22), auto-stop with spoken 3-2-1 (D-23) and spoken cues (expo-speech) added during UAT
- [Phase 05.2]: 05.2-04: PENDING sessions count as unrecorded when closing stale runs; AU-9 non-atomic Start accepted as risk
- [Phase 05.2]: 05.2-05: recorded sets use offset pagination (limit 1-100, default 50); unknown untrackable reasons answer generic advice
- [Phase 05.2]: 05.2-10: retry limit is per user, so one limit 429 shows the limit message on every FAILED row
- [Phase 05.2]: 05.2-08: feedbackService owns the LLM deadline (AbortSignal.timeout); unusable attempts are logged and the last LlmError is rethrown (superseded 2026-11-23: feedbackService removed)
- [Phase 05.2]: 05.2-07: daily cap checked inside the capture transaction behind SELECT ... FOR UPDATE on the user row (proven 5/5 runs)
- [Phase 05.2]: Retry row inserted last in the restart transaction so refused retries are never counted
- [Phase 05.2]: R-05: result write and COMPLETED flip commit in one transaction via completeRunWithResult
- [Phase 05, 2026-11-23]: Form feedback no longer uses an LLM. `metrics/composeFeedback.ts` words the selected findings from reviewed rubric text (detail variants, beginner cues, linked pairs), links related findings (pair, same reps, last-third fatigue) and compares with the user's previous scored set of the same exercise and rubric version. Results store `templateVersion` (`feedback-templates-v1`); `aiModelName` is null. `feedbackService`, the form prompt, `BANNED_PATTERNS` at runtime (now a unit test over the template text), `forbiddenTopics` and `ANALYSIS_LLM_TIMEOUT_MS` were removed. Reason: about $0.0067 per set (up to about 20% of a $15/month subscription at the daily cap), and an LLM failure failed analyses whose metrics were already computed.
- [Phase 05.2]: PR review fixes: OUT_OF_FRAME reachable (device no longer clamps x/y); recorded sets paginated ({ items, page }); result and COMPLETED written in one transaction; form-feedback prompt v2 omits degree features.
- [Phase 05.3]: Expo SDK 55 (RN 0.83.10) runs with mediapipe-posedetection 0.4.0, vision-camera 4.7.3, worklets-core 1.6.3 and draggable-flatlist 4.0.3 unchanged; both EAS builds and the device smoke set passed on a POCOPHONE F1
- [Phase 05.4]: Expo SDK 57 (RN 0.86.3) runs with the same four native libraries unchanged; both EAS builds and every planned device test passed on a POCOPHONE F1. The splash settings moved into the `expo-splash-screen` plugin

### Roadmap Evolution

- Phase 8 added: Designing the user UI and UX
- Phase 5.2 inserted after Phase 5: Fix PR review findings for phase 5 (URGENT). Runs before Phase 5.1; numbered 5.2 because 5.1 (Training Data & Labeling) already existed. Requirements: `.planning/phases/05-ai-form-analysis-camera-post-set/05-REVIEW-FINDINGS.md`
- Phase 5.1 (Training Data & Labeling) removed (2026-12-14). It was inserted to train an own model that would replace the LLM's per-set cost; since form feedback stopped using an LLM (2026-11-23), a model trained on rubric labels could only match a rubric that costs nothing. DATA-03 is met by the Phase 5 storage; DATA-01, DATA-02, DATA-04 and DATA-05 moved to v2. Past sets are not re-scored when the rubric changes.
- Phase 5.3 inserted after Phase 5.2: Expo SDK 54 → 55 (Expo upgrade PR 4). Not urgent work; it is inserted because it runs before Phase 7.
- Phase 5.4 inserted after Phase 5.3: Expo SDK 55 → 57 (Expo upgrade PR 5). Not urgent work; SDK 56 is skipped as a stop.

### Pending Todos

None.

### Blockers/Concerns

- INFRA-05 (gate passed 2026-10-22, plan 01-03): the Android dev build runs the MoveNet pose pass in a vision-camera frame processor (user-verified; device, keypoint count and mean score not reported), and the EAS iOS `development-simulator` build compiles. iOS runtime verification remains an accepted, deferred risk (no Mac or Apple developer account).
- Open decisions: pricing model and per-analysis cost cap; keypoint payload format; keypoint retention before launch (every recorded set keeps its keypoints until decided: opt-in consent per DATA-01/DATA-02, or deletion after analysis), with its consent wording, minimum age and legal review; rubrics for the four core exercises: RESOLVED (`05-RUBRICS.md`, calibrated against user clips as `rubric-v1`, see `05-CALIBRATION.md`). Advanced skills are post-MVP (EXCOV-01).
- RESOLVED (plan 01-04, roadmap criterion 6, 2026-11-08): pose model is BlazePose Full (33 points), passing 4/4 exercises vs 1/4 for MoveNet Lightning and Thunder; see `phases/01-infrastructure/01-POSE-MODEL-DECISION.md`. Phase 5 must integrate BlazePose on device (no official fast-tflite recipe) and recheck low light (pull-up has no dim take).
- RESOLVED (plan 05-10/05-16, 2026-11-10): the `withTimeout` cancellation concern. Workout generation (`AbortController` deadline) passes an abort signal that cancels the SDK request (form-analysis feedback did too until it stopped calling the LLM on 2026-11-23); `withTimeout` is kept only for the enqueue timeout, and its unused `code` parameter and `TimeoutCode` type were removed. Guarded idempotent writes remain.
- Pose runtime (decided plan 05-01, 2026-11-09): MediaPipe PoseLandmarker via `react-native-mediapipe-posedetection` 0.4.0 (GPU, about 30 fps on a Galaxy S25+), not custom fast-tflite BlazePose; see `phases/05-ai-form-analysis-camera-post-set/05-POSE-RUNTIME-DECISION.md`. Squat near-side chain 88% (marginal) and pull-up facing camera / dim light are unverified until device UAT. iOS runtime remains an accepted, deferred risk (no Mac or Apple developer account).
- Production deploys must run `yarn workspace @repo/db db:seed` after `db:migrate:deploy` so the `dip` exercise (Phase 4, D-14) exists; the seed is an idempotent upsert.
- Open (2026-11-23, follow-ups of the template switch): (1) RESOLVED 2026-11-23: recording a set has no prerequisites any more (no AI consent, goal or body metrics); the worker reads the fitness level from the job context and an unset level gets the beginner wording, while AI generation keeps the full gate; (2) `FORM_ANALYSIS_DAILY_CAP` and `FORM_ANALYSIS_DAILY_RETRY_CAP` now bound compute only; (3) the `WRITING_FEEDBACK` stage and the `LLM_TIMEOUT` failure reason stay for stored rows and clients.
- Resolved (2026-12-13, from the 05.2 device UAT; see `phases/05.2-fix-pr-review-findings-for-phase-5/05.2-HUMAN-UAT.md` Gaps): G-02 RESOLVED 2026-12-13, any access-token verification failure now returns 401, so the app refreshes or signs the user out; G-01 RESOLVED 2026-12-13 (`fix/orphaned-pending-sets`): the app sends a per-recording `clientRequestId` that makes `POST /api/recorded-sets` idempotent, and the reaper deletes `PENDING` sets with no capture after `ANALYSIS_PENDING_TIMEOUT_MS` (default 1 hour).
- Redis instance: BullMQ requires Redis. Local and CI use Redis 7; production hosting (Upstash or managed Redis) is still unconfirmed.
- RESOLVED (2026-12-14, quick task 261214-pte): `expo-doctor` passes 18/18. Its two accepted failures are gone: the manual Metro monorepo overrides were removed (Expo's automatic monorepo config replaces them), and `react-native-fast-tflite` was uninstalled with the rest of the MoveNet tooling.

- Expo SDK 58 is blocked (checked 2026-12-15): it uses React Native 0.88.2, which removed `RCTCxxBridge`. worklets-core 1.6.3 does not compile on iOS there (margelo/react-native-worklets-core#283, no released fix), and vision-camera 4.7.3 uses the same class. vision-camera 5 drops worklets-core, which mediapipe-posedetection 0.4.0 needs. SDK 57 is not affected.
- Expo developer tools button (2026-12-16): once, taps stopped working in the `development` build. The user attributed it to the floating button; the exact cause was not found. Confirm that a `preview` build is not affected before the release; see `phases/05.4-expo-sdk-55-57/05.4-VERIFICATION.md`.

### Quick Tasks Completed

| # | Description | Date | Commit | Directory |
|---|-------------|------|--------|-----------|
| 261214-pte | Remove unused MoveNet pose tooling and Metro overrides (Expo upgrade PR 1) | 2026-12-14 | 0ab700e | [261214-pte-remove-unused-movenet-pose-tooling-and-m](./quick/261214-pte-remove-unused-movenet-pose-tooling-and-m/) |
| 261215-e3f | Make the native API layer independent of the fetch implementation (Expo upgrade PR 2) | 2026-12-15 | 68866ee | [261215-e3f-make-the-native-api-layer-independent-of](./quick/261215-e3f-make-the-native-api-layer-independent-of/) |
| 261215-f1g | Make the request timeout cover the response body (Expo upgrade PR 3) | 2026-12-15 | d303d56 | [261215-f1g-keep-the-request-timeout-running-until-t](./quick/261215-f1g-keep-the-request-timeout-running-until-t/) |

## Session Continuity

Last session: 2026-12-16
Stopped at: Quick task 261215-f1g (request timeout covers the response body, Expo upgrade PR 3) merged as PR #73, like #71 and #72 (Expo upgrade PRs 1 and 2). Phase 5.3 (PR 4) merged as PR #74, device-verified. Phase 5.4 (PR 5) merged as PR #75, device-verified; Phase 7 not started
Resume file: None
