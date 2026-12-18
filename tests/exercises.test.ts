import { describe, expect, it } from "vitest";
import {
  BODYWEIGHT,
  DUMBBELLS,
  EXERCISES,
  advanceBook,
  exerciseById,
  normalizeBook,
  pickLineup,
  sameMoveSet,
  shuffleBook,
} from "../src/exercises";
import { METRICS, ikArm, polar, pose, poseToPoints, presentPose, solePoint } from "../src/pose";

const STARTER_IDS = [
  "jumping-jacks",
  "frog-squats",
  "windmill-arms",
  "high-knees",
  "superhero-reach",
];

function finitePose(phase: number, id: string): void {
  const exercise = exerciseById(id);
  expect(exercise).toBeDefined();
  const posed = presentPose(exercise!.poseAt(phase));
  const values = Object.values(posed);
  for (const value of values) expect(Number.isFinite(value)).toBe(true);
}

describe("exercise registry", () => {
  it("starts with the five starter moves in order", () => {
    expect(EXERCISES.map((exercise) => exercise.id).slice(0, 5)).toEqual(STARTER_IDS);
  });

  it("gives every move a unique id, a cue, a cycle, and an accent", () => {
    const ids = new Set<string>();
    for (const exercise of [...EXERCISES, ...DUMBBELLS]) {
      expect(exercise.name.trim().length).toBeGreaterThan(0);
      expect(exercise.cue.trim().length).toBeGreaterThan(0);
      expect(exercise.cycleMs).toBeGreaterThan(400);
      expect(exercise.cycleMs).toBeLessThan(5000);
      expect(exercise.accent.startsWith("#")).toBe(true);
      expect(ids.has(exercise.id)).toBe(false);
      ids.add(exercise.id);
    }
  });

  it("keeps the kid coaching cues for the starter moves", () => {
    expect(exerciseById("jumping-jacks")?.cue).toBe("Jump wide like a star!");
    expect(exerciseById("frog-squats")?.cue).toBe("Squat low like a frog!");
    expect(exerciseById("windmill-arms")?.cue).toBe("Draw big circles in the sky!");
    expect(exerciseById("high-knees")?.cue).toBe("Lift those knees up high!");
    expect(exerciseById("superhero-reach")?.cue).toBe("Reach tall, hero of the sky!");
  });

  it("keeps a deep bodyweight library and a slow dumbbell library", () => {
    expect(BODYWEIGHT.length).toBeGreaterThanOrEqual(10);
    expect(BODYWEIGHT.slice(0, 5).map((exercise) => exercise.id)).toEqual(STARTER_IDS);
    expect(BODYWEIGHT.every((exercise) => exercise.prop === "none")).toBe(true);
    expect(DUMBBELLS.length).toBeGreaterThanOrEqual(8);
    expect(DUMBBELLS.slice(0, 5).map((exercise) => [exercise.name, exercise.cue])).toEqual([
      ["Bicep Curls", "Keep elbows tucked and curl slowly!"],
      ["Goblet Squats", "Hold one weight at your chest and sit back!"],
      ["Farmer's March", "Stand tall, weights at your sides, and march!"],
      ["Front Raises", "Lift gently to shoulder height — slow and steady!"],
      ["Tiptoe Raises", "Weights at your sides, rise up on your tiptoes!"],
    ]);
    expect(DUMBBELLS.every((exercise) => exercise.prop === "pair" || exercise.prop === "single")).toBe(true);
    expect(exerciseById("goblet-squats")?.prop).toBe("single");
    expect(exerciseById("bicep-curls")?.prop).toBe("pair");
    for (const exercise of DUMBBELLS) {
      expect(exercise.cycleMs).toBeGreaterThanOrEqual(2000);
      finitePose(0.2, exercise.id);
      finitePose(0.7, exercise.id);
    }
  });

  it("picks a fresh balanced five and will not repeat that exact lineup", () => {
    const first = pickLineup(BODYWEIGHT, null, () => 0);
    const ids = first.map((exercise) => exercise.id);
    expect(ids).toHaveLength(5);
    expect(new Set(ids).size).toBe(5);
    const focuses = first.map((exercise) => exercise.focus);
    expect(focuses.filter((focus) => focus === "legs").length).toBeGreaterThan(0);
    expect(focuses.filter((focus) => focus === "arms").length).toBeGreaterThan(0);
    const second = pickLineup(BODYWEIGHT, ids, () => 0);
    expect(sameMoveSet(second.map((exercise) => exercise.id), ids)).toBe(false);

    const book = normalizeBook({
      equipment: "dumbbells" as const,
      routines: { bodyweight: [], dumbbells: [] },
      played: { bodyweight: null, dumbbells: null },
    }, () => 0.2);
    expect(book.routines.dumbbells).toHaveLength(5);
    expect(book.routines.bodyweight).toHaveLength(5);
    const shuffled = shuffleBook(book, () => 0.85);
    expect(sameMoveSet(shuffled.routines.dumbbells, book.routines.dumbbells)).toBe(false);
    const advanced = advanceBook(book, () => 0.4);
    expect(advanced.played.dumbbells).toEqual(book.routines.dumbbells);
    expect(sameMoveSet(advanced.routines.dumbbells, book.routines.dumbbells)).toBe(false);
    expect(advanced.routines.bodyweight).toEqual(book.routines.bodyweight);
  });

  it("animates every move — the pose actually changes across the loop", () => {
    for (const exercise of [...EXERCISES, ...DUMBBELLS]) {
      const a = exercise.poseAt(0);
      const b = exercise.poseAt(0.25);
      const delta =
        Math.abs(a.lua - b.lua) +
        Math.abs(a.rua - b.rua) +
        Math.abs(a.lfa - b.lfa) +
        Math.abs(a.rfa - b.rfa) +
        Math.abs(a.lth - b.lth) +
        Math.abs(a.rth - b.rth) +
        Math.abs(a.y - b.y) +
        Math.abs(a.cape - b.cape) +
        Math.abs(a.rot - b.rot);
      expect(delta, exercise.id).toBeGreaterThan(12);
      finitePose(0.05, exercise.id);
      finitePose(0.45, exercise.id);
      finitePose(0.8, exercise.id);
    }
  });
});

describe("body mechanics", () => {
  it("points limb angles down, left, right, and up", () => {
    const origin = { x: 0, y: 0 };
    expect(polar(origin, 0, 10).y).toBeCloseTo(10);
    expect(polar(origin, 0, 10).x).toBeCloseTo(0);
    expect(polar(origin, 90, 10).x).toBeCloseTo(-10);
    expect(polar(origin, -90, 10).x).toBeCloseTo(10);
    expect(polar(origin, 180, 10).y).toBeCloseTo(-10);
  });

  it("keeps arms the right length and plants soles on the foot line", () => {
    const rawStand = pose();
    const standing = presentPose(rawStand);
    const points = poseToPoints(standing);
    const upper = Math.hypot(points.lelbow.x - points.lshoulder.x, points.lelbow.y - points.lshoulder.y);
    const fore = Math.hypot(points.lhand.x - points.lelbow.x, points.lhand.y - points.lelbow.y);
    expect(upper).toBeCloseTo(METRICS.upper, 1);
    expect(fore).toBeCloseTo(METRICS.fore, 1);
    const sole = Math.max(
      solePoint(points.lfoot, points.lshinAbs).y,
      solePoint(points.rfoot, points.rshinAbs).y,
    );
    expect(sole + standing.y - rawStand.y).toBeCloseTo(METRICS.footLine, 3);
  });

  it("plants each exercise on the ground unless it is mid-hop", () => {
    const rawJump = exerciseById("jumping-jacks")!.poseAt(0.34);
    const jumping = presentPose(rawJump);
    expect(jumping.y).toBeLessThan(-40);

    const rawSquat = exerciseById("frog-squats")!.poseAt(0.36);
    const squat = presentPose(rawSquat);
    const points = poseToPoints(squat);
    const sole = Math.max(
      solePoint(points.lfoot, points.lshinAbs).y,
      solePoint(points.rfoot, points.rshinAbs).y,
    );
    expect(sole + squat.y - rawSquat.y).toBeCloseTo(METRICS.footLine, 3);
    expect(squat.y).toBeGreaterThan(-15);
  });

  it("reaches a hand target with inverse kinematics", () => {
    const target = { x: 10, y: -150 };
    const start = pose();
    const solved = ikArm("r", start, target);
    const posed = pose({ ...start, rua: solved.upper, rfa: solved.fore });
    const hand = poseToPoints(posed).rhand;
    expect(Math.hypot(hand.x - target.x, hand.y - target.y)).toBeLessThan(1.5);
  });
});
