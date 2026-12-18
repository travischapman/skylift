import { ikArm, pose, sampleKeys, type Keyframe, type Pose } from "./pose";

export const ROUTINE_SIZE = 5;

export type Equipment = "bodyweight" | "dumbbells";
export type Focus = "legs" | "arms" | "whole";
/** none: empty hands. pair: a dumbbell in each hand. single: one dumbbell held by both hands. */
export type PropKind = "none" | "pair" | "single";

export type Exercise = {
  id: string;
  name: string;
  cue: string;
  /** Loop length of the demonstration animation. */
  cycleMs: number;
  accent: string;
  focus: Focus;
  prop: PropKind;
  poseAt: (phase: number) => Pose;
};

export type RoutineBook = {
  equipment: Equipment;
  routines: Record<Equipment, string[]>;
  played: Record<Equipment, string[] | null>;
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

function wave01(phase: number): number {
  return (1 - Math.cos(phase * Math.PI * 2)) / 2;
}

function holdBoth(p: Pose, y: number, spread = 10): Pose {
  const left = ikArm("l", p, { x: -spread, y });
  const right = ikArm("r", p, { x: spread, y });
  p.lua = left.upper;
  p.lfa = left.fore;
  p.rua = right.upper;
  p.rfa = right.fore;
  return p;
}

function sideSteps(phase: number): Pose {
  const s = Math.sin(phase * Math.PI * 2);
  return pose({
    x: s * 22,
    lth: 8 + Math.max(0, s) * 30,
    rth: -8 - Math.max(0, -s) * 30,
    lsh: -12,
    rsh: 12,
    lua: 26,
    rua: -26,
    torso: s * -5,
    head: s * 3,
    smile: 0.9,
    eye: 1.05,
    motion: Math.abs(s) * 0.35,
  });
}

function speedSkaters(phase: number): Pose {
  const s = Math.sin(phase * Math.PI * 2);
  const glide = Math.max(0, s);
  const back = Math.max(0, -s);
  return pose({
    y: -10 * Math.abs(s),
    rot: s * 5,
    torso: s * 8,
    head: s * -4,
    lth: 12 + back * 18,
    lsh: -14 - glide * 28,
    rth: -12 - glide * 18,
    rsh: 14 + back * 28,
    lua: 28 + glide * 46,
    lfa: 12,
    rua: -28 - back * 46,
    rfa: -12,
    smile: 0.88,
    eye: 1.08,
    motion: Math.abs(s) * 0.45,
  });
}

function mountainMarch(phase: number): Pose {
  const s = Math.sin(phase * Math.PI * 2);
  const lLift = Math.max(0, s);
  const rLift = Math.max(0, -s);
  return pose({
    y: -Math.abs(s) * 5,
    lua: 112,
    lfa: 14,
    rua: -112,
    rfa: -14,
    lth: 8 + lLift * 86,
    lsh: -12 - lLift * 74,
    rth: -8 - rLift * 86,
    rsh: 12 + rLift * 74,
    torso: -4,
    head: -6 + s * 3,
    smile: 0.82,
    brow: 0.3,
    eye: 1.06,
    motion: Math.abs(s) * 0.4,
  });
}

function starToeTouches(phase: number): Pose {
  const reachingLeft = phase < 0.5;
  const u = reachingLeft ? phase / 0.5 : (phase - 0.5) / 0.5;
  const reach = Math.sin(u * Math.PI);
  const p = pose({
    lth: 24,
    rth: -24,
    lsh: -10,
    rsh: 10,
    torso: (reachingLeft ? 1 : -1) * reach * 12,
    head: (reachingLeft ? 1 : -1) * reach * 6,
    y: reach * 4,
    smile: 0.8,
    brow: 0.25 + reach * 0.2,
    eye: 1.04,
  });
  if (reachingLeft) {
    const arm = ikArm("l", p, { x: 18, y: -10 + reach * 78 });
    p.lua = arm.upper;
    p.lfa = arm.fore;
    p.rua = -36 - reach * 24;
    p.rfa = -8;
  } else {
    const arm = ikArm("r", p, { x: -18, y: -10 + reach * 78 });
    p.rua = arm.upper;
    p.rfa = arm.fore;
    p.lua = 36 + reach * 24;
    p.lfa = 8;
  }
  return p;
}

function bunnyHops(phase: number): Pose {
  const keys: Keyframe[] = [
    { t: 0, pose: pose({ smile: 0.9, lua: 28, rua: -28, lfa: 14, rfa: -14, eye: 1.04 }) },
    {
      t: 0.22,
      pose: pose({
        y: 5,
        sx: 1.08,
        sy: 0.9,
        lth: 26,
        lsh: -36,
        rth: -26,
        rsh: 36,
        lua: 36,
        rua: -36,
        smile: 0.7,
      }),
      ease: "in",
    },
    {
      t: 0.48,
      pose: pose({
        y: -38,
        sx: 0.96,
        sy: 1.05,
        lua: 48,
        rua: -48,
        smile: 1,
        open: 0.35,
        eye: 1.18,
        motion: 0.55,
      }),
      ease: "out",
    },
    {
      t: 0.72,
      pose: pose({
        y: 3,
        sx: 1.1,
        sy: 0.88,
        lth: 20,
        lsh: -28,
        rth: -20,
        rsh: 28,
        smile: 0.85,
        motion: 0.25,
      }),
      ease: "in",
    },
    { t: 1, pose: pose({ smile: 0.9, lua: 28, rua: -28, lfa: 14, rfa: -14, eye: 1.04 }), ease: "out" },
  ];
  return sampleKeys(keys, phase);
}

function rainbowArms(phase: number): Pose {
  const lift = wave01(phase);
  const sway = Math.sin(phase * Math.PI * 2);
  return pose({
    lua: 24 + lift * 128,
    lfa: 10,
    rua: -24 - lift * 128,
    rfa: -10,
    torso: sway * 3,
    head: -4,
    smile: 0.92,
    open: lift * 0.18,
    eye: 1.08,
    look: sway * 0.25,
    motion: 0.3,
  });
}

function bicepCurls(phase: number): Pose {
  const curl = wave01(phase);
  return pose({
    lua: 12,
    lfa: 6 + curl * 158,
    rua: -12,
    rfa: -6 - curl * 158,
    lth: 6,
    rth: -6,
    lsh: -8,
    rsh: 8,
    torso: 1,
    head: -2,
    smile: 0.78 + curl * 0.18,
    brow: 0.12 + curl * 0.3,
    eye: 1.05,
  });
}

function gobletSquats(phase: number): Pose {
  const down = wave01(phase);
  const p = pose({
    y: down * 6,
    sx: 1 + down * 0.05,
    sy: 1 - down * 0.05,
    lth: 8 + down * 56,
    lsh: -12 - down * 58,
    rth: -8 - down * 56,
    rsh: 12 + down * 58,
    torso: 3 + down * 8,
    head: 2 + down * 3,
    smile: 0.72,
    brow: down * 0.28,
    eye: 1.05,
  });
  return holdBoth(p, -34);
}

function farmersMarch(phase: number): Pose {
  const s = Math.sin(phase * Math.PI * 2);
  const lLift = Math.max(0, s);
  const rLift = Math.max(0, -s);
  return pose({
    y: -Math.abs(s) * 4,
    lua: 14,
    lfa: 4,
    rua: -14,
    rfa: -4,
    lth: 6 + lLift * 68,
    lsh: -8 - lLift * 64,
    rth: -6 - rLift * 68,
    rsh: 8 + rLift * 64,
    torso: -2,
    head: -3,
    smile: 0.86,
    eye: 1.05,
    motion: Math.abs(s) * 0.3,
  });
}

function frontRaises(phase: number): Pose {
  const lift = wave01(phase);
  const y = 36 - lift * 96;
  const spread = 26;
  const p = pose({ smile: 0.84, eye: 1.05, torso: -2, head: -3, lth: 6, rth: -6, lsh: -8, rsh: 8 });
  const left = ikArm("l", p, { x: -spread, y });
  const right = ikArm("r", p, { x: spread, y });
  p.lua = left.upper;
  p.lfa = left.fore;
  p.rua = right.upper;
  p.rfa = right.fore;
  return p;
}

function tiptoeRaises(phase: number): Pose {
  const lift = wave01(phase);
  return pose({
    y: -lift * 28,
    sy: 1 + lift * 0.03,
    lua: 16,
    lfa: 4,
    rua: -16,
    rfa: -4,
    lth: 4,
    rth: -4,
    lsh: -4,
    rsh: 4,
    smile: 0.8 + lift * 0.16,
    eye: 1.06,
    head: -lift * 3,
  });
}

function sideRaises(phase: number): Pose {
  const lift = wave01(phase);
  return pose({
    lua: 18 + lift * 74,
    lfa: 10,
    rua: -18 - lift * 74,
    rfa: -10,
    smile: 0.84,
    eye: 1.04,
    torso: -1,
    head: -2,
  });
}

function hammerCurls(phase: number): Pose {
  const leftCurl = phase < 0.5 ? Math.sin((phase / 0.5) * Math.PI) : 0;
  const rightCurl = phase >= 0.5 ? Math.sin(((phase - 0.5) / 0.5) * Math.PI) : 0;
  return pose({
    lua: 30,
    lfa: 8 + leftCurl * 145,
    rua: -30,
    rfa: -8 - rightCurl * 145,
    smile: 0.82,
    eye: 1.04,
    head: (leftCurl - rightCurl) * 3,
    lth: 6,
    rth: -6,
    lsh: -8,
    rsh: 8,
  });
}

function standingHalo(phase: number): Pose {
  const angle = phase * Math.PI * 2;
  const x = Math.cos(angle) * 20;
  const y = -36 + Math.sin(angle) * 16;
  const p = pose({
    smile: 0.86,
    eye: 1.05,
    torso: Math.sin(angle) * 3,
    head: Math.sin(angle) * -2,
    lth: 6,
    rth: -6,
  });
  const left = ikArm("l", p, { x: x - 8, y });
  const right = ikArm("r", p, { x: x + 8, y });
  p.lua = left.upper;
  p.lfa = left.fore;
  p.rua = right.upper;
  p.rfa = right.fore;
  return p;
}

function chestPress(phase: number): Pose {
  const press = wave01(phase);
  const y = -18 - press * 28;
  const spread = 34 - press * 8;
  const p = pose({ smile: 0.84, eye: 1.05, torso: -2, head: -2, lth: 6, rth: -6 });
  const left = ikArm("l", p, { x: -spread, y });
  const right = ikArm("r", p, { x: spread, y });
  p.lua = left.upper;
  p.lfa = left.fore;
  p.rua = right.upper;
  p.rfa = right.fore;
  return p;
}

function sumoSquats(phase: number): Pose {
  const down = wave01(phase);
  const p = pose({
    y: down * 5,
    sx: 1 + down * 0.04,
    sy: 1 - down * 0.04,
    lth: 30 + down * 34,
    lsh: -16 - down * 36,
    rth: -30 - down * 34,
    rsh: 16 + down * 36,
    torso: 4 + down * 6,
    head: 2,
    smile: 0.76,
    brow: down * 0.2,
    eye: 1.04,
  });
  return holdBoth(p, -6 + down * 10, 12);
}

/** Bodyweight library. The first five are the original starter moves. */
export const BODYWEIGHT: readonly Exercise[] = [
  {
    id: "jumping-jacks",
    name: "Jumping Jacks",
    cue: "Jump wide like a star!",
    cycleMs: 900,
    accent: "#ffb703",
    focus: "whole",
    prop: "none",
    poseAt: jumpingJacks,
  },
  {
    id: "frog-squats",
    name: "Frog Squats",
    cue: "Squat low like a frog!",
    cycleMs: 1400,
    accent: "#5dce7a",
    focus: "legs",
    prop: "none",
    poseAt: frogSquats,
  },
  {
    id: "windmill-arms",
    name: "Windmill Arm Circles",
    cue: "Draw big circles in the sky!",
    cycleMs: 1700,
    accent: "#4dabf7",
    focus: "arms",
    prop: "none",
    poseAt: windmill,
  },
  {
    id: "high-knees",
    name: "High-Knee March",
    cue: "Lift those knees up high!",
    cycleMs: 780,
    accent: "#ff7b54",
    focus: "legs",
    prop: "none",
    poseAt: highKnees,
  },
  {
    id: "superhero-reach",
    name: "Superhero Reach & Balance",
    cue: "Reach tall, hero of the sky!",
    cycleMs: 2400,
    accent: "#b197fc",
    focus: "whole",
    prop: "none",
    poseAt: superhero,
  },
  {
    id: "side-steps",
    name: "Side Steps",
    cue: "Step out wide, then back together!",
    cycleMs: 1400,
    accent: "#ffd447",
    focus: "legs",
    prop: "none",
    poseAt: sideSteps,
  },
  {
    id: "speed-skaters",
    name: "Speed Skaters",
    cue: "Glide side to side, nice and easy!",
    cycleMs: 1600,
    accent: "#74c0fc",
    focus: "whole",
    prop: "none",
    poseAt: speedSkaters,
  },
  {
    id: "mountain-march",
    name: "Mountain March",
    cue: "Hands stay tall, knees march up!",
    cycleMs: 1500,
    accent: "#8ce99a",
    focus: "legs",
    prop: "none",
    poseAt: mountainMarch,
  },
  {
    id: "star-toe-touches",
    name: "Star Toe Touches",
    cue: "Reach one hand toward the other toe!",
    cycleMs: 2200,
    accent: "#ffc078",
    focus: "whole",
    prop: "none",
    poseAt: starToeTouches,
  },
  {
    id: "bunny-hops",
    name: "Bunny Hops",
    cue: "Little hops, soft landings!",
    cycleMs: 1100,
    accent: "#ffa8a8",
    focus: "legs",
    prop: "none",
    poseAt: bunnyHops,
  },
  {
    id: "rainbow-arms",
    name: "Rainbow Arms",
    cue: "Sweep a big rainbow overhead!",
    cycleMs: 2000,
    accent: "#d0bfff",
    focus: "arms",
    prop: "none",
    poseAt: rainbowArms,
  },
];

/** Light dumbbells, 5–10 lb. Slow, controlled, and easy on little joints. */
export const DUMBBELLS: readonly Exercise[] = [
  {
    id: "bicep-curls",
    name: "Bicep Curls",
    cue: "Keep elbows tucked and curl slowly!",
    cycleMs: 2400,
    accent: "#ffb703",
    focus: "arms",
    prop: "pair",
    poseAt: bicepCurls,
  },
  {
    id: "goblet-squats",
    name: "Goblet Squats",
    cue: "Hold one weight at your chest and sit back!",
    cycleMs: 2600,
    accent: "#5dce7a",
    focus: "legs",
    prop: "single",
    poseAt: gobletSquats,
  },
  {
    id: "farmers-march",
    name: "Farmer's March",
    cue: "Stand tall, weights at your sides, and march!",
    cycleMs: 2200,
    accent: "#ff7b54",
    focus: "whole",
    prop: "pair",
    poseAt: farmersMarch,
  },
  {
    id: "front-raises",
    name: "Front Raises",
    cue: "Lift gently to shoulder height — slow and steady!",
    cycleMs: 2600,
    accent: "#4dabf7",
    focus: "arms",
    prop: "pair",
    poseAt: frontRaises,
  },
  {
    id: "tiptoe-raises",
    name: "Tiptoe Raises",
    cue: "Weights at your sides, rise up on your tiptoes!",
    cycleMs: 2400,
    accent: "#b197fc",
    focus: "legs",
    prop: "pair",
    poseAt: tiptoeRaises,
  },
  {
    id: "side-raises",
    name: "Side Raises",
    cue: "Lift out to your sides, only to shoulder height!",
    cycleMs: 2600,
    accent: "#ffd447",
    focus: "arms",
    prop: "pair",
    poseAt: sideRaises,
  },
  {
    id: "hammer-curls",
    name: "Hammer Curls",
    cue: "Thumbs up, and curl one arm at a time!",
    cycleMs: 2800,
    accent: "#ffa94d",
    focus: "arms",
    prop: "pair",
    poseAt: hammerCurls,
  },
  {
    id: "standing-halo",
    name: "Standing Halo",
    cue: "Circle one weight slowly around your chest!",
    cycleMs: 3000,
    accent: "#74c0fc",
    focus: "arms",
    prop: "single",
    poseAt: standingHalo,
  },
  {
    id: "chest-press",
    name: "Chest Press-Outs",
    cue: "Press the weights forward, then hug them back!",
    cycleMs: 2600,
    accent: "#ff8fa3",
    focus: "arms",
    prop: "pair",
    poseAt: chestPress,
  },
  {
    id: "sumo-squats",
    name: "Sumo Squats",
    cue: "Wide feet, hold the weight, and sit back slowly!",
    cycleMs: 2600,
    accent: "#69db7c",
    focus: "legs",
    prop: "single",
    poseAt: sumoSquats,
  },
];

/** Bodyweight moves, kept for callers that want the original list first. */
export const EXERCISES: readonly Exercise[] = BODYWEIGHT;

export function libraryFor(equipment: Equipment): readonly Exercise[] {
  return equipment === "dumbbells" ? DUMBBELLS : BODYWEIGHT;
}

export function exerciseById(id: string): Exercise | undefined {
  return BODYWEIGHT.find((exercise) => exercise.id === id) ?? DUMBBELLS.find((exercise) => exercise.id === id);
}

export function sameMoveSet(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  const left = [...a].sort();
  const right = [...b].sort();
  return left.every((id, index) => id === right[index]);
}

function drawFrom(pool: readonly Exercise[], count: number, used: Set<string>, random: () => number): Exercise[] {
  const bag = pool.filter((item) => !used.has(item.id));
  const picked: Exercise[] = [];
  while (picked.length < count && bag.length > 0) {
    const index = Math.min(bag.length - 1, Math.floor(random() * bag.length));
    const [item] = bag.splice(index, 1);
    if (!item) break;
    picked.push(item);
    used.add(item.id);
  }
  return picked;
}

/** A balanced 5-move set. `avoid` skips an exact repeat of the previous lineup. */
export function pickLineup(
  library: readonly Exercise[],
  avoid: readonly string[] | null,
  random: () => number = Math.random,
): Exercise[] {
  const build = (): Exercise[] => {
    const used = new Set<string>();
    const picked = [
      ...drawFrom(library.filter((item) => item.focus === "legs"), 2, used, random),
      ...drawFrom(library.filter((item) => item.focus === "arms"), 2, used, random),
      ...drawFrom(library.filter((item) => item.focus === "whole"), 1, used, random),
    ];
    if (picked.length < ROUTINE_SIZE) picked.push(...drawFrom(library, ROUTINE_SIZE - picked.length, used, random));
    return picked.slice(0, ROUTINE_SIZE);
  };

  let picked = build();
  for (let attempt = 0; attempt < 8 && avoid && sameMoveSet(picked.map((item) => item.id), avoid); attempt += 1) {
    picked = build();
  }
  if (avoid && sameMoveSet(picked.map((item) => item.id), avoid)) {
    const replacement = library.find((item) => !avoid.includes(item.id));
    if (replacement) picked = [...picked.slice(0, ROUTINE_SIZE - 1), replacement];
  }
  return picked;
}

function routineIsValid(ids: readonly string[], equipment: Equipment): boolean {
  if (ids.length !== ROUTINE_SIZE) return false;
  const seen = new Set<string>();
  return ids.every((id) => {
    if (seen.has(id)) return false;
    seen.add(id);
    return libraryFor(equipment).some((item) => item.id === id);
  });
}

export function exercisesFrom(ids: readonly string[]): Exercise[] {
  return ids.map((id) => exerciseById(id)).filter((item): item is Exercise => item !== undefined);
}

/** Fill any missing lineup so each mode always has five real moves. */
export function normalizeBook<T extends RoutineBook>(book: T, random: () => number = Math.random): T {
  const routines = { ...book.routines };
  (["bodyweight", "dumbbells"] as const).forEach((equipment) => {
    if (!routineIsValid(routines[equipment] ?? [], equipment)) {
      routines[equipment] = pickLineup(libraryFor(equipment), book.played[equipment], random).map((item) => item.id);
    }
  });
  return { ...book, routines };
}

/** Roll a new five for the current mode, different from the one on screen. */
export function shuffleBook<T extends RoutineBook>(book: T, random: () => number = Math.random): T {
  const equipment = book.equipment;
  const picked = pickLineup(libraryFor(equipment), book.routines[equipment], random).map((item) => item.id);
  return { ...book, routines: { ...book.routines, [equipment]: picked } };
}

/** Remember the lineup just used and stage a different one for next time. */
export function advanceBook<T extends RoutineBook>(book: T, random: () => number = Math.random): T {
  const equipment = book.equipment;
  const played = book.routines[equipment];
  const picked = pickLineup(libraryFor(equipment), played, random).map((item) => item.id);
  return {
    ...book,
    played: { ...book.played, [equipment]: played },
    routines: { ...book.routines, [equipment]: picked },
  };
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
