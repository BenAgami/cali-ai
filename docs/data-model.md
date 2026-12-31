# CaliAI - Data Model (MVP)

## 1. Modeling Goals

This model is designed for the MVP while staying compatible with near-term growth.

- Never persist video or frames; the phone sends keypoints only.
- Keypoint retention after analysis is decided before launch; until then every capture keeps its keypoints.
- Persist structured outputs, each with the versions that produced them.
- Support recorded set history and progress analytics.
- Keep tables query-friendly for mobile timelines and comparisons.

## 2. Core Relationships

```mermaid
erDiagram
    User ||--o{ UserIdentity : signs_in_with
    User ||--o{ BodyMetric : records
    User ||--o{ UserGoal : sets
    User ||--o{ RecordedSet : performs
    Exercise ||--o{ RecordedSet : selected_in
    WorkoutPlan ||--o{ RecordedSet : recorded_in
    RecordedSet ||--o| PoseCapture : captures
    RecordedSet ||--o| AnalysisResult : produces
    AnalysisResult ||--o{ AnalysisFinding : contains
    MilestoneDefinition ||--o{ UserMilestone : unlocks
    User ||--o{ UserMilestone : earns

    User {
        int id PK
        uuid uuid UK
        string email UK
        string username UK
        string full_name
        string password_hash
        timestamp email_verified_at
        int session_version
        string role
        string experience_level
        date birth_date
        string sex
        timestamp created_at
        timestamp updated_at
    }

    UserIdentity {
        int id PK
        int user_id FK
        string provider
        string provider_user_id
        timestamp created_at
    }

    Exercise {
        int id PK
        string code UK
        string display_name
        string exercise_type
        boolean is_active
        text description
        timestamp created_at
        timestamp updated_at
    }

    RecordedSet {
        int id PK
        int user_id FK
        int exercise_id FK
        int workout_plan_id FK
        int set_number
        string processing_status
        text notes
        timestamp performed_at
        timestamp processing_started_at
        timestamp processing_finished_at
        text failure_reason
        string analysis_stage
        float analysis_stage_progress
        text bullmq_job_id
        timestamp created_at
        timestamp updated_at
    }

    AnalysisResult {
        int id PK
        int recorded_set_id FK
        string outcome
        int form_score
        text[] untrackable_reasons
        json score_breakdown
        text summary_feedback
        json raw_feedback
        json metrics
        text metrics_version
        text prompt_version
        text rubric_version
        timestamp analyzed_at
        timestamp created_at
    }

    AnalysisFinding {
        int id PK
        int analysis_result_id FK
        int sort_order
        int[] rep_numbers
    }

    PoseCapture {
        int id PK
        int recorded_set_id FK
        bytes keypoints
        string keypoints_format
        string pose_model_name
        string pose_model_version
        decimal fps
        int frame_count
        string camera_view
        string device_model
        string app_version
        timestamp created_at
    }
```

### Phase 5 notes

- `RecordedSet.workoutPlanId` is a nullable FK to `WorkoutPlan` (SET NULL on delete, so the recorded set survives plan deletion). `setNumber` is the 1-based set within the workout run. Several recorded sets may share one `(workoutPlanId, setNumber)`: "Record again" creates a new recorded set and the latest is shown.
- `AnalysisResult.outcome` is `SCORED` or `UNTRACKABLE`. `formScore` is null when `UNTRACKABLE`, and `untrackableReasons` lists why. Phase 7 trend queries must filter `outcome = SCORED`. `formScore` is stored but never returned to the app (FORM-04).
- `AnalysisFinding.repNumbers` holds 1-based rep references (FORM-06).

## 3. Enums

`AnalysisOutcome`

- `SCORED`
- `UNTRACKABLE`

`Role`

- `USER`
- `ADMIN`

`AuthProvider`

- `GOOGLE`
- `APPLE`

`ExperienceLevel`

- `BEGINNER`
- `INTERMEDIATE`
- `ADVANCED`

`Sex`

- `MALE`
- `FEMALE`

`GoalType`

- `SKILL`
- `STRENGTH`
- `ENDURANCE`
- `MOBILITY`
- `CONSISTENCY`

`GoalStatus`

- `ACTIVE`
- `PAUSED`
- `COMPLETED`
- `DROPPED`

`ExerciseType`

- `DYNAMIC`
- `STATIC_HOLD`

`ProcessingStatus`

- `PENDING`
- `PROCESSING`
- `COMPLETED`
- `FAILED`

`AnalysisStage`

- `QUEUED`
- `ANALYZING_REPS`
- `WRITING_FEEDBACK`
- `COMPLETED`

`FindingType`

- `MISTAKE`
- `CORRECTION`
- `POSITIVE`

`FindingSeverity`

- `LOW`
- `MEDIUM`
- `HIGH`

## 4. MVP Tables

### 4.1 `users`

Purpose: authentication profile root.

Fields:

- `id` INT PK (internal relation key).
- `uuid` UUID UNIQUE DEFAULT `uuidv7()` (public identifier).
- `email` TEXT UNIQUE (store normalized lowercase).
- `username` TEXT UNIQUE.
- `full_name` TEXT.
- `password_hash` TEXT NULL (null for users who sign in with a provider).
- `email_verified_at` TIMESTAMPTZ NULL (null until the user enters an emailed verification or password reset code; set at signup for provider sign-ins; unverified users are blocked from most of the API).
- `session_version` INT DEFAULT `0` (raised by a password reset; access tokens carrying another version are rejected).
- `role` `Role` DEFAULT `USER`.
- `experience_level` `ExperienceLevel` NULL (nullable; new users start unset and set it in their profile or via Generate with AI).
- `birth_date` DATE NULL (a calendar date with no time zone; the age is calculated from it and never stored. A date below the minimum age is refused and not stored).
- `sex` `Sex` NULL (null together with a saved `birth_date` means the user skipped the question).
- `ai_consent_at` TIMESTAMPTZ NULL, `ai_consent_version` VARCHAR(20) NULL (consent to send profile data to the LLM provider; both NULL without consent, also after it is withdrawn).
- `created_at` TIMESTAMPTZ DEFAULT `now()`.
- `updated_at` TIMESTAMPTZ.

Indexes:

- unique on `email`, `username`, `uuid`.

### 4.1a `user_identities`

Purpose: links a user to the provider accounts they sign in with.

Fields:

- `id` INT PK.
- `user_id` INT FK -> `users(id)` ON DELETE CASCADE.
- `provider` `AuthProvider`.
- `provider_user_id` TEXT (the provider's own ID for the account, never the email).
- `created_at` TIMESTAMPTZ DEFAULT `now()`.

Indexes:

- unique on (`provider`, `provider_user_id`).
- index on `user_id`.

### 4.2 `user_goals`

Purpose: user profile goals and objective tracking.

Fields:

- `id` INT PK.
- `user_id` INT FK -> `users(id)` ON DELETE CASCADE.
- `goal_type` `GoalType`.
- `title` VARCHAR(120).
- `target_value` NUMERIC(10,2) NULL.
- `target_unit` VARCHAR(30) NULL (example: `reps`, `seconds`, `recordedSets_week`).
- `target_date` DATE NULL.
- `status` `GoalStatus` DEFAULT `ACTIVE`.
- `completed_at` TIMESTAMPTZ NULL.
- `created_at` TIMESTAMPTZ DEFAULT `now()`.
- `updated_at` TIMESTAMPTZ.

Indexes:

- `idx_user_goals_user_status` on (`user_id`, `status`).

### 4.3 `body_metrics`

Purpose: measurable physical progress points over time.

Fields:

- `id` INT PK.
- `user_id` INT FK -> `users(id)` ON DELETE CASCADE.
- `height_cm` DOUBLE PRECISION NULL.
- `weight_kg` DOUBLE PRECISION NULL.
- `created_at` TIMESTAMPTZ DEFAULT `now()`.

Constraints:

- `weight_kg > 0`.
- `height_cm > 0`.

Indexes:

- `idx_body_metrics_user_created_at_desc` on (`user_id`, `created_at` DESC).

### 4.4 `exercises`

Purpose: catalog of supported exercise types.

Fields:

- `id` INT PK.
- `code` VARCHAR(40) UNIQUE (example: `push_up`, `pull_up`, `squat`, `plank`).
- `display_name` VARCHAR(80).
- `exercise_type` `ExerciseType`.
- `is_active` BOOLEAN DEFAULT `true`.
- `description` TEXT NULL.
- `created_at` TIMESTAMPTZ DEFAULT `now()`.
- `updated_at` TIMESTAMPTZ.

Indexes:

- unique on `code`.

### 4.5 `recorded_sets`

Purpose: one user attempt (a captured set) for a selected exercise.

Fields:

- `id` INT PK.
- `user_id` INT FK -> `users(id)` ON DELETE CASCADE.
- `exercise_id` INT FK -> `exercises(id)`.
- `processing_status` `ProcessingStatus` DEFAULT `PENDING`.
- `notes` TEXT NULL.
- `performed_at` TIMESTAMPTZ DEFAULT `now()`.
- `processing_started_at` TIMESTAMPTZ NULL.
- `processing_finished_at` TIMESTAMPTZ NULL.
- `failure_reason` TEXT NULL.
- `analysis_stage` `AnalysisStage` NULL (current pipeline stage of the latest run).
- `analysis_stage_progress` REAL NULL (0-1 sub-progress within the stage).
- `bullmq_job_id` TEXT NULL (job id of the current run; workers ignore jobs whose id differs).
- `created_at` TIMESTAMPTZ DEFAULT `now()`.
- `updated_at` TIMESTAMPTZ.

Indexes:

- `idx_recorded_sets_user_performed_at_desc` on (`user_id`, `performed_at` DESC).
- `idx_recorded_sets_user_exercise_performed_at_desc` on (`user_id`, `exercise_id`, `performed_at` DESC).
- `idx_recorded_sets_processing_status` on (`processing_status`).

Notes:

- No video or frames are persisted. Capture metadata lives on `pose_captures`.
- The keypoints live in `pose_captures`, not here, so recorded set lists stay light.

### 4.6 `analysis_results`

Purpose: structured AI output for a recorded set.

Fields:

- `id` INT PK.
- `recorded_set_id` INT UNIQUE FK -> `recorded_sets(id)` ON DELETE CASCADE.
- `form_score` SMALLINT CHECK (`form_score BETWEEN 0 AND 100`).
- `score_breakdown` JSONB NOT NULL DEFAULT `'{}'::jsonb`
  (example keys: `posture`, `range_of_motion`, `stability`, `symmetry`).
- `summary_feedback` TEXT NULL.
- `raw_feedback` JSONB NOT NULL DEFAULT `'{}'::jsonb` (metrics, rubric and
  `templateVersion` versions, rep count, per-rep metrics and tags; the per-rep
  tags feed the next set's comparison with this one).
- `metrics` JSONB NOT NULL DEFAULT `'{}'::jsonb` (per-rep metrics).
- `metrics_version` VARCHAR(40) NULL.
- `prompt_version` VARCHAR(40) NULL.
- `rubric_version` VARCHAR(40) NULL.
- `analyzed_at` TIMESTAMPTZ DEFAULT `now()`.
- `created_at` TIMESTAMPTZ DEFAULT `now()`.

Indexes:

- unique on `recorded_set_id`.
- `idx_analysis_results_analyzed_at` on (`analyzed_at` DESC).

### 4.6a `pose_captures`

Purpose: the keypoints a phone sent for one recorded set. Separate from
`recorded_sets` so recorded set lists never load them.

Fields:

- `id` INT PK.
- `recorded_set_id` INT UNIQUE FK -> `recorded_sets(id)` ON DELETE CASCADE.
- `keypoints` BYTEA NULL (gzipped series; NULL after deletion).
- `keypoints_format` VARCHAR(40) (payload format version).
- `pose_model_name` VARCHAR(80), `pose_model_version` VARCHAR(40).
- `fps` NUMERIC(6,2), `frame_count` INT, `duration_sec` NUMERIC(6,2).
- `camera_view` VARCHAR(20) NULL (example: `side`, `front`).
- `device_model` VARCHAR(80) NULL, `app_version` VARCHAR(40) NULL.
- `created_at` TIMESTAMPTZ DEFAULT `now()`.

Notes:

- Every capture currently keeps its `keypoints`; retention (opt-in consent or
  deletion after analysis) is decided before launch. Phase 5.1 had planned
  `context`, `context_version`, `training_consent` and `retain_until` columns,
  and `form_labels` and `training_consents` tables; it was removed on
  2026-12-14 (DATA-01, DATA-02, DATA-04, DATA-05 are v2).
- Payload size is roughly 25-60 KB per set.

### 4.7 `analysis_findings`

Purpose: queryable mistakes/corrections/positives from one analysis.

Fields:

- `id` INT PK.
- `analysis_result_id` INT FK -> `analysis_results(id)` ON DELETE CASCADE.
- `finding_type` `FindingType`.
- `severity` `FindingSeverity` DEFAULT `MEDIUM`.
- `code` VARCHAR(80) NULL (stable error tag from the exercise definition, example: `KNEE_VALGUS`).
- `rep_index` SMALLINT NULL (which rep the finding refers to).
- `title` VARCHAR(140).
- `description` TEXT.
- `correction` TEXT NULL.
- `body_part` VARCHAR(60) NULL.
- `start_sec` NUMERIC(6,2) NULL.
- `end_sec` NUMERIC(6,2) NULL.
- `sort_order` SMALLINT DEFAULT 0.
- `created_at` TIMESTAMPTZ DEFAULT `now()`.

Indexes:

- `idx_findings_result_type_order` on (`analysis_result_id`, `finding_type`, `sort_order`).
- `idx_findings_code` on (`code`).

### 4.8 `workout_generations`

Purpose: audit and rate-limit record for each AI workout generation attempt.

Fields:

- `id` INT PK.
- `user_id` INT FK -> `users(id)` ON DELETE CASCADE.
- `status` `GenerationStatus` (`PENDING`, `SUCCEEDED`, `FAILED`) DEFAULT `PENDING`.
- `goal_text` VARCHAR(500), `model` VARCHAR(80) NULL, `prompt_version` VARCHAR(40).
- `attempts` INT DEFAULT 0, `error_code` VARCHAR(40) NULL.
- `created_at`, `completed_at` TIMESTAMPTZ.

Indexes: `(user_id, created_at DESC)`.

Rules:

- The daily cap counts all rows (any status) in a rolling 24h window.
- `workout_plans.ai_model` (VARCHAR(80) NULL) and `workout_plans.generation_id` (INT NULL, UNIQUE, FK -> `workout_generations(id)` ON DELETE SET NULL) record provenance of saved AI plans.
- `body_metrics` is now written from About you, the profile and Generate with AI: append-only, skipped when height and weight are unchanged. When only one is sent, the other is copied from the latest row, so a column is null only while the user has never saved that value.

## 5. Smart To Add Now (Low Cost, High Future Value)

These are not strictly required to ship MVP but are cheap to add now.

### 5.1 `milestone_definitions`

Purpose: system milestone catalog (seeded/static data).

Fields:

- `id` INT PK.
- `code` VARCHAR(60) UNIQUE (example: `first_recordedSet`, `avg_score_80_push_up`).
- `name` VARCHAR(120).
- `description` TEXT.
- `is_active` BOOLEAN DEFAULT `true`.
- `created_at` TIMESTAMPTZ DEFAULT `now()`.

### 5.2 `user_milestones`

Purpose: unlocked milestones for timeline/badges.

Fields:

- `id` INT PK.
- `user_id` INT FK -> `users(id)` ON DELETE CASCADE.
- `milestone_definition_id` INT FK -> `milestone_definitions(id)`.
- `recorded_set_id` INT NULL FK -> `recorded_sets(id)` (optional trigger source).
- `unlocked_at` TIMESTAMPTZ DEFAULT `now()`.

Indexes:

- unique on (`user_id`, `milestone_definition_id`).
- `idx_user_milestones_user_unlocked_at_desc` on (`user_id`, `unlocked_at` DESC).

## 6. Query Patterns This Supports

- My recorded set history: `recorded_sets` filtered by `user_id`, ordered by `performed_at DESC`.
- My progress per exercise: join `recorded_sets` `analysis_results` by `exercise_id`.
- Last N scores trend: `analysis_results` through recorded set join, ordered by `analyzed_at`.
- Most common mistakes: aggregate `analysis_findings.code` per user and exercise.
- Goal and milestone dashboard: `user_goals` `user_milestones`.

## 7. Implementation Notes

- Keep UUIDs for public APIs; keep integer IDs for relational performance.
- Keep one `analysis_results` row per recorded set in MVP (`recorded_set_id` unique).
- Persist structured AI output (`raw_feedback`/`score_breakdown`) and findings, not media files.
- Seed `exercises` with MVP set: `push_up`, `pull_up`, `dip`, `squat`. Static holds (for example `plank`, `front_lever`) use `STATIC_HOLD` and are added with their research-based definitions.
