// Runtime schemas for every value that crosses a trust boundary: the bundled
// catalogue, progress-store inputs, IndexedDB records, backup files and
// localStorage. Types are inferred from them, so validation and typing cannot
// drift apart.
import { z as zod } from "zod/mini";

/** Options are keyed A to D. */
const OPTION_COUNT = 4;
const LAST_OPTION = OPTION_COUNT - 1;
const MIN_OPTIONS = 2;
/** Error points a question can cost. */
const MIN_POINTS = 2;
const MAX_POINTS = 5;
const text = zod.string();
const atLeastZero = zod.minimum(0);
const count = zod.int().check(atLeastZero);
const positiveInt = zod.int().check(zod.minimum(1));
const duration = zod.number().check(atLeastZero);
const clamp = zod.transform((value: number) => Math.max(0, value));
const legacyDuration = zod.nullable(zod.pipe(zod.int(), clamp));
const isoDateTimeSchema = zod.iso.datetime();
const optionIndex = zod.int().check(atLeastZero, zod.maximum(LAST_OPTION));

/**
 * Chosen options as catalogue indices, each at most once and in ascending
 * order; empty when nothing is chosen.
 */
const choiceSchema = zod.array(optionIndex).check(
  zod.maxLength(OPTION_COUNT),
  zod.refine(
    (indices) =>
      indices.every(
        (value, at) => at === 0 || value > (indices[at - 1] ?? value),
      ),
    "options must be listed once, in ascending order",
  ),
);
type Choice = zod.infer<typeof choiceSchema>;

const sectionSchema = zod.enum(["G", "B"]);
type Section = zod.infer<typeof sectionSchema>;

const localisedQuestionSchema = zod.strictObject({
  q: text,
  o: zod
    .array(text)
    .check(zod.minLength(MIN_OPTIONS), zod.maxLength(OPTION_COUNT)),
  why: text,
});
const lawSchema = zod.strictObject({ ref: text, url: zod.url() });

const questionSchema = zod
  .strictObject({
    id: text,
    section: sectionSchema,
    topic: text,
    points: zod.int().check(zod.minimum(MIN_POINTS), zod.maximum(MAX_POINTS)),
    de: localisedQuestionSchema,
    en: localisedQuestionSchema,
    correct: choiceSchema.check(zod.minLength(1)),
    sign: zod.nullable(
      zod.strictObject({ code: text, number: text, de: text, en: text }),
    ),
    law: zod.nullable(lawSchema),
    keepOrder: zod.boolean(),
  })
  .check(
    zod.refine(
      (entry) => entry.de.o.length === entry.en.o.length,
      "German and English option counts must match",
    ),
    zod.refine(
      (entry) => entry.correct.every((option) => option < entry.de.o.length),
      "correct options must refer to existing options",
    ),
  );
type Question = zod.infer<typeof questionSchema>;

const catalogueSchema = zod.strictObject({
  topics: zod.array(zod.strictObject({ code: text, de: text, en: text })),
  questions: zod.array(questionSchema),
});
type Catalogue = zod.infer<typeof catalogueSchema>;

const modeSchema = zod.enum(["exam", "practice"]);
type Mode = zod.infer<typeof modeSchema>;

const focusSchema = zod.enum([
  "smart",
  "new",
  "mistakes",
  "heavy",
  "all",
  "selected",
]);
type Focus = zod.infer<typeof focusSchema>;

const isoDateSchema = zod.iso.date();

const settingsSchema = zod.strictObject({
  examDate: zod.nullable(isoDateSchema),
  showEnglish: zod.boolean(),
  shuffleOptions: zod.boolean(),
});
type Settings = zod.infer<typeof settingsSchema>;

const settingsPatchSchema = zod.partial(settingsSchema);
type SettingsPatch = zod.infer<typeof settingsPatchSchema>;

const storedSessionSchema = zod.strictObject({
  id: positiveInt,
  mode: modeSchema,
  focus: zod.nullable(focusSchema),
  questionCount: positiveInt,
  startedAt: isoDateTimeSchema,
  finishedAt: zod.nullable(isoDateTimeSchema),
  durationMs: zod.nullable(count),
});
type StoredSession = zod.infer<typeof storedSessionSchema>;

/** A finished session with its score. */
const sessionSummarySchema = zod.extend(storedSessionSchema, {
  finishedAt: isoDateTimeSchema,
  /** First attempts only; retries inside a practice session do not count. */
  answered: count,
  correct: count,
  /** Points of the wrongly answered (or, in an exam, blank) questions. */
  errorPoints: count,
  /** Points of every question asked: the most that could be lost. */
  maxPoints: count,
  /** Wrongly answered 5-point questions; two of them fail an exam. */
  fivePointMisses: count,
});
type SessionSummary = zod.infer<typeof sessionSummarySchema>;

const questionStatSchema = zod.strictObject({
  attempts: count,
  correct: count,
  lastAt: isoDateTimeSchema,
  /** Most recent results first: `1` = correct, `0` = wrong (at most 5). */
  recent: zod.string().check(zod.regex(/^[01]*$/u)),
});
type QuestionStat = zod.infer<typeof questionStatSchema>;

const summarySchema = zod.strictObject({
  settings: settingsSchema,
  sessions: zod.array(sessionSummarySchema),
  stats: zod.record(zod.string(), questionStatSchema),
});
type Summary = zod.infer<typeof summarySchema>;

const answerInputSchema = zod.strictObject({
  questionId: zod.string(),
  position: count,
  /** Catalogue option indices; empty when an exam question was left blank. */
  chosen: choiceSchema,
  timeMs: zod.nullable(duration),
  retry: zod.optional(zod.boolean()),
});
type AnswerInput = zod.infer<typeof answerInputSchema>;

const startSessionInputSchema = zod.strictObject({
  mode: modeSchema,
  focus: zod.nullable(focusSchema),
  questionCount: positiveInt,
});
type StartSessionInput = zod.infer<typeof startSessionInputSchema>;

const finishInputSchema = zod.strictObject({
  answers: zod.optional(zod.array(answerInputSchema)),
  durationMs: zod.optional(duration),
});

/** One answer as stored, judged against the answer key when saved. */
const storedAnswerSchema = zod.strictObject({
  id: positiveInt,
  sessionId: positiveInt,
  questionId: zod.string(),
  position: count,
  chosen: choiceSchema,
  correct: zod.boolean(),
  retry: zod.boolean(),
  timeMs: zod.nullable(count),
  answeredAt: isoDateTimeSchema,
});
type StoredAnswer = zod.infer<typeof storedAnswerSchema>;

/** Everything the browser keeps about your progress, as one document. */
const progressSchema = zod.strictObject({
  version: zod.literal(1),
  settings: settingsPatchSchema,
  sessions: zod.array(storedSessionSchema),
  answers: zod.array(storedAnswerSchema),
  /** Never reused, so a session open in another tab cannot write into a newer one. */
  nextSessionId: zod.optional(positiveInt),
});
type Progress = zod.infer<typeof progressSchema>;

const legacySession = zod.extend(storedSessionSchema, {
  durationMs: legacyDuration,
});
const legacyProgressSchema = zod.extend(progressSchema, {
  sessions: zod.array(legacySession),
});

const backupSchema = zod.strictObject({
  app: zod.literal("fuehrerscheintest"),
  exportedAt: isoDateTimeSchema,
  progress: progressSchema,
});
type Backup = zod.infer<typeof backupSchema>;

const legacyBackupSchema = zod.extend(backupSchema, {
  progress: legacyProgressSchema,
});

const itemOrderSchema = zod.array(optionIndex).check(
  zod.minLength(MIN_OPTIONS),
  zod.maxLength(OPTION_COUNT),
  zod.refine(
    (order) => new Set(order).size === order.length,
    "options must be listed once",
  ),
);

const itemSchema = zod.strictObject({
  qid: zod.string(),
  /** Catalogue option indices in display order. */
  order: itemOrderSchema,
  /** Catalogue indices of the ticked options. */
  chosen: choiceSchema,
  flagged: zod.boolean(),
  /** Practice: the answer has been checked and feedback shown. */
  checked: zod.boolean(),
  /** Practice: a second chance at a question missed earlier. */
  retry: zod.boolean(),
  timeMs: duration,
});
type Item = zod.infer<typeof itemSchema>;

const activeSessionSchema = zod
  .strictObject({
    id: positiveInt,
    mode: modeSchema,
    focus: zod.nullable(focusSchema),
    startedAt: duration,
    /** Exam: wall-clock deadline (ms), so reloading does not reset the timer. */
    deadline: zod.nullable(duration),
    items: zod.array(itemSchema).check(zod.minLength(1)),
    index: count,
    /** When the current question was shown (ms); used to time answers. */
    shownAt: duration,
  })
  .check(
    zod.refine(
      (session) => session.index < session.items.length,
      "index out of bounds",
    ),
  );
type ActiveSession = zod.infer<typeof activeSessionSchema>;

const themeSchema = zod.enum(["light", "dark"]);
type Theme = zod.infer<typeof themeSchema>;

export {
  activeSessionSchema,
  answerInputSchema,
  backupSchema,
  catalogueSchema,
  finishInputSchema,
  isoDateSchema,
  legacyBackupSchema,
  legacyProgressSchema,
  progressSchema,
  settingsPatchSchema,
  startSessionInputSchema,
  themeSchema,
};
export type {
  ActiveSession,
  AnswerInput,
  Backup,
  Catalogue,
  Choice,
  Focus,
  Item,
  Mode,
  Progress,
  Question,
  QuestionStat,
  Section,
  SessionSummary,
  Settings,
  SettingsPatch,
  StartSessionInput,
  StoredAnswer,
  StoredSession,
  Summary,
  Theme,
};
