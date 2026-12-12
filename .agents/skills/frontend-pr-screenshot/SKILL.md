---
name: frontend-pr-screenshot
description: >
  Capture screenshots of the Führerscheintest trainer and post them to the
  current GitHub pull request. Use for every PR that changes frontend source,
  including behaviour-only refactors (developer-tooling-only changes are
  exempt), and when a user asks to post a PR screenshot, show the UI in a PR
  comment, or verify visual changes in a PR.
---

# frontend-pr-screenshot

Posts live screenshots of the app to the active pull request using
`agent-browser` and `gh pr comment --attach` (`gh` ≥ 2.99.0).

## Requirements

- **Open PR**: ensure a pull request exists for the current branch before
  attaching screenshots.

- **Temporary files only**: save screenshots in a temporary directory and never
  commit them or host them on a branch, gist, release asset, or external image
  host.

- **Synthetic data only**: progress lives in the browser's IndexedDB, so always
  use a fresh `agent-browser` profile and never capture someone's real
  progress. For realistic charts, complete a few sessions in the UI or import a
  backup built with `toBackup` (`src/lib/backup.ts`) and back-dated helpers in
  `src/lib/progress.ts`.

## Workflow

1. **Serve the app**: build and serve locally (for example `make build` and
   `vp preview --port 5199`, or `make dev`), verify it responds, and stop the
   background server when finished.

2. **Capture affected states**: load `agent-browser skills get core` if
   needed, then capture desktop (such as `1280×900`) and mobile (such as
   `390×844`) viewports plus every affected interactive state (dashboard,
   practice question, practice feedback, mock exam with the overview grid,
   submit dialog, results, and `#katalog`). Note that `wait --text` matches
   rendered text, so CSS-uppercased labels (`Warum · Why`) read as
   `WARUM · WHY`; wait for a button label instead.

3. **Upload via `gh pr comment --attach`**: start the comment body with
   `## Snapshots`, pass `--attach '<path>#<alt text>'` for each file, and
   reference that exact local file path in the Markdown image link so `gh`
   rewrites it to an uploaded `user-attachments` URL. Use before/after pairs in
   a table when changing existing UI.

4. **Verify the posted comment**: fetch the live comment (for example via
   `gh pr view --comments` or `gh api`) and confirm every image URL points to
   an uploaded GitHub `user-attachments` asset rather than a local file path.

5. **Mark superseded snapshots outdated**: minimise any earlier `## Snapshots`
   comments on the PR with `gh api` (`minimizeComment` with
   `classifier: OUTDATED`), leaving human discussion untouched.
