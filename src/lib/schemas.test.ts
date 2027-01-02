import { describe, expect, test } from "vite-plus/test";

import { questions } from "./catalogue.ts";
import { EMPTY_PROGRESS } from "./progress.ts";
import {
  activeSessionSchema,
  answerInputSchema,
  backupSchema,
  catalogueSchema,
  finishInputSchema,
  legacyBackupSchema,
  legacyProgressSchema,
  progressSchema,
  settingsPatchSchema,
  startSessionInputSchema,
} from "./schemas.ts";
import type { ActiveSession, Backup, Progress, Question } from "./schemas.ts";
import { required } from "./testing.ts";

const ISO = "2026-10-31T10:00:00.000Z";

function sampleQuestion(): Question {
  return structuredClone(
    required(questions.find((entry) => entry.law !== null)),
  );
}

function sampleProgress(): Progress {
  return {
    ...EMPTY_PROGRESS,
    sessions: [
      {
        id: 1,
        mode: "practice",
        focus: "smart",
        questionCount: 1,
        startedAt: ISO,
        finishedAt: ISO,
        durationMs: 1000,
      },
    ],
    answers: [
      {
        id: 1,
        sessionId: 1,
        questionId: "G001",
        position: 0,
        chosen: [0],
        correct: true,
        retry: false,
        timeMs: 500,
        answeredAt: ISO,
      },
    ],
  };
}

function sampleBackup(): Backup {
  return {
    app: "fuehrerscheintest",
    exportedAt: ISO,
    progress: sampleProgress(),
  };
}

function sampleActiveSession(): ActiveSession {
  return {
    id: 1,
    mode: "practice",
    focus: "smart",
    startedAt: 1000,
    deadline: null,
    items: [
      {
        qid: "G001",
        order: [0, 1, 2],
        chosen: [],
        flagged: false,
        checked: false,
        retry: false,
        timeMs: 0,
      },
    ],
    index: 0,
    shownAt: 1000,
  };
}

describe("strictObject extra-key rejection", () => {
  test("rejects unexpected keys on input schemas", () => {
    expect(
      settingsPatchSchema.safeParse({ showEnglish: true, extra: 1 }).success,
    ).toBe(false);
    expect(
      startSessionInputSchema.safeParse({
        mode: "exam",
        focus: null,
        questionCount: 30,
        extra: 1,
      }).success,
    ).toBe(false);
    expect(
      answerInputSchema.safeParse({
        questionId: "G001",
        position: 0,
        chosen: [0],
        timeMs: 10,
        extra: 1,
      }).success,
    ).toBe(false);
    expect(finishInputSchema.safeParse({ extra: 1 }).success).toBe(false);
  });

  test("rejects unexpected keys on progress, backup and active session", () => {
    expect(
      progressSchema.safeParse({ ...sampleProgress(), extra: 1 }).success,
    ).toBe(false);
    expect(
      backupSchema.safeParse({ ...sampleBackup(), extra: 1 }).success,
    ).toBe(false);
    expect(
      activeSessionSchema.safeParse({ ...sampleActiveSession(), extra: 1 })
        .success,
    ).toBe(false);
  });
});

describe("iso datetime validation", () => {
  test("rejects non-ISO datetime strings on timestamps", () => {
    const badSession = sampleProgress();
    required(badSession.sessions[0]).startedAt = "2026-10-31";

    expect(progressSchema.safeParse(badSession).success).toBe(false);

    const badFinished = sampleProgress();
    required(badFinished.sessions[0]).finishedAt = "not-a-datetime";

    expect(progressSchema.safeParse(badFinished).success).toBe(false);

    const badAnswer = sampleProgress();
    required(badAnswer.answers[0]).answeredAt = "31.10.2026";

    expect(progressSchema.safeParse(badAnswer).success).toBe(false);

    const badBackup = sampleBackup();
    badBackup.exportedAt = "2026-10-31";

    expect(backupSchema.safeParse(badBackup).success).toBe(false);
  });
});

describe("catalogue and question constraints", () => {
  test("rejects German/English option count mismatch", () => {
    const question = sampleQuestion();
    question.en.o = question.en.o.slice(0, 1);

    expect(
      catalogueSchema.safeParse({ topics: [], questions: [question] }).success,
    ).toBe(false);
  });

  test("rejects correct indices outside the question options", () => {
    const question = sampleQuestion();
    question.de.o = ["A", "B"];
    question.en.o = ["A", "B"];
    question.correct = [2];

    expect(
      catalogueSchema.safeParse({ topics: [], questions: [question] }).success,
    ).toBe(false);
  });

  test("rejects invalid law URLs", () => {
    const question = sampleQuestion();
    question.law = { ref: "§ 1 StVO", url: "not a url" };

    expect(
      catalogueSchema.safeParse({ topics: [], questions: [question] }).success,
    ).toBe(false);
  });
});

describe("range and active session bounds", () => {
  test("rejects non-positive ids and negative durations", () => {
    const badId = sampleProgress();
    required(badId.sessions[0]).id = 0;

    expect(progressSchema.safeParse(badId).success).toBe(false);

    const badDuration = sampleProgress();
    required(badDuration.sessions[0]).durationMs = -1;

    expect(progressSchema.safeParse(badDuration).success).toBe(false);

    const badAnswerTime = sampleProgress();
    required(badAnswerTime.answers[0]).timeMs = -1;

    expect(progressSchema.safeParse(badAnswerTime).success).toBe(false);
  });

  test("clamps legacy negative session durations while preserving strict checks", () => {
    const legacyProgress = sampleProgress();
    required(legacyProgress.sessions[0]).durationMs = -500;

    expect(progressSchema.safeParse(legacyProgress).success).toBe(false);
    expect(legacyProgressSchema.parse(legacyProgress)).toStrictEqual({
      ...legacyProgress,
      sessions: [{ ...required(legacyProgress.sessions[0]), durationMs: 0 }],
    });

    const legacyBackup = { ...sampleBackup(), progress: legacyProgress };

    expect(backupSchema.safeParse(legacyBackup).success).toBe(false);
    expect(legacyBackupSchema.parse(legacyBackup)).toStrictEqual({
      ...legacyBackup,
      progress: {
        ...legacyProgress,
        sessions: [{ ...required(legacyProgress.sessions[0]), durationMs: 0 }],
      },
    });
  });

  test("keeps strict integer and key checks on legacy progress schemas", () => {
    const legacyProgress = sampleProgress();
    required(legacyProgress.sessions[0]).durationMs = -1.5;

    expect(legacyProgressSchema.safeParse(legacyProgress).success).toBe(false);
    expect(
      legacyProgressSchema.safeParse({ ...sampleProgress(), extra: 1 }).success,
    ).toBe(false);
  });

  test("rejects empty items, invalid order bounds and out-of-range index", () => {
    const empty = sampleActiveSession();
    empty.items = [];

    expect(activeSessionSchema.safeParse(empty).success).toBe(false);

    const duplicateOrder = sampleActiveSession();
    required(duplicateOrder.items[0]).order = [0, 0];

    expect(activeSessionSchema.safeParse(duplicateOrder).success).toBe(false);

    const outOfRangeIndex = sampleActiveSession();
    outOfRangeIndex.index = 1;

    expect(activeSessionSchema.safeParse(outOfRangeIndex).success).toBe(false);
  });
});
