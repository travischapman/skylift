import { beforeEach, describe, expect, it } from "vitest";
import {
  EMPTY_PROGRESS,
  loadProgress,
  previousDay,
  recordWorkout,
  saveProgress,
  todayKey,
} from "../src/storage";

describe("streak storage", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("formats local calendar days", () => {
    expect(todayKey(new Date(2026, 5, 7))).toBe("2026-06-07");
    expect(previousDay("2026-06-07")).toBe("2026-06-06");
    expect(previousDay("2026-01-01")).toBe("2025-12-31");
  });

  it("starts a streak, continues it, and will not double-count the same day", () => {
    let progress = { ...EMPTY_PROGRESS };
    progress = recordWorkout(progress, "2026-06-01");
    expect(progress.streak).toBe(1);
    expect(progress.totalWorkouts).toBe(1);

    progress = recordWorkout(progress, "2026-06-01");
    expect(progress.streak).toBe(1);
    expect(progress.totalWorkouts).toBe(2);

    progress = recordWorkout(progress, "2026-06-02");
    expect(progress.streak).toBe(2);
    expect(progress.totalWorkouts).toBe(3);
    expect(progress.lastCompletedDate).toBe("2026-06-02");
  });

  it("resets the streak after a missed day", () => {
    let progress = recordWorkout({ ...EMPTY_PROGRESS, muted: true }, "2026-06-01");
    progress = recordWorkout(progress, "2026-06-03");
    expect(progress.streak).toBe(1);
    expect(progress.totalWorkouts).toBe(2);
    expect(progress.muted).toBe(true);
  });

  it("persists streak, trophies, and mute through localStorage", () => {
    const progress = recordWorkout({ ...EMPTY_PROGRESS, muted: true }, "2026-06-04");
    saveProgress(progress);
    expect(loadProgress()).toEqual(progress);
  });

  it("falls back cleanly when storage is empty or corrupt", () => {
    expect(loadProgress()).toEqual(EMPTY_PROGRESS);
    localStorage.setItem("skylift.v1", "{not json");
    expect(loadProgress()).toEqual(EMPTY_PROGRESS);
    localStorage.setItem("skylift.v1", JSON.stringify({ streak: -4, totalWorkouts: "nope", muted: true }));
    expect(loadProgress()).toEqual({ ...EMPTY_PROGRESS, muted: true });
  });
});
