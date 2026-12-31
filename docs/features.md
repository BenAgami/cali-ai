# CaliAI – Feature Specification

This document describes the functional capabilities of the system.

---

# 1. Core Feature – AI Form Analysis

The primary feature of CaliAI.

## 1.1 Live Capture

- User films a set with the camera inside the app. The phone extracts body
  keypoints while filming; the video is not saved or uploaded.
- Importing a video from the gallery is not supported in the MVP.
- Supported exercises (MVP):
  - Push-ups
  - Pull-ups
  - Dips
  - Squats
- Advanced skills and static holds (front lever, planche, plank and others)
  are added later as researched exercise definitions.

### Record offer and setup check

- On a push-up, pull-up, dip or squat, the workout screen offers "Record this
  set". Declining logs the set normally; the camera opens only on accept.
- Before the first recording the user accepts an AI notice (profile data goes
  to the LLM provider for workout generation; form feedback stays on our
  servers).
- A setup check with a framing guide shows whether the whole body is in frame,
  the light is enough and the camera angle suits the exercise (side-on for
  push-up, dip and squat; facing the camera for pull-up). There is no Start
  button: when placement is good, a large countdown (5 seconds, or 3 or 10 if
  chosen in Settings) appears in the
  middle of the screen and recording starts by itself. If the user leaves the
  frame the countdown cancels and starts again once placement is good.
  The guidance is also spoken (placement advice, the countdown, "Go" and
  "Recording stopped"), so it works with the back camera, where the screen
  faces away from the user. Turning the voice off in Settings silences all of
  it, including the count before an automatic stop. The recorder opens with the
  camera chosen in Settings, and the flip button changes only that recording.
- The set ends by itself, because the user is away from the phone: when the
  body has been out of frame for 5 s, or has stood still for 6 s after moving,
  recording stops and the idle tail is cut off. The Stop button remains as a
  fallback and recording always stops at 175 s. The last 3 s before an
  automatic stop are counted aloud ("3, 2, 1"); moving or stepping back
  into frame cancels it. The keypoints are submitted
  automatically. If the upload fails, "Retry upload" resends without
  re-recording.

## 1.2 AI Analysis

Keypoints are turned into per-rep metrics, and fixed rules score them. AI is only
used on the phone, to find the keypoints.
The system analyzes:

- Body posture
- Joint alignment
- Range of motion
- Stability
- Symmetry

## 1.3 Feedback Report

After analysis, the user receives:

- Form band (5 levels) per set, on a result screen with three dimension rows
  (symmetry reads "Not assessed from this angle" when filmed side-on). A 0–100 score is stored with each result for trend charts and training, but is not shown per set
- At most 2 suggested corrections, after a positive observation
- Camera advice instead of feedback when the body cannot be tracked reliably,
  with a "Record again" action
- Feedback that cites specific reps and puts positives first
- While a set is analysing, the workout shows an "Analysing" row and the rest
  timer keeps running; when the result is ready an in-app banner ("Feedback
  ready", with View feedback) appears on any screen, and the set shows a New
  badge. A failed analysis shows Retry.
- A "Recorded sets" section in the workout lists each recorded set with its
  band and status
- Visual indicators (future enhancement)
- Historical comparison

## 1.4 Training Data (opt-in, future)

Not in v1. Whether recorded sets keep their pose data after analysis is
decided before launch. If the answer is opt-in:

- Users are asked for permission to keep their anonymized pose data to
  improve the product.
- Without permission, only the result is kept.
- Users can withdraw consent at any time.

---

# 2. User Management

## 2.1 Authentication

- Welcome screen, shown first whenever nobody is signed in, including after logging out or deleting an account
- Register
- Login
- Sign-up and login with Google. It never links to an existing password account with the same email; the user is told to log in with their password
- Email verification with a 6-digit code. Until it is done, the user can only verify, change the address, delete the account or log out. An account still unverified 7 days after signup is deleted, unless a code is live. A new signup can take over an unverified account's address once that account has had no live code for a whole code lifetime
- Password reset with a 6-digit code sent by email. A signed-in user starts it from Settings, as "Change password", and returns there. The app never says whether an account exists for the address. Users who sign in with Google have no password, so they are sent no code and can't set one. A user who already has a code can enter it without asking for another. The new password must differ from the current one. New passwords, here and at signup, are limited to 72 bytes. A reset signs the user out on every other device at once, verifies their email and sends them a "password changed" email
- Account deletion, from Settings or the verify-email screen, confirmed with a 6-digit code sent by email. It is immediate and can't be undone. The app then emails an "account deleted" notice. An unverified user can change the address from there instead. The app offers to write to `support@cali-ai.com` when a code doesn't arrive or a request fails
- JWT-based recorded set

## 2.2 Profile

- Basic user information
- Experience level
- Goals
- Profile authenticated and authorized

## 2.3 Settings

- Appearance: same as the phone, dark or light
- During a workout: voice on or off, a countdown of 3, 5 or 10 seconds before filming, the camera the recorder starts with, and what happens when rest ends: sound, vibrate or nothing. They are saved on the phone, and start as voice on, 5 seconds, the front camera and sound. "Try it" plays the countdown without filming
- When rest ends: the sound beeps at 3, 2 and 1 and longer at 0, and lowers other apps' music while it plays. While the phone is locked or another app is open, a notification does the same, except for rests too short to schedule one. It needs permission for notifications and, on Android 12 and later, for exact alarms, without which it can come late. The setting says when one is missing, or when the alert is turned off in Android's settings. Locking the phone while the sound plays replaces the rest of it with a vibrating notification when rest ends. Skipping rest, leaving the workout or logging out cancels it
- Units: height in cm or in feet and inches, weight in kg or lb. They are chosen separately, saved on the phone, and start from the phone's region. They change how values are shown and typed, never what is stored
- Your data: what stays on the phone, what is saved in the account and what is sent to Anthropic. The user turns AI workouts on or off there. Turning them off asks for confirmation, withdraws the AI consent and keeps existing workouts. Turning them on shows the consent text first
- Change password, hidden for accounts that only sign in with Google
- Log out, after a confirmation
- Contact support by email, and the Privacy Policy once it has an address
- The app version, and the licences of the open-source software and assets in the app

---

# 3. Recorded Sets

## 3.1 Create Recorded Set

User can:

- Select exercise
- Film the set for analysis
- Add notes

## 3.2 Recorded Set History

User can:

- View past recorded sets
- Compare performance
- Track improvement trends

---

# 4. Progress Tracking

- Exercise-specific performance history
- Average form score over time (smoothed over several sets)
- Milestone tracking

---

# 5. Future Features (Planned)

- Real-time feedback mode (deferred; not in v1)
- AI-generated workout plans: implemented in Phase 4 (goal text + profile in, catalog-only plan out, with disclaimer and consent)
- Personalized training programs
- Skill progression tracking
- Leaderboard / Community
- Injury risk alerts
- Admin dashboards analyses
