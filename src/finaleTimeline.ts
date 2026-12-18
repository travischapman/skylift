import { pose, type Pose, type Pt } from "./pose";

export type Choreo = {
  pose: Pose;
  /** Local-space hand targets. Null before the grip. */
  grip: { l: Pt; r: Pt } | null;
  shake: number;
  /** Extra lift added to pose.y. Negative travels up. */
  altitude: number;
  /** 0 on the ground, 1 deep in the sky. */
  sky: number;
  showBadge: boolean;
  rumble: boolean;
  /** True only on the hoist frame window; the scene plays the fanfare once. */
  fanfare: boolean;
  burst: number;
  /** How hard the camera should follow the flyer. */
  follow: number;
  barGlow: number;
  sweat: number;
};

const LOW_Y = -16;
const HIGH_Y = -178;

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function easeOut(t: number): number {
  return 1 - (1 - t) * (1 - t);
}

function easeIn(t: number): number {
  return t * t;
}

function gripAt(y: number, spread = 36): { l: Pt; r: Pt } {
  return { l: { x: -spread, y }, r: { x: spread, y } };
}

/**
 * Three beats:
 * 1. Power up beside the mega-barbell
 * 2. The hoist overhead
 * 3. The climb through the clouds
 * After 10s the flyer bobs in the sky and the badge stays up.
 */
export function sampleChoreo(time: number): Choreo {
  const t = Math.max(0, time);
  const base = pose({ smile: 0.8, eye: 1.05, brow: 0.2 });

  let grip: { l: Pt; r: Pt } | null = null;
  let shake = 0;
  let altitude = 0;
  let sky = 0;
  let rumble = false;
  let fanfare = false;
  let burst = 0;
  let follow = 0;
  let barGlow = 0.25;
  let sweat = 0;
  let showBadge = false;

  if (t < 0.9) {
    const u = t / 0.9;
    base.y = Math.sin(t * 8) * -6;
    base.smile = 0.9;
    base.open = 0.1;
    base.eye = 1.12;
    base.brow = 0.45;
    base.head = Math.sin(t * 3) * 4;
    base.rua = -20 + Math.sin(t * 6) * -8;
    barGlow = 0.2 + u * 0.25;
  } else if (t < 1.7) {
    const u = (t - 0.9) / 0.8;
    grip = gripAt(lerp(-40, LOW_Y, easeOut(u)), lerp(34, 50, u));
    base.lth = lerp(6, 10, u);
    base.lsh = lerp(-8, -10, u);
    base.rth = lerp(-6, -10, u);
    base.rsh = lerp(8, 10, u);
    base.torso = lerp(0, -4, u);
    base.smile = 0.55;
    base.brow = 0.5;
    base.eye = 1.08;
    barGlow = 0.45;
  } else if (t < 3.45) {
    const u = (t - 1.7) / 1.75;
    grip = gripAt(LOW_Y, 50);
    rumble = true;
    shake = 1.4 + u * 2.4;
    sweat = 0.35 + u * 0.65;
    base.aura = u * 0.85;
    base.armBulk = 1 + u * 0.28;
    base.sx = 1 + Math.sin(t * 18) * 0.03;
    base.sy = 1 - Math.sin(t * 18) * 0.03;
    base.lth = 8 + Math.sin(t * 9) * 4;
    base.lsh = -8;
    base.rth = -8 - Math.sin(t * 9) * 4;
    base.rsh = 8;
    base.torso = -6;
    base.smile = 0.15;
    base.open = 0.18;
    base.brow = 0.15 - u * 0.4;
    base.eye = 0.92;
    base.head = 6;
    barGlow = 0.45 + u * 0.4;
  } else if (t < 4.15) {
    const u = (t - 3.45) / 0.7;
    grip = gripAt(lerp(LOW_Y, LOW_Y + 24, u), lerp(50, 44, u));
    rumble = true;
    shake = lerp(2.2, 0.4, u);
    sweat = 0.8;
    base.aura = 0.9;
    base.armBulk = 1.3;
    base.sx = lerp(1.02, 1.12, u);
    base.sy = lerp(0.98, 0.86, u);
    base.lth = lerp(26, 48, u);
    base.lsh = lerp(-30, -58, u);
    base.rth = lerp(-26, -48, u);
    base.rsh = lerp(30, 58, u);
    base.torso = lerp(8, 16, u);
    base.smile = 0.1;
    base.brow = -0.2;
    base.eye = 1.05;
    base.open = 0.12;
    barGlow = 0.85;
  } else if (t < 5.45) {
    const u = clamp01((t - 4.15) / 1.3);
    const e = easeOut(u);
    grip = gripAt(lerp(LOW_Y + 24, HIGH_Y, e), lerp(44, 30, e));
    fanfare = t < 4.4;
    burst = u < 0.45 ? 1 - u / 0.45 : 0;
    rumble = u < 0.25;
    shake = (1 - u) * 0.8;
    sweat = (1 - u) * 0.4;
    base.aura = 1;
    base.armBulk = lerp(1.3, 1.05, u);
    base.y = lerp(0, -36, e);
    base.sx = lerp(1.12, 0.94, e);
    base.sy = lerp(0.86, 1.1, e);
    base.lth = lerp(48, 8, e);
    base.lsh = lerp(-58, -6, e);
    base.rth = lerp(-48, -8, e);
    base.rsh = lerp(58, 6, e);
    base.torso = lerp(16, -6, e);
    base.head = lerp(4, -10, e);
    base.smile = lerp(0.2, 1, e);
    base.open = lerp(0.2, 0.85, e);
    base.brow = lerp(0, 0.9, e);
    base.eye = lerp(1.05, 1.34, e);
    base.cape = easeOut(u);
    barGlow = 1;
    follow = easeIn(u) * 0.35;
    sky = u * 0.15;
  } else {
    const u = clamp01((t - 5.45) / 4.2);
    const e = easeOut(u);
    grip = gripAt(HIGH_Y, 30);
    altitude = lerp(0, -760, e);
    sky = lerp(0.15, 1, e);
    follow = lerp(0.35, 1, Math.min(1, u * 1.4));
    base.aura = 0.85 + Math.sin(t * 3) * 0.15;
    base.y = Math.sin(t * 2.4) * -10;
    base.sx = 0.97;
    base.sy = 1.06;
    base.lth = 6;
    base.lsh = -6;
    base.rth = -10;
    base.rsh = 16;
    base.torso = Math.sin(t * 1.8) * -3;
    base.head = -8 + Math.sin(t * 2) * 3;
    base.smile = 1;
    base.open = 0.62 + Math.sin(t * 3) * 0.12;
    base.brow = 0.8;
    base.eye = 1.22;
    base.cape = 1;
    barGlow = 0.85 + Math.sin(t * 4) * 0.15;
    showBadge = t >= 8.4;
    if (t > 9.6) {
      altitude = -760 + Math.sin(t * 1.6) * 16;
    }
  }

  return {
    pose: base,
    grip,
    shake,
    altitude,
    sky,
    showBadge,
    rumble,
    fanfare,
    burst,
    follow,
    barGlow,
    sweat,
  };
}
