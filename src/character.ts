import type { HolidayId } from "./holidays";
import {
  METRICS,
  poseToPoints,
  presentPose,
  type BodyPoints,
  type Pose,
  type Pt,
} from "./pose";

const NS = "http://www.w3.org/2000/svg";

const INK = "#2a3550";
const SKIN = "#ffc7a4";
const SKIN_SHADE = "#f3a67e";
const CHEEK = "#ffb199";
const HAIR = "#4e3428";
const HAIR_HI = "#7a5340";
const BAND = "#ffd447";
const SHIRT = "#2f8fff";
const SHIRT_SHADE = "#1769d4";
const SHORTS = "#ff7a1a";
const SHORTS_SHADE = "#1d3a66";
const SHOE = "#f7f4ee";
const SHOE_NAVY = "#24324b";
const SOLE = "#ff7a1a";
const WHITE = "#fffdf8";
const CAPE = "#ff4d6d";
const CAPE_IN = "#d62855";

let rigSeq = 0;

function el<K extends keyof SVGElementTagNameMap>(
  name: K,
  attrs: Record<string, string> = {},
): SVGElementTagNameMap[K] {
  const node = document.createElementNS(NS, name);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
}

function starPath(r: number): string {
  let d = "";
  for (let i = 0; i < 10; i += 1) {
    const rad = i % 2 === 0 ? r : r * 0.42;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = Math.cos(a) * rad;
    const y = Math.sin(a) * rad;
    d += `${i === 0 ? "M" : "L"}${x.toFixed(2)} ${y.toFixed(2)}`;
  }
  return `${d}Z`;
}

function capsule(a: Pt, b: Pt, r: number): string {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 0.001;
  const nx = (-dy / len) * r;
  const ny = (dx / len) * r;
  return [
    `M ${a.x + nx} ${a.y + ny}`,
    `L ${b.x + nx} ${b.y + ny}`,
    `A ${r} ${r} 0 0 1 ${b.x - nx} ${b.y - ny}`,
    `L ${a.x - nx} ${a.y - ny}`,
    `A ${r} ${r} 0 0 1 ${a.x + nx} ${a.y + ny} Z`,
  ].join(" ");
}

function outlined(node: SVGElement, width = 2.6): void {
  node.setAttribute("stroke", INK);
  node.setAttribute("stroke-width", String(width));
  node.setAttribute("stroke-linejoin", "round");
  node.setAttribute("stroke-linecap", "round");
}

export type DrawnPose = { pose: Pose; points: BodyPoints };

export type PropKind = "none" | "pair" | "single";

export type Rig = {
  update: (raw: Pose, time: number, origin: Pt) => DrawnPose;
  /** Show mini dumbbells in the hands. `single` is one weight held by both hands. */
  setProp: (prop: PropKind) => void;
  /** Dress the buddy for a holiday. Poses and dumbbells stay the same. */
  setOutfit: (holiday: HolidayId) => void;
  destroy: () => void;
};

type TrailName = "lhand" | "rhand" | "lfoot" | "rfoot";

export function mountRig(parent: SVGElement, options: { shadow?: boolean; trails?: boolean } = {}): Rig {
  const uid = `sky${(rigSeq += 1)}`;
  const withShadow = options.shadow !== false;
  const withTrails = options.trails !== false;
  const defs = el("defs");
  const soft = el("filter", { id: `${uid}-soft`, x: "-60%", y: "-60%", width: "220%", height: "220%" });
  soft.append(el("feGaussianBlur", { stdDeviation: "5" }));
  const skinGrad = el("radialGradient", { id: `${uid}-skin`, cx: "35%", cy: "30%", r: "75%" });
  skinGrad.append(el("stop", { offset: "0%", "stop-color": "#ffe0cb" }));
  skinGrad.append(el("stop", { offset: "70%", "stop-color": SKIN }));
  skinGrad.append(el("stop", { offset: "100%", "stop-color": SKIN_SHADE }));
  const shirtGrad = el("linearGradient", { id: `${uid}-shirt`, x1: "0", y1: "0", x2: "0", y2: "1" });
  shirtGrad.append(el("stop", { offset: "0%", "stop-color": "#7cc4ff" }));
  shirtGrad.append(el("stop", { offset: "55%", "stop-color": SHIRT }));
  shirtGrad.append(el("stop", { offset: "100%", "stop-color": SHIRT_SHADE }));
  const auraGrad = el("radialGradient", { id: `${uid}-aura`, cx: "50%", cy: "50%", r: "50%" });
  auraGrad.append(el("stop", { offset: "0%", "stop-color": "#fff4c2", "stop-opacity": "0.9" }));
  auraGrad.append(el("stop", { offset: "45%", "stop-color": "#ffd447", "stop-opacity": "0.35" }));
  auraGrad.append(el("stop", { offset: "100%", "stop-color": "#ffd447", "stop-opacity": "0" }));
  defs.append(soft, skinGrad, shirtGrad, auraGrad);

  const shadow = el("ellipse", { fill: "#24324b", filter: `url(#${uid}-soft)`, opacity: "0" });
  const root = el("g");
  const aura = el("ellipse", { fill: `url(#${uid}-aura)`, opacity: "0" });
  const cape = el("path", { fill: CAPE, stroke: CAPE_IN, "stroke-width": "2.5", "stroke-linejoin": "round" });
  const thighL = el("path", { fill: `url(#${uid}-skin)` });
  const thighR = el("path", { fill: `url(#${uid}-skin)` });
  const shinL = el("path", { fill: `url(#${uid}-skin)` });
  const shinR = el("path", { fill: `url(#${uid}-skin)` });
  const kneeL = el("circle", { fill: SKIN });
  const kneeR = el("circle", { fill: SKIN });
  for (const node of [thighL, thighR, shinL, shinR, kneeL, kneeR]) outlined(node, 2.4);

  const shoeL = el("g");
  const shoeR = el("g");
  paintShoe(shoeL);
  paintShoe(shoeR);

  const shorts = el("path", { fill: SHORTS });
  outlined(shorts, 2.6);
  const shortStripeL = el("path", { fill: WHITE, stroke: "none" });
  const shortStripeR = el("path", { fill: WHITE, stroke: "none" });
  const waist = el("path", { fill: SHORTS_SHADE, stroke: "none" });
  const torso = el("path", { fill: `url(#${uid}-shirt)` });
  outlined(torso, 2.6);
  const jerseyL = el("path", { fill: WHITE, stroke: "none" });
  const jerseyR = el("path", { fill: WHITE, stroke: "none" });
  const collar = el("path", { fill: "none", stroke: WHITE, "stroke-width": "5", "stroke-linecap": "round" });
  const emblem = el("g");
  const neck = el("ellipse", { fill: `url(#${uid}-skin)` });
  outlined(neck, 2.2);
  const shoulderL = el("circle", { r: "15", fill: `url(#${uid}-skin)`, stroke: "none" });
  const shoulderR = el("circle", { r: "15", fill: `url(#${uid}-skin)`, stroke: "none" });

  const armL = el("path", { fill: `url(#${uid}-skin)` });
  const armR = el("path", { fill: `url(#${uid}-skin)` });
  const foreL = el("path", { fill: `url(#${uid}-skin)` });
  const foreR = el("path", { fill: `url(#${uid}-skin)` });
  const elbowL = el("circle", { fill: SKIN });
  const elbowR = el("circle", { fill: SKIN });
  for (const node of [armL, armR, foreL, foreR, elbowL, elbowR]) outlined(node, 2.4);
  const handL = el("g");
  const handR = el("g");
  const palmL = el("circle", { r: "13", fill: `url(#${uid}-skin)` });
  const palmR = el("circle", { r: "13", fill: `url(#${uid}-skin)` });
  const thumbL = el("circle", { r: "6.5", fill: SKIN });
  const thumbR = el("circle", { r: "6.5", fill: SKIN });
  for (const node of [palmL, palmR, thumbL, thumbR]) outlined(node, 2.2);
  const bellL = makeDumbbell(false);
  const bellR = makeDumbbell(true);
  const bellSingle = makeDumbbell(false);
  bellL.setAttribute("transform", "translate(0 9)");
  bellR.setAttribute("transform", "translate(0 9)");
  bellSingle.setAttribute("transform", "scale(1.45)");
  handL.append(thumbL, palmL, bellL);
  handR.append(thumbR, palmR, bellR);

  const head = el("g");
  const hairCap = el("path", {
    d: "M-38 0 C-46-16-46-38-22-46 C-8-54 14-52 28-42 C46-30 46-8 36 2 L28-8 C16-18-2-20-18-14 C-30-8-34-2-38 0Z",
    fill: HAIR,
  });
  outlined(hairCap, 2.4);
  const hairHi = el("ellipse", { cx: "-12", cy: "-34", rx: "12", ry: "7", fill: HAIR_HI, opacity: "0.8", stroke: "none" });
  const spikes = el("g");
  for (const d of [
    "M-30-34 L-38-56 L-16-38Z",
    "M-16-42 L-6-68 L8-42Z",
    "M6-40 L18-62 L26-36Z",
    "M22-30 L34-48 L36-26Z",
  ]) {
    const spike = el("path", { d, fill: HAIR });
    outlined(spike, 2.2);
    spikes.append(spike);
  }
  const earL = el("ellipse", { cx: "-40", cy: "6", rx: "9", ry: "12", fill: SKIN });
  const earR = el("ellipse", { cx: "40", cy: "6", rx: "9", ry: "12", fill: SKIN });
  outlined(earL, 2.2);
  outlined(earR, 2.2);
  const skull = el("circle", { r: String(METRICS.headR), fill: `url(#${uid}-skin)` });
  outlined(skull, 2.6);
  const skullHi = el("ellipse", { cx: "-14", cy: "-16", rx: "16", ry: "10", fill: WHITE, opacity: "0.38", stroke: "none" });
  const band = el("path", {
    d: "M-36-30 Q0-46 36-28 L34-18 Q0-34-34-20Z",
    fill: BAND,
  });
  outlined(band, 2.2);
  const bandHi = el("path", {
    d: "M-28-28 Q0-40 28-26",
    fill: "none",
    stroke: WHITE,
    "stroke-width": "2.4",
    "stroke-linecap": "round",
    opacity: "0.8",
  });
  const eyeL = makeEye();
  const eyeR = makeEye();
  const browL = el("path", { d: "M-13 1 Q-2-5 13 0", fill: "none", stroke: HAIR, "stroke-width": "4.4", "stroke-linecap": "round" });
  const browR = el("path", { d: "M-13 0 Q2-5 13 1", fill: "none", stroke: HAIR, "stroke-width": "4.4", "stroke-linecap": "round" });
  const nose = el("ellipse", { cx: "1", cy: "12", rx: "3.3", ry: "2.5", fill: SKIN_SHADE, stroke: "none" });
  const blushL = el("ellipse", { cx: "-22", cy: "16", rx: "6", ry: "3.6", fill: CHEEK, stroke: "none" });
  const blushR = el("ellipse", { cx: "22", cy: "16", rx: "6", ry: "3.6", fill: CHEEK, stroke: "none" });
  const mouth = el("path", { fill: "none", stroke: INK, "stroke-width": "3.3", "stroke-linecap": "round" });
  const cavity = el("ellipse", { cx: "0", fill: "#442433", stroke: "none" });
  const tongue = el("ellipse", { cx: "0", fill: "#ff8aa0", stroke: "none" });
  const teeth = el("rect", { x: "-8", width: "16", height: "5", rx: "2", fill: WHITE, stroke: "none" });
  const hatBack = el("g");
  const hatFront = el("g");
  head.append(
    hatBack, hairCap, hairHi, earL, earR, skull, skullHi, spikes, band, bandHi, hatFront,
    blushL, blushR, eyeL.group, eyeR.group, browL, browR, nose, cavity, tongue, teeth, mouth,
  );

  const sweat = [0, 1, 2].map(() => el("ellipse", { fill: "#d7f4ff", stroke: INK, "stroke-width": "1.2", rx: "4.2", ry: "6.2" }));
  const sparkles = Array.from({ length: 6 }, () => el("path", { d: starPath(8), fill: BAND, stroke: INK, "stroke-width": "1.2" }));
  const trails: Record<TrailName, SVGLineElement[]> = {
    lhand: [],
    rhand: [],
    lfoot: [],
    rfoot: [],
  };
  (Object.keys(trails) as TrailName[]).forEach((name) => {
    for (let i = 0; i < 6; i += 1) {
      const line = el("line", { stroke: i % 2 ? BAND : WHITE, "stroke-linecap": "round", opacity: "0" });
      trails[name].push(line);
    }
  });
  const dust = [0, 1, 2].map((i) => el("ellipse", {
    fill: "#fff6d8",
    opacity: "0",
    rx: String(8 + i * 3),
    ry: "4",
    stroke: "none",
  }));

  root.append(
    aura, cape,
    thighL, thighR, kneeL, kneeR, shinL, shinR, shoeL, shoeR,
    shorts, shortStripeL, shortStripeR, waist, shoulderL, shoulderR, torso, jerseyL, jerseyR, collar, emblem, neck,
    armL, armR, elbowL, elbowR, foreL, foreR, handL, handR,
    head, bellSingle,
    ...dust,
    ...sweat,
    ...sparkles,
    ...trails.lhand, ...trails.rhand, ...trails.lfoot, ...trails.rfoot,
  );
  const owner = parent.ownerSVGElement ?? parent;
  if (owner instanceof SVGSVGElement) owner.insertBefore(defs, owner.firstChild);
  else parent.append(defs);
  parent.append(...(withShadow ? [shadow] : []), root);

  let prop: PropKind = "none";
  const shirtStops = shirtGrad.querySelectorAll("stop");

  const setOutfit = (holiday: HolidayId) => {
    const outfit = OUTFITS[holiday];
    shirtStops[0]?.setAttribute("stop-color", outfit.shirtHi);
    shirtStops[1]?.setAttribute("stop-color", outfit.shirt);
    shirtStops[2]?.setAttribute("stop-color", outfit.shirtShade);
    shorts.setAttribute("fill", outfit.shorts);
    waist.setAttribute("fill", outfit.waist);
    jerseyL.setAttribute("fill", outfit.stripe);
    jerseyR.setAttribute("fill", outfit.stripe);
    shortStripeL.setAttribute("fill", outfit.stripe);
    shortStripeR.setAttribute("fill", outfit.stripe);
    collar.setAttribute("stroke", outfit.stripe);
    band.setAttribute("fill", outfit.band);
    cape.setAttribute("fill", outfit.cape);
    cape.setAttribute("stroke", outfit.capeIn);
    paintEmblem(emblem, outfit.emblem, outfit.emblemFill);
    for (const shoe of [shoeL, shoeR]) {
      shoe.querySelector("[data-part='body']")?.setAttribute("fill", outfit.shoe);
      shoe.querySelector("[data-part='heel']")?.setAttribute("fill", outfit.heel);
      shoe.querySelector("[data-part='sole']")?.setAttribute("fill", outfit.heel);
      shoe.querySelector("[data-part='stripe']")?.setAttribute("stroke", outfit.sole);
    }
    const wearsHat = outfit.hat !== "band";
    band.setAttribute("opacity", wearsHat ? "0" : "1");
    bandHi.setAttribute("opacity", wearsHat ? "0" : "0.8");
    spikes.setAttribute("opacity", wearsHat && outfit.hat !== "bunny" && outfit.hat !== "bat" ? "0" : "1");
    hatBack.replaceChildren();
    hatFront.replaceChildren();
    if (outfit.hat === "bunny") hatBack.append(bunnyEars());
    if (outfit.hat !== "band" && outfit.hat !== "bunny") hatFront.append(makeHat(outfit.hat));
    if (holiday === "july-fourth") {
      const star = el("path", { d: starPath(7), fill: WHITE, stroke: INK, "stroke-width": "1.4", "stroke-linejoin": "round" });
      star.setAttribute("transform", "translate(0 -32)");
      hatFront.append(star);
    }
    if (holiday === "valentines") {
      const heart = el("path", { d: "M0 5 C-7 0-6-6 0-2 C6-6 7 0 0 5Z", fill: WHITE, stroke: INK, "stroke-width": "1.3" });
      heart.setAttribute("transform", "translate(0 -32)");
      hatFront.append(heart);
    }
  };
  const history: Record<TrailName, Pt[]> = { lhand: [], rhand: [], lfoot: [], rfoot: [] };
  let prevY = 0;
  let prevTime = 0;
  let squash = 0;
  let wasAir = false;

  const update = (raw: Pose, time: number, origin: Pt): DrawnPose => {
    const dt = Math.min(0.05, Math.max(0.008, time - prevTime || 0.016));
    prevTime = time;
    const grounded = presentPose(raw);
    const vy = (grounded.y - prevY) / dt;
    prevY = grounded.y;
    if (wasAir && grounded.y > -14 && vy > 180) squash = 1;
    wasAir = grounded.y < -26;
    squash *= Math.exp(-dt * 8);
    const breathe = Math.sin(time * 2.7) * 0.012;
    const posed: Pose = {
      ...grounded,
      sx: grounded.sx * (1 - breathe * 0.45 + squash * 0.07),
      sy: grounded.sy * (1 + breathe - squash * 0.07),
    };
    const pts = poseToPoints(posed);
    const bulk = 0.92 + posed.armBulk * 0.12;

    root.setAttribute(
      "transform",
      `translate(${origin.x + posed.x} ${origin.y + posed.y + METRICS.footLine}) rotate(${posed.rot}) scale(${posed.sx} ${posed.sy}) translate(0 ${-METRICS.footLine})`,
    );

    if (withShadow) {
      const air = Math.max(0, -posed.y);
      shadow.setAttribute("cx", String(origin.x + posed.x));
      shadow.setAttribute("cy", String(origin.y + METRICS.footLine + 6));
      shadow.setAttribute("rx", String(Math.max(22, 64 - air * 0.16)));
      shadow.setAttribute("ry", String(Math.max(6, 13 - air * 0.035)));
      shadow.setAttribute("opacity", String(Math.max(0.06, 0.3 - air * 0.001)));
    }

    aura.setAttribute("cx", String(pts.chest.x));
    aura.setAttribute("cy", String(pts.chest.y));
    aura.setAttribute("rx", "128");
    aura.setAttribute("ry", "118");
    aura.setAttribute("opacity", String(Math.max(0, posed.aura)));

    cape.setAttribute("d", capePath(pts, time, posed.cape));
    cape.setAttribute("opacity", posed.cape < 0.02 ? "0" : "1");

    thighL.setAttribute("d", capsule(pts.lhip, pts.lknee, 16));
    thighR.setAttribute("d", capsule(pts.rhip, pts.rknee, 16));
    shinL.setAttribute("d", capsule(pts.lknee, pts.lfoot, 11.5));
    shinR.setAttribute("d", capsule(pts.rknee, pts.rfoot, 11.5));
    place(kneeL, pts.lknee, 12);
    place(kneeR, pts.rknee, 12);
    shoeL.setAttribute("transform", `translate(${pts.lfoot.x} ${pts.lfoot.y}) rotate(${pts.lshinAbs})`);
    shoeR.setAttribute("transform", `translate(${pts.rfoot.x} ${pts.rfoot.y}) rotate(${pts.rshinAbs})`);

    place(shoulderL, pts.lshoulder, 15);
    place(shoulderR, pts.rshoulder, 15);
    shorts.setAttribute("d", shortsPath(posed.torso));
    shortStripeL.setAttribute("d", shortsStripe(-1, posed.torso));
    shortStripeR.setAttribute("d", shortsStripe(1, posed.torso));
    waist.setAttribute("d", waistPath(posed.torso));
    torso.setAttribute("d", torsoPath(pts, posed.torso));
    jerseyL.setAttribute("d", jerseyStripe(-1, posed.torso));
    jerseyR.setAttribute("d", jerseyStripe(1, posed.torso));
    collar.setAttribute("d", collarPath(posed.torso));
    emblem.setAttribute("transform", `translate(${pts.chest.x} ${pts.chest.y + 10}) rotate(${posed.torso})`);
    neck.setAttribute("cx", String(pts.head.x));
    neck.setAttribute("cy", String(pts.head.y + METRICS.headR - 4));
    neck.setAttribute("rx", "12");
    neck.setAttribute("ry", "11");

    const lroot = toward(pts.lshoulder, pts.chest, 11);
    const rroot = toward(pts.rshoulder, pts.chest, 11);
    armL.setAttribute("d", capsule(lroot, pts.lelbow, 12.5 * bulk));
    armR.setAttribute("d", capsule(rroot, pts.relbow, 12.5 * bulk));
    foreL.setAttribute("d", capsule(pts.lelbow, pts.lhand, 11 * bulk));
    foreR.setAttribute("d", capsule(pts.relbow, pts.rhand, 11 * bulk));
    place(elbowL, pts.lelbow, 10.5 * bulk);
    place(elbowR, pts.relbow, 10.5 * bulk);
    handL.setAttribute("transform", `translate(${pts.lhand.x} ${pts.lhand.y}) rotate(${pts.lforeAbs})`);
    handR.setAttribute("transform", `translate(${pts.rhand.x} ${pts.rhand.y}) rotate(${pts.rforeAbs})`);
    const showPair = prop === "pair";
    const showSingle = prop === "single";
    bellL.setAttribute("opacity", showPair ? "1" : "0");
    bellR.setAttribute("opacity", showPair ? "1" : "0");
    bellSingle.setAttribute("opacity", showSingle ? "1" : "0");
    if (showSingle) {
      const x = (pts.lhand.x + pts.rhand.x) / 2;
      const y = (pts.lhand.y + pts.rhand.y) / 2 + 6;
      bellSingle.setAttribute("transform", `translate(${x} ${y}) scale(1.45)`);
    }
    thumbL.setAttribute("cx", "-9");
    thumbL.setAttribute("cy", "-7");
    thumbR.setAttribute("cx", "9");
    thumbR.setAttribute("cy", "-7");

    head.setAttribute("transform", `translate(${pts.head.x} ${pts.head.y}) rotate(${posed.head})`);
    spikes.setAttribute("transform", `rotate(${Math.sin(time * 3.4) * 2.4})`);

    const blinkWindow = time % 3.6;
    let blink = 1;
    if (blinkWindow > 3.38 && blinkWindow < 3.56) {
      const u = (blinkWindow - 3.38) / 0.18;
      blink = u < 0.5 ? 1 - u * 2 : (u - 0.5) * 2;
    }
    blink = Math.max(0.06, Math.min(1, blink));
    const openness = Math.max(0.08, posed.eye * blink);
    eyeL.place(-16, -2, openness, posed.look, posed.eye);
    eyeR.place(16, -2, openness, posed.look, posed.eye);
    browL.setAttribute("transform", `translate(-16 ${-22 - posed.brow * 3}) rotate(${-posed.brow * 18})`);
    browR.setAttribute("transform", `translate(16 ${-22 - posed.brow * 3}) rotate(${posed.brow * 18})`);
    const smile = Math.max(-1, Math.min(1, posed.smile));
    const open = Math.max(0, Math.min(1, posed.open));
    const mouthY = 20;
    const curve = smile * 11;
    mouth.setAttribute("d", `M-15 ${mouthY} Q0 ${mouthY + curve} 15 ${mouthY}`);
    const cavityH = Math.max(0.6, open * 13);
    cavity.setAttribute("cy", String(mouthY + 1 + cavityH * 0.45));
    cavity.setAttribute("rx", "11");
    cavity.setAttribute("ry", String(cavityH));
    cavity.setAttribute("opacity", String(Math.min(1, open * 1.5)));
    tongue.setAttribute("cy", String(mouthY + 2 + cavityH * 0.7));
    tongue.setAttribute("rx", "6");
    tongue.setAttribute("ry", String(Math.max(1.5, cavityH * 0.35)));
    tongue.setAttribute("opacity", String(open > 0.45 ? 0.9 : 0));
    teeth.setAttribute("y", String(mouthY + 0.5));
    teeth.setAttribute("opacity", String(open > 0.42 ? 0.95 : 0));
    const blush = 0.35 + Math.max(0, smile) * 0.35;
    blushL.setAttribute("opacity", String(blush));
    blushR.setAttribute("opacity", String(blush));

    sweat.forEach((drop, i) => {
      const u = (time * 0.85 + i * 0.33) % 1;
      const show = posed.sweat * (1 - u);
      drop.setAttribute("cx", String(pts.head.x + 34 + i * 7));
      drop.setAttribute("cy", String(pts.head.y - 8 + u * 58));
      drop.setAttribute("opacity", String(Math.max(0, show)));
    });

    sparkles.forEach((spark, i) => {
      const ang = time * 1.8 + (i * Math.PI * 2) / sparkles.length;
      const rad = 78 + Math.sin(time * 3 + i) * 10;
      const x = pts.chest.x + Math.cos(ang) * rad * 1.15;
      const y = pts.chest.y + Math.sin(ang) * rad * 0.72;
      const tw = 0.45 + Math.abs(Math.sin(time * 4 + i)) * 0.55;
      spark.setAttribute("transform", `translate(${x} ${y}) rotate(${time * 40 + i * 20}) scale(${0.55 + tw * 0.35})`);
      spark.setAttribute("opacity", String(posed.aura * tw));
    });

    const limbs: [TrailName, Pt][] = [
      ["lhand", pts.lhand],
      ["rhand", pts.rhand],
      ["lfoot", pts.lfoot],
      ["rfoot", pts.rfoot],
    ];
    for (const [name, point] of limbs) {
      const prev = history[name][history[name].length - 1];
      const speed = prev ? Math.hypot(point.x - prev.x, point.y - prev.y) : 0;
      if (!withTrails || speed > 90) history[name] = [];
      else if (speed > 7 || posed.motion > 0.55) history[name].push({ ...point });
      else if (history[name].length) history[name].shift();
      if (history[name].length > 7) history[name].shift();
      const samples = history[name];
      trails[name].forEach((line, i) => {
        const a = samples[samples.length - 1 - i];
        const b = samples[samples.length - 2 - i];
        if (!a || !b) {
          line.setAttribute("opacity", "0");
          return;
        }
        line.setAttribute("x1", String(a.x));
        line.setAttribute("y1", String(a.y));
        line.setAttribute("x2", String(b.x));
        line.setAttribute("y2", String(b.y));
        line.setAttribute("stroke-width", String(7 - i));
        line.setAttribute("opacity", String(Math.max(0, 0.55 - i * 0.08) * Math.min(1, posed.motion + 0.35)));
      });
    }

    dust.forEach((puff, i) => {
      const show = Math.max(squash * 0.7, posed.motion > 0.75 && posed.y > -18 ? 0.45 : 0);
      const side = i === 2 ? 0 : i === 0 ? -1 : 1;
      puff.setAttribute("cx", String((side * (20 + i * 8)) + Math.sin(time * 10 + i) * 4));
      puff.setAttribute("cy", String(METRICS.footLine + 2));
      puff.setAttribute("opacity", String(show * (0.4 + 0.2 * i)));
    });

    return { pose: posed, points: pts };
  };

  setOutfit("christmas");

  return {
    update,
    setProp(next) {
      prop = next;
    },
    setOutfit,
    destroy() {
      defs.remove();
      shadow.remove();
      root.remove();
    },
  };
}

function makeDumbbell(swap: boolean): SVGGElement {
  const g = el("g", { "aria-hidden": "true" });
  const bar = el("rect", {
    x: "-16",
    y: "-4",
    width: "32",
    height: "8",
    rx: "4",
    fill: WHITE,
  });
  outlined(bar, 2.2);
  const left = el("circle", { cx: "-16", cy: "0", r: "11", fill: swap ? "#ff5d78" : BAND });
  const right = el("circle", { cx: "16", cy: "0", r: "11", fill: swap ? BAND : "#ff5d78" });
  outlined(left, 2);
  outlined(right, 2);
  const shineL = el("circle", { cx: "-19", cy: "-3.2", r: "2.6", fill: WHITE, opacity: "0.85", stroke: "none" });
  const shineR = el("circle", { cx: "13", cy: "-3.2", r: "2.6", fill: WHITE, opacity: "0.85", stroke: "none" });
  g.append(bar, left, right, shineL, shineR);
  g.setAttribute("opacity", "0");
  return g;
}

function place(node: SVGCircleElement, p: Pt, r: number): void {
  node.setAttribute("cx", String(p.x));
  node.setAttribute("cy", String(p.y));
  node.setAttribute("r", String(r));
}

function paintShoe(group: SVGGElement): void {
  const sock = el("path", {
    d: "M-11-14 H11 V-1 H-11 Z",
    fill: WHITE,
    "data-part": "sock",
  });
  outlined(sock, 2.2);
  const sole = el("path", {
    d: "M-16 8 C-18 18-8 22 6 22 H16 C24 20 24 12 18 8 Z",
    fill: SHOE_NAVY,
    "data-part": "sole",
  });
  outlined(sole, 2.2);
  const body = el("path", {
    d: "M-15-4 C-18 6-14 14-2 16 H12 C22 14 22 6 16-2 C10-10 2-10-15-4Z",
    fill: SHOE,
    "data-part": "body",
  });
  outlined(body, 2.3);
  const heel = el("path", {
    d: "M-15-4 C-10-8-6-6-4 2 C-10 6-14 4-15-4Z",
    fill: SHOE_NAVY,
    "data-part": "heel",
  });
  outlined(heel, 2);
  const stripe = el("path", {
    d: "M-2 1 H12",
    fill: "none",
    stroke: SOLE,
    "stroke-width": "3.4",
    "stroke-linecap": "round",
    "data-part": "stripe",
  });
  const toe = el("ellipse", { cx: "12", cy: "3", rx: "6.5", ry: "5", fill: WHITE, "data-part": "toe" });
  outlined(toe, 1.8);
  group.append(sock, sole, body, heel, stripe, toe);
}

function torsoPath(pts: BodyPoints, rot: number): string {
  const ls = { x: pts.lshoulder.x - 7, y: pts.lshoulder.y + 3 };
  const rs = { x: pts.rshoulder.x + 7, y: pts.rshoulder.y + 3 };
  const hemL = rotPoint(-30, 14, rot);
  const hemR = rotPoint(30, 14, rot);
  const hem = rotPoint(0, 22, rot);
  const neck = rotPoint(0, METRICS.shoulderY + 4, rot);
  return [
    `M${ls.x} ${ls.y}`,
    `Q${neck.x} ${neck.y - 18} ${rs.x} ${rs.y}`,
    `Q${rs.x + 8} ${(rs.y + hemR.y) / 2} ${hemR.x} ${hemR.y}`,
    `Q${hem.x} ${hem.y + 6} ${hemL.x} ${hemL.y}`,
    `Q${ls.x - 8} ${(ls.y + hemL.y) / 2} ${ls.x} ${ls.y} Z`,
  ].join(" ");
}

function jerseyStripe(side: number, rot: number): string {
  const a = rotPoint(side * 15, -44, rot);
  const b = rotPoint(side * 18, 8, rot);
  const c = rotPoint(side * 24, 6, rot);
  const d = rotPoint(side * 21, -42, rot);
  return `M${a.x} ${a.y} L${b.x} ${b.y} L${c.x} ${c.y} L${d.x} ${d.y} Z`;
}

function collarPath(rot: number): string {
  const l = rotPoint(-16, -64, rot);
  const m = rotPoint(0, -48, rot);
  const r = rotPoint(16, -64, rot);
  return `M${l.x} ${l.y} Q${m.x} ${m.y} ${r.x} ${r.y}`;
}

function shortsStripe(side: number, rot: number): string {
  const a = rotPoint(side * 16, 8, rot);
  const b = rotPoint(side * 14, 34, rot);
  const c = rotPoint(side * 20, 32, rot);
  const d = rotPoint(side * 22, 10, rot);
  return `M${a.x} ${a.y} L${b.x} ${b.y} L${c.x} ${c.y} L${d.x} ${d.y} Z`;
}

function shortsPath(rot: number): string {
  const l = rotPoint(-36, 2, rot);
  const r = rotPoint(36, 2, rot);
  const top = rotPoint(0, -10, rot);
  const ll = rotPoint(-24, 40, rot);
  const rr = rotPoint(24, 40, rot);
  const c = rotPoint(0, 26, rot);
  return [
    `M${l.x} ${l.y}`,
    `Q${top.x} ${top.y - 6} ${r.x} ${r.y}`,
    `Q${rr.x + 8} ${rr.y - 8} ${rr.x} ${rr.y}`,
    `Q${c.x} ${c.y + 10} ${ll.x} ${ll.y}`,
    `Q${l.x - 10} ${l.y + 16} ${l.x} ${l.y} Z`,
  ].join(" ");
}

function waistPath(rot: number): string {
  const l = rotPoint(-32, 0, rot);
  const r = rotPoint(32, 0, rot);
  const b = rotPoint(0, 8, rot);
  return `M${l.x} ${l.y} Q${b.x} ${b.y - 16} ${r.x} ${r.y} Q${b.x} ${b.y + 4} ${l.x} ${l.y} Z`;
}

function toward(from: Pt, to: Pt, dist: number): Pt {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  return { x: from.x + (dx / len) * dist, y: from.y + (dy / len) * dist };
}

function rotPoint(x: number, y: number, deg: number): Pt {
  const a = (deg * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return { x: x * c - y * s, y: x * s + y * c };
}

function capePath(pts: BodyPoints, time: number, amount: number): string {
  if (amount <= 0.02) return "";
  const len = 36 + amount * 78;
  const flare = 18 + amount * 34;
  const wave = Math.sin(time * 5.5) * 14 * amount;
  const wave2 = Math.cos(time * 3.6) * 12 * amount;
  const ls = pts.lshoulder;
  const rs = pts.rshoulder;
  const bl = { x: ls.x - flare + wave, y: ls.y + len };
  const br = { x: rs.x + flare + wave2, y: rs.y + len };
  const mid = { x: (ls.x + rs.x) / 2 + wave2, y: Math.max(ls.y, rs.y) + len + 16 + wave * 0.4 };
  return `M${ls.x} ${ls.y} Q${ls.x - flare * 0.7} ${ls.y + len * 0.55} ${bl.x} ${bl.y} Q${mid.x} ${mid.y} ${br.x} ${br.y} Q${rs.x + flare * 0.6} ${rs.y + len * 0.45} ${rs.x} ${rs.y} Z`;
}

function makeEye(): { group: SVGGElement; place: (x: number, y: number, open: number, look: number, widen: number) => void } {
  const group = el("g");
  const sclera = el("ellipse", { rx: "13.5", ry: "15.5", fill: WHITE });
  outlined(sclera, 2);
  const iris = el("circle", { r: "7.4", fill: "#3558d6" });
  const pupil = el("circle", { r: "3.5", fill: "#1c2340" });
  const shine = el("circle", { r: "2.8", fill: WHITE, stroke: "none" });
  const shine2 = el("circle", { r: "1.3", fill: WHITE, stroke: "none" });
  const shut = el("path", {
    d: "M-13 0 Q0 5 13 0",
    fill: "none",
    stroke: INK,
    "stroke-width": "3",
    "stroke-linecap": "round",
    opacity: "0",
  });
  group.append(sclera, iris, pupil, shine, shine2, shut);
  return {
    group,
    place(x, y, open, look, widen) {
      const scaleY = Math.max(0.08, open);
      const scaleX = 0.94 + Math.min(widen, 1.45) * 0.08;
      group.setAttribute("transform", `translate(${x} ${y}) scale(${scaleX} ${scaleY})`);
      shut.setAttribute("opacity", open < 0.22 ? "1" : "0");
      const lookX = Math.max(-4.2, Math.min(4.2, look * 3.2));
      iris.setAttribute("cx", String(lookX));
      iris.setAttribute("cy", "1.5");
      pupil.setAttribute("cx", String(lookX + 0.4));
      pupil.setAttribute("cy", "2");
      shine.setAttribute("cx", String(lookX - 3));
      shine.setAttribute("cy", "-3.2");
      shine2.setAttribute("cx", String(lookX + 2.4));
      shine2.setAttribute("cy", "3.4");
    },
  };
}

type HatKind = "band" | "santa" | "party" | "bunny" | "leprechaun" | "pilgrim" | "bat";
type EmblemKind = "star" | "tree" | "heart" | "shamrock" | "egg" | "leaf" | "pumpkin" | "spark";

type Outfit = {
  shirtHi: string;
  shirt: string;
  shirtShade: string;
  shorts: string;
  waist: string;
  stripe: string;
  band: string;
  sole: string;
  shoe: string;
  heel: string;
  emblem: EmblemKind;
  emblemFill: string;
  hat: HatKind;
  cape: string;
  capeIn: string;
};

const OUTFITS: Record<HolidayId, Outfit> = {
  christmas: {
    shirtHi: "#ff8a8a", shirt: "#e23b4a", shirtShade: "#b42338",
    shorts: "#1f8a4c", waist: "#146338", stripe: WHITE,
    band: "#e23b4a", sole: "#1f8a4c", shoe: "#fffdf8", heel: "#1f8a4c",
    emblem: "tree", emblemFill: "#1f8a4c", hat: "santa",
    cape: "#e23b4a", capeIn: "#b42338",
  },
  halloween: {
    shirtHi: "#ffb15a", shirt: "#ff8a1f", shirtShade: "#e06a00",
    shorts: "#6d3cc9", waist: "#4c2494", stripe: "#ffe08a",
    band: "#6d3cc9", sole: "#6d3cc9", shoe: "#fff6e8", heel: "#4c2494",
    emblem: "pumpkin", emblemFill: "#ffe08a", hat: "bat",
    cape: "#6d3cc9", capeIn: "#4c2494",
  },
  thanksgiving: {
    shirtHi: "#f0b15a", shirt: "#d9782c", shirtShade: "#a85418",
    shorts: "#8a4b28", waist: "#5c3018", stripe: "#ffe7b0",
    band: "#e0a100", sole: "#c9842a", shoe: "#fff6e4", heel: "#8a4b28",
    emblem: "leaf", emblemFill: "#ffe08a", hat: "pilgrim",
    cape: "#d9782c", capeIn: "#a85418",
  },
  "new-year": {
    shirtHi: "#6d7cff", shirt: "#243a8a", shirtShade: "#16245c",
    shorts: "#1b2a62", waist: "#10183c", stripe: "#ffd447",
    band: "#ffd447", sole: "#ffd447", shoe: "#fffdf8", heel: "#243a8a",
    emblem: "spark", emblemFill: "#ffd447", hat: "party",
    cape: "#ffd447", capeIn: "#d4a017",
  },
  valentines: {
    shirtHi: "#ff9ab0", shirt: "#ff4d78", shirtShade: "#d62855",
    shorts: "#ff7aa2", waist: "#c43d68", stripe: WHITE,
    band: "#ff4d78", sole: "#ff4d78", shoe: "#fff7fa", heel: "#d62855",
    emblem: "heart", emblemFill: WHITE, hat: "band",
    cape: "#ff4d78", capeIn: "#d62855",
  },
  "st-patrick": {
    shirtHi: "#7ddea0", shirt: "#1fad57", shirtShade: "#147a3c",
    shorts: "#148a45", waist: "#0e6230", stripe: "#ffe08a",
    band: "#1fad57", sole: "#e0a100", shoe: "#f4fff6", heel: "#147a3c",
    emblem: "shamrock", emblemFill: "#d8ffe4", hat: "leprechaun",
    cape: "#1fad57", capeIn: "#147a3c",
  },
  easter: {
    shirtHi: "#f7d6ff", shirt: "#c9a6f2", shirtShade: "#9b74d4",
    shorts: "#9fe0c8", waist: "#6cbc9e", stripe: WHITE,
    band: "#f4b6d2", sole: "#f4b6d2", shoe: "#fffdf8", heel: "#9b74d4",
    emblem: "egg", emblemFill: "#fff4b0", hat: "bunny",
    cape: "#f4b6d2", capeIn: "#d484a8",
  },
  "july-fourth": {
    shirtHi: "#6ea8ff", shirt: "#2457c5", shirtShade: "#163a8a",
    shorts: "#e23b4a", waist: "#a32032", stripe: WHITE,
    band: "#2457c5", sole: "#e23b4a", shoe: "#fffdf8", heel: "#2457c5",
    emblem: "star", emblemFill: WHITE, hat: "band",
    cape: "#e23b4a", capeIn: "#a32032",
  },
};

function paintEmblem(group: SVGGElement, kind: EmblemKind, fill: string): void {
  group.replaceChildren();
  const mark = (node: SVGElement) => {
    node.setAttribute("fill", fill);
    node.setAttribute("stroke", INK);
    node.setAttribute("stroke-width", "1.5");
    node.setAttribute("stroke-linejoin", "round");
    group.append(node);
  };
  if (kind === "star" || kind === "spark") {
    mark(el("path", { d: starPath(kind === "spark" ? 10 : 9) }));
    return;
  }
  if (kind === "heart") {
    mark(el("path", { d: "M0 7 C-9 1-8-7 0-3 C8-7 9 1 0 7Z" }));
    return;
  }
  if (kind === "tree") {
    mark(el("path", { d: "M0-10 L8 1 H3 V8 H-3 V1 H-8Z" }));
    return;
  }
  if (kind === "leaf") {
    mark(el("path", { d: "M0 9 C-8 4-8-6 0-10 C8-6 8 4 0 9Z" }));
    group.append(el("path", { d: "M0 8 V-6", fill: "none", stroke: INK, "stroke-width": "1.4" }));
    return;
  }
  if (kind === "egg") {
    mark(el("ellipse", { rx: "7", ry: "9" }));
    group.append(el("path", { d: "M-5-1 Q0 2 5-1", fill: "none", stroke: "#ff8ab0", "stroke-width": "1.6" }));
    return;
  }
  if (kind === "pumpkin") {
    mark(el("ellipse", { rx: "9", ry: "7.5" }));
    group.append(el("rect", { x: "-1.6", y: "-11", width: "3.2", height: "4", rx: "1", fill: "#3e8f45", stroke: INK, "stroke-width": "1.2" }));
    return;
  }
  mark(el("circle", { cx: "-4.2", cy: "-2.2", r: "4.1" }));
  mark(el("circle", { cx: "4.2", cy: "-2.2", r: "4.1" }));
  mark(el("circle", { cx: "0", cy: "3.4", r: "4.1" }));
}

function bunnyEars(): SVGGElement {
  const g = el("g");
  for (const side of [-1, 1]) {
    const ear = el("ellipse", {
      cx: String(side * 16), cy: "-58", rx: "11", ry: "28",
      fill: WHITE, transform: `rotate(${side * 16} ${side * 16} -40)`,
    });
    outlined(ear, 2.2);
    const inner = el("ellipse", {
      cx: String(side * 16), cy: "-58", rx: "5.5", ry: "18",
      fill: "#ffb6d0", stroke: "none", transform: `rotate(${side * 16} ${side * 16} -40)`,
    });
    g.append(ear, inner);
  }
  return g;
}

function makeHat(kind: Exclude<HatKind, "band" | "bunny">): SVGGElement {
  const g = el("g");
  if (kind === "santa") {
    const cap = el("path", { d: "M-34-28 Q-8-78 28-46 Q8-40-6-30 Q-18-24-34-28Z", fill: "#e23b4a" });
    outlined(cap, 2.2);
    const brim = el("path", { d: "M-40-28 Q0-44 40-26 Q0-14-40-28Z", fill: WHITE });
    outlined(brim, 2.2);
    const pom = el("circle", { cx: "30", cy: "-48", r: "9", fill: WHITE });
    outlined(pom, 2);
    g.append(cap, brim, pom);
    return g;
  }
  if (kind === "party") {
    const cone = el("path", { d: "M-18-30 L2-86 L22-28 Z", fill: "#ffd447" });
    outlined(cone, 2.2);
    g.append(cone);
    g.append(el("path", { d: "M-10-46 L14-42", fill: "none", stroke: "#ff5d78", "stroke-width": "4", "stroke-linecap": "round" }));
    g.append(el("path", { d: "M-4-62 L10-58", fill: "none", stroke: "#4dabf7", "stroke-width": "4", "stroke-linecap": "round" }));
    const pom = el("circle", { cx: "2", cy: "-88", r: "7", fill: "#ff5d78" });
    outlined(pom, 2);
    g.append(pom);
    return g;
  }
  if (kind === "leprechaun") {
    const brim = el("ellipse", { cx: "0", cy: "-30", rx: "40", ry: "8", fill: "#1fad57" });
    outlined(brim, 2.2);
    const crown = el("path", { d: "M-22-30 V-62 Q0-70 22-62 V-30 Z", fill: "#178a45" });
    outlined(crown, 2.2);
    const buckle = el("rect", { x: "-8", y: "-42", width: "16", height: "10", rx: "2", fill: "#ffd447" });
    outlined(buckle, 1.6);
    g.append(brim, crown, buckle);
    return g;
  }
  if (kind === "pilgrim") {
    const brim = el("ellipse", { cx: "0", cy: "-28", rx: "42", ry: "8", fill: "#2a2430" });
    outlined(brim, 2.2);
    const crown = el("path", { d: "M-20-28 V-58 Q0-66 20-58 V-28 Z", fill: "#3a3144" });
    outlined(crown, 2.2);
    const buckle = el("rect", { x: "-8", y: "-40", width: "16", height: "10", rx: "2", fill: "#ffd447" });
    outlined(buckle, 1.6);
    g.append(brim, crown, buckle);
    return g;
  }
  const bandArc = el("path", { d: "M-34-28 Q0-46 34-26", fill: "none", stroke: "#6d3cc9", "stroke-width": "7", "stroke-linecap": "round" });
  const wingL = el("path", { d: "M-8-40 Q-28-62-40-36 Q-24-42-18-30Z", fill: "#6d3cc9" });
  const wingR = el("path", { d: "M8-40 Q28-62 40-36 Q24-42 18-30Z", fill: "#6d3cc9" });
  outlined(wingL, 2);
  outlined(wingR, 2);
  g.append(bandArc, wingL, wingR);
  return g;
}
