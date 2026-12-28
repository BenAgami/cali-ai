---
name: release
description: Tag a merged phase, or a large piece of work outside the phases, and publish its GitHub release (v0.N.0, or v0.N.1 for a fix). Use when a phase PR has merged into main, or the user asks to tag, release or cut a version.
argument-hint: "[phase, PR number or version]"
---

Tag the merge commit of a phase, or of a large piece of work outside the phases, and publish a GitHub release whose notes describe what actually shipped. The naming rules are in the Releases section of `CLAUDE.md`.

## Steps

1. **Find what to release.** Run in parallel:
   - `git fetch origin --tags`
   - `gh release list` (the latest version, and the tag to start notes from)
   - `gh pr list --state merged --base main --limit 10` (the phase PR and its merge commit)

   The commit must be on `origin/main`. If the phase PR hasn't merged yet, stop and say so.

2. **Pick the version and confirm it.** The next phase is the next minor (`v0.4.0` → `v0.5.0`); a fix after a phase is the next patch (`v0.5.0` → `v0.5.1`). The title is `vX.Y.Z — Phase N: <name>`, with the name as written in `.planning/ROADMAP.md`. Work outside the phases also takes the next minor, titled `vX.Y.Z — <name>`; agree the name with the user, and leave out "Phase N:" in the steps below.

   Check that the commit already carries the new version in both places: `"version"` in `apps/native/app.json` and `info.version` in `apps/api/src/openapi/spec.ts` (`git show <merge-sha>:<path>`). If either is behind, stop and tell the user: the bump belongs in the PR being released (the phase PR, or the fix PR for a patch), before it merges, so the tagged commit is right. Don't tag a commit with the old version.

   Show the user the version, title and commit, and wait for a yes.

3. **Write the notes** to a file in the scratchpad, from:
   - the phase PR's description and commits
   - the files changed at the merge (`git diff --stat <merge>^1 <merge>`)
   - the phase goal in `.planning/ROADMAP.md`

   Layout: a one-line summary that names the PR, then `## API`, `## Database` and `## Native app` (leave out a section with nothing in it). Add `## Also in this release` for other PRs merged since the previous tag, `## Deploy notes` when the PR has them, and `## Known gaps` for what the PR lists as unverified or deferred.

   Describe only what is in the code at the tagged commit. Check route paths, model names and screens against that commit before writing them down, and leave out anything the phase planned but didn't ship. Use plain words, no marketing.

   Show the notes to the user and wait for a yes.

4. **Tag and push:**

   ```bash
   git tag -a vX.Y.Z <merge-sha> -m "Phase N: <name>"
   git push origin vX.Y.Z
   ```

5. **Create the release.** The auto-generated PR list and changelog link go under the hand-written notes:

   ```bash
   gh release create vX.Y.Z --title "vX.Y.Z — Phase N: <name>" \
     --generate-notes --notes-start-tag <previous tag> --latest
   ```

   Then put the notes file, a `---` line, and the generated body together, and publish them with `gh release edit vX.Y.Z --notes-file <combined file>`.

6. **Verify:** `gh release view vX.Y.Z` shows the combined notes, and `gh release list` marks it Latest. Give the user the release URL.

## Safety rules

- Never move, delete or re-push an existing tag without asking. Releases point at tags.
- Never tag a commit that isn't on `origin/main`.
- Never tag `v1.0.0` or a `phase-N` name.
