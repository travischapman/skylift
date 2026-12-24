import { describe, expect, it } from "vitest";
import {
  easterSunday,
  holidayMonthDay,
  nearestHoliday,
  resolveHoliday,
  thanksgivingDay,
} from "../src/holidays";

function local(year: number, month: number, day: number): Date {
  return new Date(year, month - 1, day);
}

function dayNumber(year: number, month: number, day: number): number {
  return Date.UTC(year, month - 1, day) / 86400000;
}

describe("holiday calendar", () => {
  it("computes Gregorian Easter Sunday across years", () => {
    expect(easterSunday(2024)).toEqual({ month: 3, day: 31 });
    expect(easterSunday(2025)).toEqual({ month: 4, day: 20 });
    expect(easterSunday(2026)).toEqual({ month: 4, day: 5 });
    expect(easterSunday(2027)).toEqual({ month: 3, day: 28 });
    expect(holidayMonthDay("easter", 2026)).toEqual({ month: 4, day: 5 });
  });

  it("computes Thanksgiving as the fourth Thursday of November", () => {
    expect(thanksgivingDay(2024)).toBe(28);
    expect(thanksgivingDay(2025)).toBe(27);
    expect(thanksgivingDay(2026)).toBe(26);
    expect(thanksgivingDay(2027)).toBe(25);
    expect(holidayMonthDay("thanksgiving", 2026)).toEqual({ month: 11, day: 26 });
  });

  it("picks Christmas on Dec 24 and New Year's on Dec 29", () => {
    expect(nearestHoliday(local(2026, 12, 24))).toBe("christmas");
    expect(nearestHoliday(local(2026, 12, 25))).toBe("christmas");
    expect(nearestHoliday(local(2026, 12, 28))).toBe("christmas");
    expect(nearestHoliday(local(2026, 12, 29))).toBe("new-year");
    expect(nearestHoliday(local(2026, 12, 31))).toBe("new-year");
    expect(nearestHoliday(local(2027, 1, 1))).toBe("new-year");
  });

  it("switches from Thanksgiving to Christmas at the midpoint", () => {
    for (const year of [2024, 2025, 2026, 2027]) {
      const thanks = thanksgivingDay(year);
      const thanksNum = dayNumber(year, 11, thanks);
      const xmasNum = dayNumber(year, 12, 25);
      const span = xmasNum - thanksNum;
      const before = new Date(Date.UTC(year, 10, thanks + Math.floor((span - 1) / 2)));
      const after = new Date(Date.UTC(year, 10, thanks + Math.ceil((span + 1) / 2)));
      const beforeLocal = local(before.getUTCFullYear(), before.getUTCMonth() + 1, before.getUTCDate());
      const afterLocal = local(after.getUTCFullYear(), after.getUTCMonth() + 1, after.getUTCDate());
      expect(nearestHoliday(beforeLocal)).toBe("thanksgiving");
      expect(nearestHoliday(afterLocal)).toBe("christmas");

      if (span % 2 === 0) {
        const mid = new Date(Date.UTC(year, 10, thanks + span / 2));
        const midLocal = local(mid.getUTCFullYear(), mid.getUTCMonth() + 1, mid.getUTCDate());
        expect(nearestHoliday(midLocal)).toBe("christmas");
      }
    }
  });

  it("lets a manual holiday override Auto", () => {
    const christmasEve = local(2026, 12, 24);
    expect(resolveHoliday("auto", christmasEve)).toBe("christmas");
    expect(resolveHoliday("halloween", christmasEve)).toBe("halloween");
    expect(resolveHoliday("thanksgiving", christmasEve)).toBe("thanksgiving");
    expect(resolveHoliday("auto", local(2026, 10, 31))).toBe("halloween");
  });
});
