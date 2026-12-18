import { ikArm, pose, sampleKeys, type Keyframe, type Pose } from "./pose";

export type Exercise = {
  id: string;
  name: string;
  cue: string;
  /** Loop length of the demonstration animation. */
  cycleMs: number;
  accent: string;
  poseAt: (phase: number) => Pose;
};

const jackClosed = pose({
  lua: 18,
  lfa: 12,
  rua: -18,
  rfa: -12,
  lth: 6,
  lsh: -10,
  rth: -6,
  rsh: 10,
  smile: 0.8,
  eye: 1,
});

const jackCrouch = pose({
  y: 8,
  sx: 1.08,
  sy: 0.9,
  lua: 36,
  lfa: 18,
  rua: -36,
  rfa: -18,
  lth: 18,
  lsh: -36,
  rth: -18,
  rsh: 36,
  torso: 6,
  head: 4,
  smile: 0.45,
  brow: 0.45,
  eye: 1.05,
  open: 0.08,
});

const jackStar = pose({
  y: -92,
  sx: 0.94,
  sy: 1.08,
  lua: 158,
  lfa: 6,
  rua: -158,
  rfa: -6,
  lth: 34,
  lsh: -6,
  rth: -34,
  rsh: 6,
  torso: -4,
  head: -8,
  smile: 1,
  open: 0.72,
  brow: 0.85,
  eye: 1.28,
  motion: 1,
});

const jackLand = pose({
  y: 4,
  sx: 1.14,
  sy: 0.84,
  lua: 78,
  lfa: 20,
  rua: -78,
  rfa: -20,
  lth: 16,
  lsh: -28,
  rth: -16,
  rsh: 28,
  smile: 0.9,
  open: 0.35,
  eye: 1.1,
  motion: 0.45,
});

function jumpingJacks(phase: number): Pose {
  const keys: Keyframe[] = [
    { t: 0, pose: jackClosed },
    { t: 0.16, pose: jackCrouch, ease: "in" },
    { t: 0.34, pose: jackStar, ease: "out" },
    { t: 0.5, pose: pose({ ...jackStar, y: -78, open: 0.55 }), ease: "linear" },
    { t: 0.68, pose: jackLand, ease: "in" },
    { t: 1, pose: jackClosed, ease: "out" },
  ];
  return sampleKeys(keys, phase);
}

const frogStand = pose({ smile: 0.85, eye: 1.02 });

const frogDown = pose({
  sx: 1.1,
  sy: 0.92,
  lth: 72,
  lsh: -78,
  rth: -72,
  rsh: 78,
  lua: 62,
  lfa: 8,
  rua: -62,
  rfa: -8,
  torso: 10,
  head: 8,
  smile: 0.35,
  brow: 0.55,
  eye: 1.12,
  open: 0.12,
});

const frogCoil = pose({
  ...frogDown,
  sx: 1.16,
  sy: 0.84,
  lth: 84,
  lsh: -92,
  rth: -84,
  rsh: 92,
  smile: 0.2,
  open: 0.05,
  brow: 0.7,
  eye: 1.18,
});

const frogAir = pose({
  y: -118,
  sx: 0.9,
  sy: 1.12,
  lth: 14,
  lsh: -12,
  rth: -14,
  rsh: 12,
  lua: 48,
  lfa: 10,
  rua: -48,
  rfa: -10,
  torso: -6,
  head: -10,
  smile: 1,
  open: 0.8,
  brow: 0.9,
  eye: 1.32,
  motion: 1,
});

function frogSquats(phase: number): Pose {
  const keys: Keyframe[] = [
    { t: 0, pose: frogStand },
    { t: 0.28, pose: frogDown, ease: "in" },
    { t: 0.42, pose: frogCoil, ease: "in" },
    { t: 0.62, pose: frogAir, ease: "out" },
    { t: 0.78, pose: pose({ ...frogAir, y: -96, open: 0.6 }), ease: "linear" },
    { t: 0.9, pose: pose({ ...frogDown, sx: 1.14, sy: 0.86, motion: 0.4 }), ease: "in" },
    { t: 1, pose: frogStand, ease: "out" },
  ];
  return sampleKeys(keys, phase);
}

function sideCircle(side: -1 | 1, angle: number): { x: number; y: number } {
  return {
    x: side * (90 + Math.cos(angle) * 34),
    y: -76 - Math.sin(angle) * 88,
  };
}

function windmill(phase: number): Pose {
  const a = phase * Math.PI * 2;
  const p = pose({
    torso: Math.sin(a) * 4,
    head: Math.sin(a + 0.4) * -6,
    y: Math.sin(a * 2) * -6,
    lth: 6,
    lsh: -8,
    rth: -6,
    rsh: 8,
    smile: 0.9,
    open: 0.15 + Math.max(0, Math.sin(a)) * 0.35,
    brow: 0.4,
    eye: 1.1,
    look: Math.sin(a) * 0.5,
    motion: 1,
  });
  const left = sideCircle(-1, a);
  const right = sideCircle(1, a);
  const l = ikArm("l", p, left);
  const r = ikArm("r", p, right);
  p.lua = l.upper;
  p.lfa = l.fore;
  p.rua = r.upper;
  p.rfa = r.fore;
  return p;
}

function highKnees(phase: number): Pose {
  const s = Math.sin(phase * Math.PI * 2);
  const lLift = Math.max(0, s);
  const rLift = Math.max(0, -s);
  return pose({
    y: -Math.abs(s) * 18,
    sx: 1 + Math.abs(s) * -0.03,
    sy: 1 + Math.abs(s) * 0.04,
    lth: 8 + lLift * 148,
    lsh: -8 - lLift * 150,
    rth: -8 - rLift * 148,
    rsh: 8 + rLift * 150,
    lua: 16 + rLift * 150,
    lfa: 8 + rLift * 16,
    rua: -16 - lLift * 150,
    rfa: -8 - lLift * 16,
    torso: s * -5,
    head: s * 7,
    smile: 0.75 + Math.abs(s) * 0.25,
    open: Math.abs(s) * 0.45,
    brow: 0.3 + Math.abs(s) * 0.4,
    eye: 1.08,
    look: s * 0.4,
    motion: Math.abs(s),
  });
}

function superhero(phase: number): Pose {
  const wobble = Math.sin(phase * Math.PI * 2);
  const shimmer = 0.75 + Math.sin(phase * Math.PI * 4) * 0.25;
  return pose({
    y: wobble * -3,
    rot: wobble * 3.2,
    sx: 0.98,
    sy: 1.05,
    torso: -7 + wobble * 2,
    head: -12 + wobble * -2,
    lua: 142,
    lfa: 18,
    rua: -78 + wobble * 8,
    rfa: -16,
    lth: 5,
    lsh: -6,
    rth: -108,
    rsh: 112,
    smile: 0.95,
    open: 0.28,
    brow: 0.75,
    eye: 1.16,
    look: wobble * 0.25,
    aura: shimmer,
    cape: 1,
    motion: 0.25,
  });
}

/**
 * Starter workout. Append another Exercise to teach a new move —
 * the home list, timer, and finale all follow this array.
 */
export const EXERCISES: readonly Exercise[] = [
  {
    id: "jumping-jacks",
    name: "Jumping Jacks",
    cue: "Jump wide like a star!",
    cycleMs: 900,
    accent: "#ffb703",
    poseAt: jumpingJacks,
  },
  {
    id: "frog-squats",
    name: "Frog Squats",
    cue: "Squat low like a frog!",
    cycleMs: 1400,
    accent: "#5dce7a",
    poseAt: frogSquats,
  },
  {
    id: "windmill-arms",
    name: "Windmill Arm Circles",
    cue: "Draw big circles in the sky!",
    cycleMs: 1700,
    accent: "#4dabf7",
    poseAt: windmill,
  },
  {
    id: "high-knees",
    name: "High-Knee March",
    cue: "Lift those knees up high!",
    cycleMs: 780,
    accent: "#ff7b54",
    poseAt: highKnees,
  },
  {
    id: "superhero-reach",
    name: "Superhero Reach & Balance",
    cue: "Reach tall, hero of the sky!",
    cycleMs: 2400,
    accent: "#b197fc",
    poseAt: superhero,
  },
];

export function exerciseById(id: string): Exercise | undefined {
  return EXERCISES.find((exercise) => exercise.id === id);
}

/** Friendly wave for the home screen. Not a workout move. */
export function idlePose(time: number): Pose {
  const wave = Math.sin(time * 3.1);
  const bob = Math.sin(time * 2.4);
  return pose({
    y: bob * -7,
    sx: 1 - bob * 0.02,
    sy: 1 + bob * 0.025,
    head: Math.sin(time * 1.7) * 4,
    torso: Math.sin(time * 1.5) * 2,
    lua: 16,
    lfa: 10,
    rua: -28 + wave * -62,
    rfa: -24 + wave * -28,
    smile: 0.9,
    open: wave > 0.65 ? 0.25 : 0.05,
    brow: 0.4,
    eye: 1.05,
    look: Math.sin(time * 0.8) * 0.35,
  });
}
