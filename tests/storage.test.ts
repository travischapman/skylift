import { beforeEach, describe, expect, it } from "vitest";
import {
  checkpointMessage,
  completeWorkout,
  dailyGoalLabel,
  EMPTY_PROGRESS,
  goalAwarded,
  goalMet,
  loadProgress,
  previousDay,
  type Progress,
  saveProgress,
  setDailyGoal,
  todayCount,
  todayKey,
} from "../src/storage";

function meetGoal(goal: 2 | 3 | 4 | 5, day: string) {
  let progress = { ...EMPTY_PROGRESS, dailyGoal: goal };
  for (let i = 0; i < goal; i += 1) progress = completeWorkout(progress, day).progress;
  return progress;
}

describe("daily goal storage", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("formats local calendar days", () => {
    expect(todayKey(new Date(2026, 5, 7))).toBe("2026-06-07");
    expect(previousDay("2026-06-07")).toBe("2026-06-06");
    expect(previousDay("2026-01-01")).toBe("2025-12-31");
  });

  it("counts workouts toward today's goal and unlocks the sky hoist only on the last one", () => {
    let progress = { ...EMPTY_PROGRESS, dailyGoal: 3 as const };
    const first = completeWorkout(progress, "2026-06-01");
    expect(first.count).toBe(1);
    expect(first.unlocked).toBe(false);
    expect(first.awardedNow).toBe(false);
    expect(first.bonus).toBe(false);
    expect(first.progress.streak).toBe(0);
    expect(first.progress.totalWorkouts).toBe(0);
    expect(dailyGoalLabel(first.count, first.goal, false)).toBe("1 of 3");

    const second = completeWorkout(first.progress, "2026-06-01");
    expect(second.count).toBe(2);
    expect(second.unlocked).toBe(false);
    expect(second.progress.streak).toBe(0);
    expect(dailyGoalLabel(2, 3, false)).toBe("2 of 3");

    const third = completeWorkout(second.progress, "2026-06-01");
    expect(third.count).toBe(3);
    expect(third.unlocked).toBe(true);
    expect(third.awardedNow).toBe(true);
    expect(third.bonus).toBe(false);
    expect(third.progress.streak).toBe(1);
    expect(third.progress.totalWorkouts).toBe(1);
    expect(third.progress.lastCompletedDate).toBe("2026-06-01");
    expect(goalMet(third.progress, "2026-06-01")).toBe(true);
    expect(dailyGoalLabel(3, 3, true)).toBe("3 of 3 — Sky-Hoist Unlocked!");

    const bonus = completeWorkout(third.progress, "2026-06-01");
    expect(bonus.count).toBe(4);
    expect(bonus.bonus).toBe(true);
    expect(bonus.unlocked).toBe(true);
    expect(bonus.awardedNow).toBe(false);
    expect(bonus.progress.streak).toBe(1);
    expect(bonus.progress.totalWorkouts).toBe(1);
  });

  it("writes the mid-day checkpoint copy and keeps the finale for the goal", () => {
    expect(checkpointMessage(1, 3, false)).toEqual({
      title: "Workout 1 of 3 done!",
      detail: "2 more to lift the weight into the sky!",
    });
    expect(checkpointMessage(2, 3, false).detail).toBe("1 more to lift the weight into the sky!");
    expect(checkpointMessage(4, 3, true).title).toBe("Bonus workout done!");
    expect(dailyGoalLabel(0, 3, false)).toBe("0 of 3 workouts today");
  });

  it("resets the count at midnight and continues the streak only after another finished goal", () => {
    const monday = meetGoal(2, "2026-06-01");
    expect(monday.streak).toBe(1);
    expect(todayCount(monday, "2026-06-01")).toBe(2);
    expect(todayCount(monday, "2026-06-02")).toBe(0);
    expect(goalMet(monday, "2026-06-02")).toBe(false);
    expect(goalAwarded(monday, "2026-06-02")).toBe(false);

    const partial = completeWorkout(monday, "2026-06-02");
    expect(partial.count).toBe(1);
    expect(partial.unlocked).toBe(false);
    expect(partial.progress.streak).toBe(1);
    expect(partial.progress.daily).toEqual({ date: "2026-06-02", count: 1, awarded: false });

    const tuesday = completeWorkout(partial.progress, "2026-06-02");
    expect(tuesday.awardedNow).toBe(true);
    expect(tuesday.progress.streak).toBe(2);
    expect(tuesday.progress.totalWorkouts).toBe(2);
    expect(tuesday.progress.lastCompletedDate).toBe("2026-06-02");
  });

  it("resets the streak when a day is missed", () => {
    const monday = meetGoal(2, "2026-06-01");
    const wednesday = completeWorkout(completeWorkout({ ...monday, muted: true }, "2026-06-03").progress, "2026-06-03");
    expect(wednesday.progress.streak).toBe(1);
    expect(wednesday.progress.totalWorkouts).toBe(2);
    expect(wednesday.progress.muted).toBe(true);
    expect(wednesday.progress.lastCompletedDate).toBe("2026-06-03");
  });

  it("does not keep a streak going from a day that never reached the goal", () => {
    const partial = completeWorkout({ ...EMPTY_PROGRESS, dailyGoal: 3 }, "2026-06-01").progress;
    expect(partial.streak).toBe(0);
    const next = completeWorkout(completeWorkout(completeWorkout(partial, "2026-06-02").progress, "2026-06-02").progress, "2026-06-02");
    expect(next.progress.streak).toBe(1);
    expect(next.awardedNow).toBe(true);
  });

  it("awards the day when a parent lowers the goal onto workouts already done", () => {
    let progress: Progress = { ...EMPTY_PROGRESS, dailyGoal: 4 };
    progress = completeWorkout(progress, "2026-06-08").progress;
    progress = completeWorkout(progress, "2026-06-08").progress;
    expect(progress.streak).toBe(0);

    const lowered = setDailyGoal(progress, 2, "2026-06-08");
    expect(lowered.awardedNow).toBe(true);
    expect(lowered.progress.dailyGoal).toBe(2);
    expect(lowered.progress.streak).toBe(1);
    expect(lowered.progress.totalWorkouts).toBe(1);
    expect(goalMet(lowered.progress, "2026-06-08")).toBe(true);

    const raised = setDailyGoal(lowered.progress, 5, "2026-06-08");
    expect(raised.awardedNow).toBe(false);
    expect(raised.progress.streak).toBe(1);
    expect(raised.progress.totalWorkouts).toBe(1);
    expect(goalAwarded(raised.progress, "2026-06-08")).toBe(true);
    expect(raised.progress.daily?.count).toBe(2);
    expect(dailyGoalLabel(2, 5, true)).toBe("2 of 5 — Sky-Hoist Unlocked!");
    expect(goalMet(raised.progress, "2026-06-08")).toBe(true);
    expect(setDailyGoal(raised.progress, 9, "2026-06-08").progress.dailyGoal).toBe(5);
  });

  it("counts a light-dumbbell workout the same as a bodyweight one", () => {
    const bells = completeWorkout({ ...EMPTY_PROGRESS, equipment: "dumbbells" }, "2026-06-01");
    expect(bells.count).toBe(1);
    expect(bells.unlocked).toBe(false);
    expect(bells.progress.equipment).toBe("dumbbells");
    expect(bells.progress.streak).toBe(0);
    const body = completeWorkout({ ...EMPTY_PROGRESS, equipment: "bodyweight" }, "2026-06-01");
    expect(body.count).toBe(bells.count);
    expect(body.progress.totalWorkouts).toBe(bells.progress.totalWorkouts);
  });

  it("remembers the equipment choice and both lineups", () => {
    const progress = {
      ...EMPTY_PROGRESS,
      equipment: "dumbbells" as const,
      routines: {
        bodyweight: ["jumping-jacks", "frog-squats", "windmill-arms", "high-knees", "superhero-reach"],
        dumbbells: ["bicep-curls", "goblet-squats", "farmers-march", "front-raises", "tiptoe-raises"],
      },
      played: { bodyweight: null, dumbbells: ["bicep-curls"] },
      holiday: "auto" as const,
    };
    saveProgress(progress);
    expect(loadProgress()).toEqual(progress);
    localStorage.setItem("skylift.v1", JSON.stringify({ equipment: "nope" }));
    expect(loadProgress().equipment).toBe("bodyweight");
  });

  it("remembers a holiday preview and falls back to Auto", () => {
    saveProgress({ ...EMPTY_PROGRESS, holiday: "halloween" });
    expect(loadProgress().holiday).toBe("halloween");
    localStorage.setItem("skylift.v1", JSON.stringify({ holiday: "nope" }));
    expect(loadProgress().holiday).toBe("auto");
    localStorage.setItem("skylift.v1", JSON.stringify({ streak: 1 }));
    expect(loadProgress().holiday).toBe("auto");
  });

  it("persists the goal, today's count, trophies, and mute", () => {
    const progress = completeWorkout({ ...EMPTY_PROGRESS, muted: true, dailyGoal: 4 }, "2026-06-04").progress;
    saveProgress(progress);
    expect(loadProgress()).toEqual(progress);
  });

  it("falls back cleanly when storage is empty, corrupt, or from an older save", () => {
    expect(loadProgress()).toEqual(EMPTY_PROGRESS);
    localStorage.setItem("skylift.v1", "{not json");
    expect(loadProgress()).toEqual(EMPTY_PROGRESS);
    localStorage.setItem("skylift.v1", JSON.stringify({ streak: -4, totalWorkouts: "nope", muted: true }));
    expect(loadProgress()).toEqual({ ...EMPTY_PROGRESS, muted: true });
    localStorage.setItem("skylift.v1", JSON.stringify({
      streak: 4,
      totalWorkouts: 4,
      lastCompletedDate: "2026-06-01",
      muted: false,
    }));
    expect(loadProgress()).toEqual({
      streak: 4,
      totalWorkouts: 4,
      lastCompletedDate: "2026-06-01",
      muted: false,
      dailyGoal: 3,
      daily: null,
      equipment: "bodyweight",
      routines: { bodyweight: [], dumbbells: [] },
      played: { bodyweight: null, dumbbells: null },
      holiday: "auto",
    });
    localStorage.setItem("skylift.v1", JSON.stringify({
      dailyGoal: 9,
      daily: { date: "nope", count: 3, awarded: true },
    }));
    expect(loadProgress().dailyGoal).toBe(3);
    expect(loadProgress().daily).toBeNull();
  });
});
