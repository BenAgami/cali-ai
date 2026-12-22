# Form Analysis — Plain-Words Glossary

A cheat sheet for the Phase 5 form-analysis code. Look a word up here instead of
re-reading the code. Every entry says **what it means** and **where it lives**.

---

## The whole journey in one picture

```
PHONE                                        SERVER (BullMQ worker)
─────                                        ──────────────────────
camera ─► BlazePose finds 33 body points     1. Clean the points        (preprocess.ts)
          in every frame                     2. Pick the near side      (preprocess.ts)
       ─► setup check (then countdown)       3. Can we score this?      (trackability.ts)
       ─► record the set                     4. Count the reps          (segmentReps.ts)
       ─► set-end detection                  5. Measure each rep        (rubrics/*.ts)
       ─► upload the points (no video)  ──►  6. Score each rep + set   (scoring.ts)
                                             7. Pick what to say        (selectFindings.ts)
                                             8. Write the words         (composeFeedback.ts)
                                             9. Save + tell the phone (SSE)
```

**Main idea:** the math decides **everything** (score, band, what is wrong),
and reviewed template text turns those decisions into friendly sentences. No
LLM is involved in form analysis.

The entry point that runs steps 1–7 is `computeFormMetrics()` in
`apps/api/src/metrics/computeFormMetrics.ts`. If you read only one file, read
that one. It is about 100 lines and calls everything else in order.

---

## 1. On the phone (capture)

| Term                        | Plain meaning                                                                                                                                                                                                                                          | Where                                |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------ |
| **Pose model / BlazePose**  | A small AI model from Google (MediaPipe) that runs **on the phone**. For each camera frame it finds 33 body points: nose, shoulders, elbows, hips, knees and so on.                                                                                    | `apps/native/src/pose/`              |
| **Keypoint / landmark**     | One body point in one frame, stored as `[x, y, visibility]`. Same thing, two names.                                                                                                                                                                    | `packages/common/.../poseCapture.ts` |
| **x, y (normalised)**       | Where the point is on the screen, as a fraction from 0 to 1. `x = 0` is the left edge and `x = 1` the right edge. `y = 0` is the **top** and `y = 1` the **bottom**, so y grows **downward**.                                                          | —                                    |
| **Visibility / confidence** | A 0–1 number: how sure the model is that the point is really there. **0.5 or more** counts as "seen" (`VISIBILITY_MIN`).                                                                                                                               | `constants/form.ts`                  |
| **Joint index**             | Each of the 33 points has a number, e.g. 11 = left shoulder, 13 = left elbow, 15 = left wrist. The `BLAZEPOSE` object maps names to numbers.                                                                                                           | `constants/form.ts`                  |
| **Key joints**              | The few points an exercise really needs. For a push-up: shoulder, elbow, wrist, hip, ankle (`FORM_KEY_JOINTS`).                                                                                                                                        | `constants/form.ts`                  |
| **Frame**                   | One camera picture. We keep about 10–15 frames per second.                                                                                                                                                                                             | —                                    |
| **fps**                     | Frames per second.                                                                                                                                                                                                                                     | —                                    |
| **Camera view**             | `side` (push-up, dip, squat: film from the side) or `front` (pull-up: film from the front).                                                                                                                                                            | `FORM_CAPTURE_SETUP`                 |
| **Orientation**             | Phone held `landscape` (sideways) or `portrait` (upright). Push-up and dip use landscape; squat and pull-up use portrait.                                                                                                                              | `FORM_CAPTURE_SETUP`                 |
| **Aspect ratio**            | Width ÷ height of the picture. Needed because x and y are both 0–1 but the screen is not square (see _isotropic_ below).                                                                                                                               | —                                    |
| **Setup check**             | A live check before recording that unlocks the **Start** button. It looks at about the last 1 second of frames and returns a problem: `NOT_DETECTED`, `TOO_DARK`, `CLIPPED_LEFT/RIGHT/TOP/BOTTOM` (body cut off at an edge), `TOO_FAR`, `WRONG_ANGLE`. | `evaluateSetup()` in `formSetup.ts`  |
| **Luma**                    | How bright the picture is. Too low gives `TOO_DARK`.                                                                                                                                                                                                   | `formSetup.ts`                       |
| **Set-end detection**       | Stops recording on its own when the body is **lost for 5 s** or **still for 6 s**. It warns 3 s before stopping.                                                                                                                                       | `formSetEnd.ts`                      |
| **Capture / payload**       | Everything the phone uploads: model name, fps, and the list of frames with their keypoints. **No video ever leaves the phone.**                                                                                                                        | `poseCapturePayloadSchema`           |
| **Quantize**                | Round numbers (3 decimals for x/y) so the upload is smaller.                                                                                                                                                                                           | `quantizeCapture()`                  |
| **Frame processor**         | Code that runs on every camera frame, on a background thread (a VisionCamera feature). It is where BlazePose gets called.                                                                                                                              | `usePoseSource.ts`                   |

---

## 2. Cleaning the points (server, `preprocess.ts`)

The model's points are noisy: they jitter, and sometimes they vanish for a frame.
This step tidies them up before any measuring.

| Term                             | Plain meaning                                                                                                                                                                                                    |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Pose series** (`PoseSeries`)   | The cleaned version of the upload: every frame's 33 points plus timestamps. This is what everything later reads.                                                                                                 |
| **Isotropic**                    | "Same scale in every direction." We multiply x by the aspect ratio so that 0.1 sideways and 0.1 up-down are the same real distance. Without this, angles would come out wrong.                                   |
| **Masking**                      | Throw away (set to `null`) any point with visibility below 0.5, so we don't measure guesses.                                                                                                                     |
| **Gap filling**                  | If a point is missing for **3 frames or fewer**, fill the hole with a straight line between the frame before and the frame after. Longer holes stay empty.                                                       |
| **Interpolation**                | The general word for "fill in a value between two known values". Gap filling is linear interpolation.                                                                                                            |
| **Smoothing**                    | Removes jitter in two passes. First a **median** over 3 frames, which kills one-frame spikes. Then a **mean** (average) over 5 frames, which evens out small shakes.                                             |
| **`points` vs `rawPoints`**      | `points` = cleaned (masked, filled, smoothed). `rawPoints` = untouched, used for the camera-angle and framing checks.                                                                                            |
| **`isRawValid`**                 | For each frame and joint: was it seen (visibility of 0.5 or more) **before** we filled gaps?                                                                                                                     |
| **Near side** (`chooseNearSide`) | In a side view, one side of the body faces the camera. We pick the side whose key joints are more visible and measure only that side. A pull-up is filmed from the front, so it uses both sides (`side = null`). |

---

## 3. "Can we score this?" (`trackability.ts`)

Before scoring, check whether the recording is good enough. If not, the result is
**UNTRACKABLE** with a list of reasons, and the user gets advice instead of a score.

| Reason              | Plain meaning (threshold)                                                               |
| ------------------- | --------------------------------------------------------------------------------------- |
| `TOO_FEW_FRAMES`    | Recording too short (under 15 frames or under 3 s).                                     |
| `LOW_CONFIDENCE`    | The model wasn't sure where the key joints were (average visibility under 0.5).         |
| `KEY_JOINTS_HIDDEN` | Key joints were missing in too many frames (fewer than 70% of frames show all of them). |
| `OUT_OF_FRAME`      | Over 10% of key-joint positions were off the edge of the picture.                       |
| `TOO_FAR`           | The person looks too small. Their torso (shoulder to hip) is under 12% of the frame.    |
| `WRONG_VIEW`        | Filmed from the wrong angle (see _shoulder ratio_).                                     |
| `NO_REPS_DETECTED`  | Fewer than **2** reps were found (`MIN_REPS_FOR_BAND`).                                 |

- **Torso length:** the distance from shoulder to hip. It's used as a **body-size ruler**, so measurements work whether the person is near the camera or far away.
- **Shoulder ratio:** shoulder width ÷ torso length. From the **side**, the shoulders overlap, so the ratio is small. From the **front**, they're wide apart, so the ratio is big. That tells us which way the camera is facing. Too big for a side exercise, or too small for a pull-up, gives `WRONG_VIEW`.

---

## 4. Counting reps: **segmentation** (`segmentReps.ts`)

"Segmentation" just means **cutting the recording into separate reps**.

| Term                        | Plain meaning                                                                                                                                                                                                                                                                                                                     |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Signal / primary signal** | **One number per frame** that goes up and down with each rep. Each exercise picks its own (`primarySignal` in its rubric): push-up and dip use the **elbow angle**, squat uses the **knee angle** (or hip height if the knee is hard to see), and pull-up uses **how far the mouth is above the bar**, measured in torso lengths. |
| **Rest level**              | Where the body sits **between** reps. `high` for push-up, dip and squat (arms or legs straight means a big angle). `low` for pull-up (hanging means the mouth is far below the bar). A low-rest signal is flipped upside down so the code only has to handle one case.                                                            |
| **Percentile (p5, p95)**    | Sort all the values. p5 is the value 5% of the way up the list, p95 the value 95% of the way up. It's like min and max, but it ignores the few weirdest values.                                                                                                                                                                   |
| **Amplitude**               | `p95 − p5`: how big the movement is overall. If it's below the exercise's `minAmplitude` (e.g. 40° for push-ups), nobody really moved, so there are no reps.                                                                                                                                                                      |
| **Thresholds (70% / 30%)**  | Two lines drawn across the signal. The upper line is 70% of the way up the amplitude, the lower line 30%.                                                                                                                                                                                                                         |
| **Hysteresis**              | Using **two** lines instead of one so small wobbles don't count as reps. A rep counts only if the signal goes **rest (above 70%) → down past 30% → back above 70%**. A wobble around a single line would be counted many times; two lines stop that.                                                                              |
| **Rep cycle** (`RepCycle`)  | One counted rep: its start frame, its **extreme** frame and its end frame, plus times.                                                                                                                                                                                                                                            |
| **Extreme index**           | The frame where the rep is **deepest**: bottom of the push-up, top of the pull-up.                                                                                                                                                                                                                                                |
| **Dropped rep**             | Looked like a rep but was thrown out: shorter than 0.8 s, longer than 15 s, or less than 60% of its frames had a usable signal (`validFrameRatio`).                                                                                                                                                                               |
| **Lockout frames**          | The rep's frames **plus 0.5 s either side**. Segmentation cuts a rep as soon as the signal crosses back over the 70% line, so the true "arms fully straight" moment sits just outside the rep. The padding catches it.                                                                                                            |

---

## 5. Measuring each rep: **features** (`rubrics/*.ts`)

| Term                                          | Plain meaning                                                                                                                                                                                                                                                                            |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Rubric** (`ExerciseRubric`)                 | The **rulebook for one exercise**: which signal to count reps with, what to measure, how to score, what mistakes to look for, and the feedback text for each mistake. One file per exercise: `pushUp.ts`, `dip.ts`, `squat.ts`, `pullUp.ts`. Shared helpers live in `rubrics/shared.ts`. |
| **Feature**                                   | **One measured number about one rep**, e.g. `minElbowDeg` = the smallest elbow angle in the rep (how low you went). A rep's features are a simple name → number object.                                                                                                                  |
| **Set context**                               | Numbers measured **once for the whole set**, which features then compare against. Examples: the bar's height (pull-up), thigh length and the heel's starting angle (squat).                                                                                                              |
| **Baseline**                                  | A "normal" starting value measured at the beginning, so later frames can be compared to it. Example: the heel angle in the first moments of a squat set, used to detect heel rise.                                                                                                       |
| **Joint angle** (`angleAt`)                   | The angle at a middle joint between two body segments. Elbow angle = angle at the elbow between upper arm and forearm. **180° = straight, 90° = right angle.**                                                                                                                           |
| **Angle from vertical** (`angleFromVertical`) | How far a body segment leans from straight up. 0° = upright. Used for trunk lean and shin lean.                                                                                                                                                                                          |
| **Hip offset ratio** (`hipOffsetRatio`)       | Draw a straight line from shoulder to ankle. How far is the hip from that line, measured in body lengths? **Positive = hips sag** (below the line). **Negative = hips pike** (above it). Near 0 = straight plank.                                                                        |
| **NaN**                                       | "Not a Number": the code's way of saying "couldn't measure this", usually because a joint was missing. Most helpers skip NaN values instead of crashing.                                                                                                                                 |

---

## 6. Scoring (`scoring.ts`, `geometry.ts`)

| Term                                                | Plain meaning                                                                                                                                                                                                                                             |
| --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Dimension**                                       | One **category** of good form. There are three: **ROM** (range of motion: did you go all the way down and up?), **CORE** (core stability: did your body stay straight and controlled?) and **SYMMETRY** (left and right equal; only scored for pull-ups). |
| **`isAssessed`**                                    | Whether the exercise scores that dimension at all. Only the pull-up scores SYMMETRY, because it's the only one filmed from the front.                                                                                                                     |
| **Weights**                                         | How much each dimension counts toward the overall score. Push-up: ROM 50%, CORE 50%. Pull-up: ROM 50%, SYMMETRY 40%, CORE 10%.                                                                                                                            |
| **Linear score** (`linearScore(value, good, poor)`) | Turns a measurement into **0–100**. At the "good" value or better you get 100; at the "poor" value or worse you get 0; in between it scales evenly. Example: elbow 90° (good) → 100, 130° (poor) → 0, 110° → 50.                                          |
| **Combine** (`combine`)                             | A weighted average of several part-scores that **skips the missing ones** and spreads their weight over the rest.                                                                                                                                         |
| **Rep score** (`scoreRep`)                          | Each rep gets a 0–100 score per dimension.                                                                                                                                                                                                                |
| **Dimension score (set)**                           | `85% × average rep score + 15% × worst rep score`. Mostly the average, but one bad rep still pulls it down a bit.                                                                                                                                         |
| **Overall score** (`formScore`)                     | Weighted average of the dimension scores. It's **saved in the DB but never sent to the phone.**                                                                                                                                                           |
| **Band**                                            | The overall score turned into a word, which is what the user sees: **Excellent** (90+), **Good** (75+), **Fair** (60+), **Needs work** (40+), **Poor** (under 40). See `bandFromScore()`.                                                                 |
| **Mean**                                            | Average.                                                                                                                                                                                                                                                  |
| **Median**                                          | The middle value once sorted. Unlike the mean, it isn't pulled around by one crazy value.                                                                                                                                                                 |
| **Standard deviation**                              | How **spread out** values are. Small = consistent, big = all over the place.                                                                                                                                                                              |
| **Coefficient of variation (CV)**                   | Standard deviation ÷ mean: spread as a **percentage** of the average. Used for tempo: rep times varying by less than 25% count as a "steady pace".                                                                                                        |

---

## 7. Deciding what to say (`selectFindings.ts`)

| Term                            | Plain meaning                                                                                                                                                                                                                                 |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Tag**                         | A name for **one specific mistake**, e.g. `PU_HIP_SAG`, `SQ_SHALLOW_DEPTH`. The prefix is the exercise: `PU` = push-up, `DIP`, `SQ` = squat, `PL` = pull-up.                                                                                  |
| **Rep tag rule** (`repTags`)    | Checks **one rep's features** and says whether that mistake happened, and how badly.                                                                                                                                                          |
| **Set tag rule** (`setTags`)    | Checks **the whole set**. The only one today is `FATIGUE_DROP`: with 4 or more reps, compare the first 2 with the last 2; if form got clearly worse, flag it.                                                                                 |
| **Severity**                    | How bad: `LOW`, `MEDIUM` or `HIGH`. `severityAbove`/`severityBelow` turn a number into a severity with two cut-offs.                                                                                                                          |
| **Finding** (`DetectedFinding`) | A mistake that happened **often enough to mention**: in **at least 40% of reps** (and always at least 1 rep). It keeps the worst severity seen, which reps were affected, and what share of reps that is (`affectedFraction`).                |
| **Label / cue / detail**        | Fixed text written into the rubric. **Label** = the mistake's name ("Hips sagging"). **Cue** = the coaching tip ("Squeeze your glutes…"); an optional **beginner cue** says it in plainer words. **Detail** = 2–3 variants of why it matters. |
| **Correction**                  | A finding we actually show. **At most 2.** They're ranked by `severity × how many reps it affected`, and we prefer two **different** dimensions so the user doesn't get two ROM tips.                                                         |
| **Positive**                    | Something the user did well. Up to 2 from: good dimension band, `FULL_RANGE`, `CONSISTENT_DEPTH`, `STEADY_TEMPO`. Plus **always** "You finished N reps" (`COMPLETED_REPS`).                                                                   |
| **Linked pair**                 | Two mistakes a rubric knows often go together (e.g. rushed reps and shallow depth). When both are found, the feedback explains one with the other.                                                                                            |

---

## 8. Writing the words (`composeFeedback.ts`)

| Term                 | Plain meaning                                                                                                                                                                       |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Variant**          | Each sentence has 2–3 wordings. One is **picked per set** from the recorded set id, so the same set always reads the same but different sets don't repeat word for word.            |
| **Link**             | At most one per correction, in order: a rubric's **linked pair**, two corrections on **mostly the same reps**, or a mistake only in the **last third** of the set ("as you tired"). |
| **Previous set**     | The user's last scored set of the same exercise (same rubric version). The feedback says when a mistake hit **more or fewer reps** than last time, or **disappeared**.              |
| **Template safety**  | A unit test checks all rubric text: no numbers, no degrees, no medical or injury words, nothing about the user's body (`templateText.test.ts`).                                     |
| **Template version** | `FEEDBACK_TEMPLATE_VERSION`, saved with each result so we know which text wrote it.                                                                                                 |

---

## 9. The job and its status (`workers/analysisProcessor.ts`)

| Term                   | Plain meaning                                                                                                                                 |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| **Job / BullMQ**       | The upload returns immediately (HTTP 202). The real work runs later as a **job** in a Redis-backed queue, handled by a **worker**.            |
| **Stage**              | Progress shown to the user: `QUEUED` → `ANALYZING_REPS` (steps 1–7) → `WRITING_FEEDBACK` (step 8) → `COMPLETED`.                              |
| **SSE**                | Server-Sent Events: a connection that stays open so the server can **push** stage updates to the phone (`GET /api/recorded-sets/:id/status`). |
| **Outcome**            | `SCORED` (we have a band and feedback) or `UNTRACKABLE` (we couldn't score; the user gets advice instead).                                    |
| **UnrecoverableError** | A BullMQ error meaning "**don't retry**, this will never work" (e.g. a broken capture). Timeouts and outages are retried instead.             |
| **Run**                | One analysis attempt for a recorded set. If a newer run replaces it, the old run's result is thrown away.                                     |

---

## 10. Versions (why they exist)

| Term                  | Plain meaning                                                                                                                                         |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`METRICS_VERSION`** | Changes when the **measuring code** changes (cleaning, rep counting).                                                                                 |
| **`RUBRIC_VERSION`**  | Changes when a **rule's number** changes (e.g. "good" elbow angle 90° → 95°). Every rubric number comes from `.planning/phases/05-.../05-RUBRICS.md`. |
| **Why save them**     | Each result records the versions that produced it, so old scores can still be explained after the rules change.                                       |

---

## Quick "where do I look?" guide

- **"Why did this set get this band?"** → that exercise's rubric `scoreRep` + `scoring.ts`
- **"Why were reps miscounted?"** → that rubric's `primarySignal` + `segmentReps.ts`
- **"Why UNTRACKABLE?"** → `trackability.ts`
- **"Why this correction and not that one?"** → that rubric's `repTags` + `selectFindings.ts`
- **"Why does the feedback say this?"** → the rubric's `detail`/`linkedPairs` text + `composeFeedback.ts`
- **"Why won't Start unlock?"** → `evaluateSetup` in `packages/common/.../formSetup.ts`
- **"Why did recording stop by itself?"** → `formSetEnd.ts`
- **The exact rule numbers and the reasoning behind them** → `05-RUBRICS.md`
