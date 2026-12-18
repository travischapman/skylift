const KEY = "skylift.v1";

export type Progress = {
  streak: number;
  totalWorkouts: number;
  /** Local calendar day, YYYY-MM-DD. */
  lastCompletedDate: string | null;
  muted: boolean;
};

export const EMPTY_PROGRESS: Progress = {
  streak: 0,
  totalWorkouts: 0,
  lastCompletedDate: null,
  muted: false,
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

/**
 * Count a finished workout.
 * The first session of a calendar day bumps the streak (continuing it when
 * yesterday was completed). Later sessions the same day add a trophy only.
 */
export function recordWorkout(progress: Progress, today: string): Progress {
  const already = progress.lastCompletedDate === today;
  let streak = progress.streak;
  if (!already) {
    streak = progress.lastCompletedDate === previousDay(today) ? progress.streak + 1 : 1;
  }
  return {
    ...progress,
    streak,
    totalWorkouts: progress.totalWorkouts + 1,
    lastCompletedDate: today,
  };
}

function sanitize(value: unknown): Progress {
  if (!value || typeof value !== "object") return { ...EMPTY_PROGRESS };
  const raw = value as Partial<Progress>;
  const streak = Number(raw.streak);
  const total = Number(raw.totalWorkouts);
  const date = raw.lastCompletedDate;
  return {
    streak: Number.isFinite(streak) && streak > 0 ? Math.floor(streak) : 0,
    totalWorkouts: Number.isFinite(total) && total > 0 ? Math.floor(total) : 0,
    lastCompletedDate: typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null,
    muted: raw.muted === true,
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
