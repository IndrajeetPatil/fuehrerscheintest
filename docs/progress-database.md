# Progress database

Your progress lives in this browser's IndexedDB: database `fuehrerscheintest`,
object store `progress`, one document under the key `progress`. Progress is
never sent anywhere. Each browser (and each device) keeps its own progress; export a
backup to keep it safe or move it.

## Document

![One progress record contains settings and sessions; each session contains answers, and each answer refers to its question ID.](images/progress-record.webp)

The root record also has `version` (currently 1) and an optional
`nextSessionId`, which never decreases. Settings contain `examDate`,
`showEnglish`, and `shuffleOptions`. Each session records its `id`, `mode`
(`exam` or `practice`),
`focus` (`smart`, `new`, `mistakes`, `heavy`, `all`, or `selected`),
`questionCount`, `startedAt`, `finishedAt` (null while open), and `durationMs`.
Each answer records its `id`, `sessionId`, `questionId` (`G001…` or `B001…`),
`position`, `chosen` option indexes (0–3, ascending; empty when unanswered),
`correct`, `retry` (a second practice try), `timeMs`, and `answeredAt`.

The document is validated with `legacyProgressSchema` (`src/lib/schemas.ts`,
clamping historical negative `durationMs` values to `0`) every time it is
read, and timestamps are ISO 8601 in UTC. Answer ids are one more
than the highest in use. Session ids come from `nextSessionId` and are never
reused: after a reset or import, a session still open in another tab fails
with "unknown session" instead of writing into a newer session with the same
id. Documents without `nextSessionId` count from their highest session id.

## How changes are applied

| Layer   | File                       | Role                                                                              |
| ------- | -------------------------- | --------------------------------------------------------------------------------- |
| Changes | `src/lib/progress.ts`      | Pure functions from one document to the next; validation and answer judging       |
| Views   | `src/lib/progressViews.ts` | Settings with defaults, session scores, per-question statistics                   |
| Storage | `src/lib/progressDb.ts`    | Reads the document, applies a change and writes it in one `readwrite` transaction, through [`idb`](https://github.com/jakearchibald/idb) |
| API     | `src/lib/api.ts`           | The calls the app makes: summary, settings, sessions, answers, backups            |

Because each change runs inside one transaction, two open tabs cannot overwrite
each other's answers, and a change that throws (an unknown question, a
finished session, a malformed value) never reaches the write.
The app asks the browser to keep the data persistent
(`navigator.storage.persist()`), so it is not evicted under storage pressure.

## How results are derived

| Figure              | Rule                                                                                                          |
| ------------------- | ------------------------------------------------------------------------------------------------------------- |
| Correct             | Judged in `progress.ts` against the bundled answer key (exactly the correct options ticked), never taken from the caller or a backup file |
| Session score       | First tries only (`retry = false`); unanswered exam questions count as wrong                                  |
| Error points        | Sum of the points of wrong or blank first tries; also the most that could be lost and the count of missed 5-point questions |
| Session accuracy    | Mock exam: share of points kept. Practice: correct / answered                                                 |
| Question statistics | All answers, including second tries: attempts, correct, last answered, and the last five results newest first |
| Mastery             | Derived in the app from the last five results — see [Quiz design](quiz-design.md#mastery)                     |

## Lifecycle

| Event              | Effect                                                               |
| ------------------ | -------------------------------------------------------------------- |
| Start              | Session with `finishedAt = null`                                     |
| Practice answer    | Answer stored immediately                                            |
| Mock exam submit   | All answers and `finishedAt` stored in one transaction               |
| End practice early | Session closed; answers so far count                                 |
| Discard            | Deleted if it has no answers, otherwise closed with its elapsed time |

Only finished sessions appear on the dashboard.

## Backups

The dashboard's **Ihre Daten · Your data** section exports, imports and resets
progress.

| Action         | Does                                                                                                                                     |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Export backup  | Downloads `fuehrerscheintest-YYYY-MM-DD.json`: `{ app, exportedAt, progress }`                                                          |
| Import backup  | Validates the file, checks every answer has its session, judges every answer again, closes its open sessions, then replaces all progress |
| Reset progress | Deletes every session and answer after a confirmation; settings stay                                                                     |

Answers name their question by `questionId`: `G001`, `G002`, … for the
Grundstoff and `B001`, `B002`, … for class B. The catalogue shows each question's ID, and searching it for an
exact ID finds that question alone, so a backup can be traced back to the
questions it records.

Import and reset are disabled while a session is in progress. Clearing the
browser's site data deletes the progress, so export a backup now and then.

## Schema changes

`progress.version` and the IndexedDB version (`DB_VERSION` in
`progressDb.ts`) are the places for future migrations: bump the version,
convert old documents in the `upgrade` callback or when decoding, and
keep reading backups of every earlier version. Never change the meaning of
an existing field in place.

## Tests

Unit tests run the pure changes and views (`progress.test.ts`,
`backup.test.ts`) without a browser. The end-to-end suite covers the
IndexedDB layer: every test starts with an empty database of its own, and one
test exports, resets and imports a backup.
