import { describe, expect, test } from "vite-plus/test";
import { z as zod } from "zod/mini";

import { EMPTY_PROGRESS, ValidationError } from "./progress.ts";
import { decode } from "./progressDb.ts";

describe(decode, () => {
  test("returns EMPTY_PROGRESS when nothing is stored", () => {
    expect(decode(undefined)).toBe(EMPTY_PROGRESS);
  });

  test("returns valid stored progress", () => {
    const stored = structuredClone(EMPTY_PROGRESS);

    expect(decode(stored)).toStrictEqual(EMPTY_PROGRESS);
  });

  test("turns corrupt stored records into ValidationError instead of ZodError", () => {
    const error = ((): unknown => {
      try {
        decode({ version: 2, settings: {}, sessions: [], answers: [] });
        return null;
      } catch (error_) {
        return error_;
      }
    })();

    expect(error).toBeInstanceOf(ValidationError);
    expect(error).not.toBeInstanceOf(zod.core.$ZodError);
  });

  test("clamps legacy negative session durations when decoding v1 records", () => {
    const stored = {
      ...EMPTY_PROGRESS,
      sessions: [
        {
          id: 1,
          mode: "practice",
          focus: "smart",
          questionCount: 1,
          startedAt: "2026-10-31T10:00:00.000Z",
          finishedAt: "2026-10-31T10:00:00.000Z",
          durationMs: -250,
        },
      ],
    };

    expect(decode(stored).sessions[0]?.durationMs).toBe(0);
  });
});
