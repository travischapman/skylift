import { describe, expect, it } from "vitest";
import { sampleChoreo } from "../src/finaleTimeline";

describe("sky hoist choreography", () => {
  it("powers up on the ground, then hoists, then climbs", () => {
    const power = sampleChoreo(2.4);
    const dip = sampleChoreo(3.8);
    const hoist = sampleChoreo(5.1);
    const sky = sampleChoreo(9);

    expect(power.grip).not.toBeNull();
    expect(power.rumble).toBe(true);
    expect(power.altitude).toBe(0);
    expect(power.shake).toBeGreaterThan(1);
    expect(dip.grip!.l.y).toBeGreaterThan(power.grip!.l.y - 1);

    expect(hoist.fanfare).toBe(false);
    expect(sampleChoreo(4.2).fanfare).toBe(true);
    expect(hoist.grip!.l.y).toBeLessThan(power.grip!.l.y - 80);
    expect(hoist.burst).toBeGreaterThanOrEqual(0);

    expect(sky.altitude).toBeLessThan(-500);
    expect(sky.sky).toBeGreaterThan(0.7);
    expect(sky.showBadge).toBe(true);
    expect(sky.follow).toBeGreaterThan(0.8);
    expect(power.showBadge).toBe(false);
  });

  it("holds a celebratory bob after the climb", () => {
    const a = sampleChoreo(11);
    const b = sampleChoreo(12.2);
    expect(a.showBadge).toBe(true);
    expect(b.showBadge).toBe(true);
    expect(a.altitude).toBeLessThan(-700);
    expect(Math.abs(a.altitude - b.altitude)).toBeGreaterThan(2);
  });
});
