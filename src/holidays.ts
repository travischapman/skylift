export const HOLIDAY_IDS = [
  "new-year",
  "valentines",
  "st-patrick",
  "easter",
  "july-fourth",
  "halloween",
  "thanksgiving",
  "christmas",
] as const;

export type HolidayId = (typeof HOLIDAY_IDS)[number];
export type HolidayChoice = "auto" | HolidayId;
export type SkyMood = "day" | "dusk" | "night";

export type HolidayInfo = {
  id: HolidayId;
  name: string;
  sky: SkyMood;
};

export const HOLIDAYS: Record<HolidayId, HolidayInfo> = {
  "new-year": { id: "new-year", name: "New Year's", sky: "night" },
  valentines: { id: "valentines", name: "Valentine's Day", sky: "day" },
  "st-patrick": { id: "st-patrick", name: "St. Patrick's Day", sky: "day" },
  easter: { id: "easter", name: "Easter", sky: "day" },
  "july-fourth": { id: "july-fourth", name: "Fourth of July", sky: "dusk" },
  halloween: { id: "halloween", name: "Halloween", sky: "night" },
  thanksgiving: { id: "thanksgiving", name: "Thanksgiving", sky: "day" },
  christmas: { id: "christmas", name: "Christmas", sky: "day" },
};

const HOLIDAY_SET = new Set<string>(HOLIDAY_IDS);

export function isHolidayId(value: unknown): value is HolidayId {
  return typeof value === "string" && HOLIDAY_SET.has(value);
}

export function isHolidayChoice(value: unknown): value is HolidayChoice {
  return value === "auto" || isHolidayId(value);
}

/** Gregorian Easter Sunday. Month is 3 for March and 4 for April. */
export function easterSunday(year: number): { month: number; day: number } {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return { month, day };
}

/** Day of November for the fourth Thursday. */
export function thanksgivingDay(year: number): number {
  const weekday = new Date(Date.UTC(year, 10, 1)).getUTCDay();
  const firstThursday = 1 + ((4 - weekday + 7) % 7);
  return firstThursday + 21;
}

export function holidayMonthDay(id: HolidayId, year: number): { month: number; day: number } {
  if (id === "new-year") return { month: 1, day: 1 };
  if (id === "valentines") return { month: 2, day: 14 };
  if (id === "st-patrick") return { month: 3, day: 17 };
  if (id === "easter") return easterSunday(year);
  if (id === "july-fourth") return { month: 7, day: 4 };
  if (id === "halloween") return { month: 10, day: 31 };
  if (id === "thanksgiving") return { month: 11, day: thanksgivingDay(year) };
  return { month: 12, day: 25 };
}

function dayNumber(year: number, month: number, day: number): number {
  return Date.UTC(year, month - 1, day) / 86400000;
}

function localParts(date: Date): { year: number; month: number; day: number } {
  return { year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate() };
}

/**
 * Holiday whose calendar day is closest to the local date.
 * Previous, current, and next year are all checked, so late December
 * can land on New Year's. A tie goes to the holiday that is today or still ahead.
 */
export function nearestHoliday(date: Date): HolidayId {
  const today = localParts(date);
  const todayNum = dayNumber(today.year, today.month, today.day);
  let best: HolidayId = "new-year";
  let bestDist = Number.POSITIVE_INFINITY;
  let bestUpcoming = false;
  let bestDay = Number.NEGATIVE_INFINITY;

  for (const id of HOLIDAY_IDS) {
    for (const year of [today.year - 1, today.year, today.year + 1]) {
      const when = holidayMonthDay(id, year);
      const holidayNum = dayNumber(year, when.month, when.day);
      const dist = Math.abs(holidayNum - todayNum);
      const upcoming = holidayNum >= todayNum;
      const better =
        dist < bestDist ||
        (dist === bestDist && upcoming && !bestUpcoming) ||
        (dist === bestDist && upcoming === bestUpcoming && holidayNum > bestDay);
      if (!better) continue;
      best = id;
      bestDist = dist;
      bestUpcoming = upcoming;
      bestDay = holidayNum;
    }
  }
  return best;
}

export function resolveHoliday(choice: HolidayChoice, date: Date): HolidayId {
  return choice === "auto" ? nearestHoliday(date) : choice;
}
