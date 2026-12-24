import type { Equipment } from "./exercises";
import { isHolidayChoice, type HolidayChoice } from "./holidays";

const KEY = "skylift.v1";

export const GOAL_CHOICES = [2, 3, 4, 5] as const;
export type DailyGoal = (typeof GOAL_CHOICES)[number];
export const DEFAULT_GOAL: DailyGoal = 3;

const GOAL_SET = new Set<number>(GOAL_CHOICES);

export type DailyLog = {
  date: string;
  count: number;
  awarded: boolean;
};

export type Progress = {
  streak: number;
  totalWorkouts: number;
  /** Local calendar day the daily goal was last met, YYYY-MM-DD. */
  lastCompletedDate: string | null;
  muted: boolean;
  dailyGoal: DailyGoal;
  /** Workouts finished on one local day. A new date starts the count over. */
  daily: DailyLog | null;
  /** No Weights or Light Dumbbells. Both count the same toward the daily goal. */
  equipment: Equipment;
  /** The five moves currently shown for each mode. */
  routines: Record<Equipment, string[]>;
  /** The lineup last used for each mode, so the next one can be different. */
  played: Record<Equipment, string[] | null>;
  /** Auto follows the nearest holiday. A holiday id is a manual preview. */
  holiday: HolidayChoice;
};

export type Completion = {
  progress: Progress;
  count: number;
  goal: DailyGoal;
  /** Today's goal is met (this workout or an earlier one). */
  unlocked: boolean;
  /** This completion is the one that first met today's goal. */
  awardedNow: boolean;
  /** An extra workout after today's goal was already met. */
  bonus: boolean;
};

export const EMPTY_PROGRESS: Progress = {
  streak: 0,
  totalWorkouts: 0,
  lastCompletedDate: null,
  muted: false,
  dailyGoal: DEFAULT_GOAL,
  daily: null,
  equipment: "bodyweight",
  routines: { bodyweight: [], dumbbells: [] },
  played: { bodyweight: null, dumbbells: null },
  holiday: "auto",
};

export function todayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function previousDay(key: string): string {
  const [y, m, d] = key.split("-").map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  date.setDate(date.getDate() - 1);
  return todayKey(date);
}

export function isDailyGoal(value: number): value is DailyGoal {
  return GOAL_SET.has(value);
}

export function todayCount(progress: Progress, today: string): number {
  if (progress.daily?.date !== today) return 0;
  return progress.daily.count;
}

export function goalAwarded(progress: Progress, today: string): boolean {
  return progress.daily?.date === today && progress.daily.awarded;
}

export function goalMet(progress: Progress, today: string): boolean {
  return goalAwarded(progress, today) || todayCount(progress, today) >= progress.dailyGoal;
}

export function dailyGoalLabel(count: number, goal: number, awarded: boolean): string {
  if (count >= goal) return `${goal} of ${goal} — Sky-Hoist Unlocked!`;
  if (awarded) return `${count} of ${goal} — Sky-Hoist Unlocked!`;
  if (count <= 0) return `0 of ${goal} workouts today`;
  return `${count} of ${goal}`;
}

export function checkpointMessage(count: number, goal: number, bonus: boolean): { title: string; detail: string } {
  if (bonus || count > goal) {
    return {
      title: "Bonus workout done!",
      detail: "The sky lift is unlocked. Play it again or do another!",
    };
  }
  const left = Math.max(goal - count, 0);
  const more = left === 1 ? "1 more" : `${left} more`;
  return {
    title: `Workout ${count} of ${goal} done!`,
    detail: `${more} to lift the weight into the sky!`,
  };
}

function ensureToday(progress: Progress, today: string): Progress {
  if (progress.daily?.date === today) return progress;
  return { ...progress, daily: { date: today, count: 0, awarded: false } };
}

function awardDay(progress: Progress, today: string): { progress: Progress; awardedNow: boolean } {
  if (progress.daily?.date !== today || progress.daily.awarded) {
    return { progress, awardedNow: false };
  }
  const streak = progress.lastCompletedDate === previousDay(today) ? progress.streak + 1 : 1;
  return {
    awardedNow: true,
    progress: {
      ...progress,
      streak,
      totalWorkouts: progress.totalWorkouts + 1,
      lastCompletedDate: today,
      daily: { ...progress.daily, awarded: true },
    },
  };
}

/**
 * Count one finished workout toward today's goal.
 * The trophy and day streak update only the first time that goal is met.
 * A later workout the same day is a bonus and does not add another trophy.
 */
export function completeWorkout(progress: Progress, today: string): Completion {
  const started = ensureToday(progress, today);
  const alreadyAwarded = started.daily!.awarded;
  const count = started.daily!.count + 1;
  let next: Progress = {
    ...started,
    daily: { date: today, count, awarded: alreadyAwarded },
  };
  let awardedNow = false;
  if (!alreadyAwarded && count >= next.dailyGoal) {
    const result = awardDay(next, today);
    next = result.progress;
    awardedNow = result.awardedNow;
  }
  return {
    progress: next,
    count,
    goal: next.dailyGoal,
    unlocked: awardedNow || alreadyAwarded,
    awardedNow,
    bonus: alreadyAwarded,
  };
}

/** Remember a parent's daily goal. Lowering it can award a day already earned. */
export function setDailyGoal(progress: Progress, goal: number, today: string): Completion {
  const dailyGoal = isDailyGoal(goal) ? goal : progress.dailyGoal;
  let next: Progress = { ...progress, dailyGoal };
  let awardedNow = false;
  if (next.daily?.date === today && next.daily.count >= dailyGoal && !next.daily.awarded) {
    const result = awardDay(next, today);
    next = result.progress;
    awardedNow = result.awardedNow;
  }
  return {
    progress: next,
    count: todayCount(next, today),
    goal: dailyGoal,
    unlocked: goalMet(next, today),
    awardedNow,
    bonus: false,
  };
}

function sanitizeGoal(value: unknown): DailyGoal {
  const goal = Number(value);
  return isDailyGoal(goal) ? goal : DEFAULT_GOAL;
}

function sanitizeDaily(value: unknown): DailyLog | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Partial<DailyLog>;
  if (typeof raw.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(raw.date)) return null;
  const count = Number(raw.count);
  return {
    date: raw.date,
    count: Number.isFinite(count) && count > 0 ? Math.floor(count) : 0,
    awarded: raw.awarded === true,
  };
}

function sanitizeIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((id): id is string => typeof id === "string" && id.length > 0 && id.length < 48).slice(0, 8);
}

function sanitizeEquipment(value: unknown): Equipment {
  return value === "dumbbells" ? "dumbbells" : "bodyweight";
}

function sanitize(value: unknown): Progress {
  if (!value || typeof value !== "object") return { ...EMPTY_PROGRESS };
  const raw = value as Partial<Progress>;
  const streak = Number(raw.streak);
  const total = Number(raw.totalWorkouts);
  const date = raw.lastCompletedDate;
  const routines = raw.routines;
  const played = raw.played;
  const bodyweight = sanitizeIds(routines && typeof routines === "object" ? routines.bodyweight : []);
  const dumbbells = sanitizeIds(routines && typeof routines === "object" ? routines.dumbbells : []);
  const playedBody = sanitizeIds(played && typeof played === "object" ? played.bodyweight : null);
  const playedBells = sanitizeIds(played && typeof played === "object" ? played.dumbbells : null);
  return {
    streak: Number.isFinite(streak) && streak > 0 ? Math.floor(streak) : 0,
    totalWorkouts: Number.isFinite(total) && total > 0 ? Math.floor(total) : 0,
    lastCompletedDate: typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null,
    muted: raw.muted === true,
    dailyGoal: sanitizeGoal(raw.dailyGoal),
    daily: sanitizeDaily(raw.daily),
    equipment: sanitizeEquipment(raw.equipment),
    routines: { bodyweight, dumbbells },
    played: {
      bodyweight: playedBody.length ? playedBody : null,
      dumbbells: playedBells.length ? playedBells : null,
    },
    holiday: isHolidayChoice(raw.holiday) ? raw.holiday : "auto",
  };
}

export function loadProgress(): Progress {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...EMPTY_PROGRESS };
    return sanitize(JSON.parse(raw) as unknown);
  } catch {
    return { ...EMPTY_PROGRESS };
  }
}

export function saveProgress(progress: Progress): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(progress));
  } catch {
    /* Private mode and full storage still leave the session playable. */
  }
}
