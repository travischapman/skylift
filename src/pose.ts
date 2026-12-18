/** Body metrics in the character's local space. Pelvis is the origin, +y is down. */
export const METRICS = {
  hipX: 17,
  hipY: 4,
  thigh: 50,
  shin: 46,
  shoulderX: 32,
  shoulderY: -72,
  upper: 58,
  fore: 50,
  headR: 42,
  neck: 16,
  shoeDrop: 16,
  footLine: 100,
} as const;

export type Pt = { x: number; y: number };

export type Pose = {
  x: number;
  y: number;
  rot: number;
  sx: number;
  sy: number;
  torso: number;
  head: number;
  lua: number;
  lfa: number;
  rua: number;
  rfa: number;
  lth: number;
  lsh: number;
  rth: number;
  rsh: number;
  smile: number;
  open: number;
  brow: number;
  eye: number;
  look: number;
  sweat: number;
  aura: number;
  cape: number;
  motion: number;
  armBulk: number;
};

const DEFAULTS: Pose = {
  x: 0,
  y: 0,
  rot: 0,
  sx: 1,
  sy: 1,
  torso: 0,
  head: 0,
  lua: 14,
  lfa: 8,
  rua: -14,
  rfa: -8,
  lth: 5,
  lsh: -8,
  rth: -5,
  rsh: 8,
  smile: 0.72,
  open: 0,
  brow: 0.15,
  eye: 1,
  look: 0,
  sweat: 0,
  aura: 0,
  cape: 0,
  motion: 0,
  armBulk: 1,
};

export function pose(partial: Partial<Pose> = {}): Pose {
  return { ...DEFAULTS, ...partial };
}

export function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function lerpPose(a: Pose, b: Pose, t: number): Pose {
  const out = pose();
  (Object.keys(DEFAULTS) as (keyof Pose)[]).forEach((key) => {
    out[key] = lerp(a[key], b[key], t);
  });
  return out;
}

type Ease = "in" | "out" | "inOut" | "linear";

export type Keyframe = { t: number; pose: Pose; ease?: Ease };

function applyEase(u: number, ease: Ease): number {
  if (ease === "linear") return u;
  if (ease === "in") return u * u;
  if (ease === "out") return 1 - (1 - u) * (1 - u);
  return u < 0.5 ? 2 * u * u : 1 - ((-2 * u + 2) ** 2) / 2;
}

/** Sample a looping pose. Include a key at t=0 and a matching key at t=1. */
export function sampleKeys(keys: Keyframe[], phase: number): Pose {
  const p = ((phase % 1) + 1) % 1;
  let i = 0;
  while (i < keys.length - 2 && keys[i + 1].t <= p) i += 1;
  const a = keys[i];
  const b = keys[i + 1];
  const span = b.t - a.t || 1;
  const u = applyEase(clamp((p - a.t) / span, 0, 1), b.ease ?? "inOut");
  return lerpPose(a.pose, b.pose, u);
}

const DEG = Math.PI / 180;

/** Angle 0 points down, 90 points screen-left, -90 points screen-right, 180 points up. */
export function polar(origin: Pt, angleDeg: number, length: number): Pt {
  const a = angleDeg * DEG;
  return {
    x: origin.x - Math.sin(a) * length,
    y: origin.y + Math.cos(a) * length,
  };
}

export function rotatePt(p: Pt, deg: number): Pt {
  const a = deg * DEG;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return { x: p.x * c - p.y * s, y: p.x * s + p.y * c };
}

export type BodyPoints = {
  lhip: Pt;
  rhip: Pt;
  lknee: Pt;
  rknee: Pt;
  lfoot: Pt;
  rfoot: Pt;
  lshoulder: Pt;
  rshoulder: Pt;
  lelbow: Pt;
  relbow: Pt;
  lhand: Pt;
  rhand: Pt;
  head: Pt;
  chest: Pt;
  lshinAbs: number;
  rshinAbs: number;
  lforeAbs: number;
  rforeAbs: number;
};

export function poseToPoints(p: Pose): BodyPoints {
  const lhip = { x: -METRICS.hipX, y: METRICS.hipY };
  const rhip = { x: METRICS.hipX, y: METRICS.hipY };
  const lknee = polar(lhip, p.lth, METRICS.thigh);
  const rknee = polar(rhip, p.rth, METRICS.thigh);
  const lshinAbs = p.lth + p.lsh;
  const rshinAbs = p.rth + p.rsh;
  const lfoot = polar(lknee, lshinAbs, METRICS.shin);
  const rfoot = polar(rknee, rshinAbs, METRICS.shin);

  const lshoulder = rotatePt({ x: -METRICS.shoulderX, y: METRICS.shoulderY }, p.torso);
  const rshoulder = rotatePt({ x: METRICS.shoulderX, y: METRICS.shoulderY }, p.torso);
  const lupperAbs = p.torso + p.lua;
  const rupperAbs = p.torso + p.rua;
  const lelbow = polar(lshoulder, lupperAbs, METRICS.upper);
  const relbow = polar(rshoulder, rupperAbs, METRICS.upper);
  const lforeAbs = lupperAbs + p.lfa;
  const rforeAbs = rupperAbs + p.rfa;
  const lhand = polar(lelbow, lforeAbs, METRICS.fore);
  const rhand = polar(relbow, rforeAbs, METRICS.fore);
  const head = rotatePt(
    { x: 0, y: METRICS.shoulderY - METRICS.neck - METRICS.headR },
    p.torso,
  );
  const chest = rotatePt({ x: 0, y: METRICS.shoulderY * 0.42 }, p.torso);

  return {
    lhip,
    rhip,
    lknee,
    rknee,
    lfoot,
    rfoot,
    lshoulder,
    rshoulder,
    lelbow,
    relbow,
    lhand,
    rhand,
    head,
    chest,
    lshinAbs,
    rshinAbs,
    lforeAbs,
    rforeAbs,
  };
}

export function solePoint(foot: Pt, shinAbs: number): Pt {
  return polar(foot, shinAbs, METRICS.shoeDrop);
}

/**
 * Shift the pose so the lower shoe sole rests on the foot line,
 * then keep any authored hop (`pose.y`, negative is up).
 */
export function presentPose(input: Pose): Pose {
  const measured = poseToPoints({ ...input, x: 0, y: 0, rot: 0, sx: 1, sy: 1 });
  const soles = [
    solePoint(measured.lfoot, measured.lshinAbs),
    solePoint(measured.rfoot, measured.rshinAbs),
  ];
  const lowest = Math.max(soles[0].y, soles[1].y);
  return { ...input, y: input.y + (METRICS.footLine - lowest) };
}

/**
 * Two-bone arm solve. `bend` is +1 or -1 and picks the elbow side.
 * Returned angles are relative, matching `pose.lua` / `pose.lfa`.
 */
export function ikArm(
  side: "l" | "r",
  p: Pose,
  target: Pt,
  bend = side === "l" ? 1 : -1,
): { upper: number; fore: number } {
  const shoulder = rotatePt(
    {
      x: side === "l" ? -METRICS.shoulderX : METRICS.shoulderX,
      y: METRICS.shoulderY,
    },
    p.torso,
  );
  const l1 = METRICS.upper;
  const l2 = METRICS.fore;
  let dx = target.x - shoulder.x;
  let dy = target.y - shoulder.y;
  const dist0 = Math.hypot(dx, dy) || 0.0001;
  const max = l1 + l2 - 0.01;
  const min = Math.abs(l1 - l2) + 0.01;
  const d = clamp(dist0, min, max);
  const scale = d / dist0;
  dx *= scale;
  dy *= scale;

  const angleToTarget = Math.atan2(-dx, dy);
  const cosShoulder = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d);
  const offset = Math.acos(clamp(cosShoulder, -1, 1));
  const upperAbs = angleToTarget + bend * offset;
  const elbow = polar(shoulder, (upperAbs * 180) / Math.PI, l1);
  const clamped = { x: shoulder.x + dx, y: shoulder.y + dy };
  const foreAbs = Math.atan2(-(clamped.x - elbow.x), clamped.y - elbow.y);
  const torso = p.torso * DEG;
  let fore = ((foreAbs - upperAbs) * 180) / Math.PI;
  fore = (((fore + 540) % 360) + 360) % 360 - 180;
  return {
    upper: ((upperAbs - torso) * 180) / Math.PI,
    fore,
  };
}

/** Match the rig's root transform: scale and rotate around the foot line. */
export function localToWorld(p: Pt, poseIn: Pose, origin: Pt): Pt {
  const x = p.x * poseIn.sx;
  const y = (p.y - METRICS.footLine) * poseIn.sy;
  const a = poseIn.rot * DEG;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return {
    x: x * c - y * s + origin.x + poseIn.x,
    y: x * s + y * c + origin.y + poseIn.y + METRICS.footLine,
  };
}
