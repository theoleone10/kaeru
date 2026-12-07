@AGENTS.md

## Kaeru notes

- **Backups and cloud sync share one format** (`src/backup/format.ts`, currently v6). `readAllForBackup` / `replaceAllFromBackup` in `src/db/repo.ts` are the only read/restore paths for both the backup file and the Supabase `user_progress` row. Adding a table that holds user progress means:
  1. include it in the backup (bump `BACKUP_FORMAT_VERSION`; older files must still load and keep the phone's own data for sections they lack);
  2. add `sync_state` bump triggers for it in a new migration (`bumpTriggers([...])` in `src/db/migrations.ts`), or cloud sync won't notice changes;
  3. count it in `backupCounts` if it's progress the user would miss, so `reconcileAction` never silently replaces it.
- Anki tables are backed up row for row with ids (`src/anki/backup.ts`); media files are not.
- Tests must pass in any time zone: build dates with local time (`+new Date(y, m, d, h)`), not `Date.UTC`. `npm run test:zones` checks four zones.
- The Anki card WebView runs scripts from imported decks: don't widen its file access (`src/components/AnkiCardView.tsx`).
- iOS uses the UIScene life cycle via `plugins/scene-lifecycle/` (apps built with the iOS 27 SDK crash at launch without it). Keep it in `app.json` until Expo's template adopts scenes itself. Releases go through Xcode Cloud, which sets its own build numbers. See `docs/incidents/2026-11-15-xcode-cloud-release.md`.
- Sentence practice (beta, spec in `docs/specs/sentence-practice.md`) stores attempts in `sentence_attempts` (backup v6). In a lesson it is a quiz item type, not a step: the flow is `learn → quiz (cloze items, then sentence items) → done`, and the quiz is saved when the last cloze item is done. Sentence items never affect scheduling. It's on by default (switch in Settings to turn it off, no invitation), and `graderAvailable()` in `src/sentence/grader.ts` is true on iOS when the native module `modules/kaeru-grader` is linked (or in `__DEV__` elsewhere, using the precheck-only `devGrader`); the model is downloaded from GitHub releases (`latest.json` on release `grader-latest`, files on `grader-<version>`), see `src/sentence/model.ts`. `content/sentences/points.json` must have an entry for every grammar point whose `target_forms` match all of its examples (checked in `tests/sentence.test.ts`).
