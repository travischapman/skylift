import { Sfx } from "./audio";
import { mountRig, type Rig } from "./character";
import type { HolidayId } from "./holidays";
import { sampleChoreo } from "./finaleTimeline";
import { ikArm, localToWorld, METRICS, type Pose, type Pt } from "./pose";

const NS = "http://www.w3.org/2000/svg";

function el<K extends keyof SVGElementTagNameMap>(name: K, attrs: Record<string, string> = {}): SVGElementTagNameMap[K] {
  const node = document.createElementNS(NS, name);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixHex(a: string, b: string, t: number): string {
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  const r = Math.round(mix(ar, br, t));
  const g = Math.round(mix(ag, bg, t));
  const bl = Math.round(mix(ab, bb, t));
  return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${bl.toString(16).padStart(2, "0")}`;
}

const CONFETTI = ["#ffd447", "#ff5d78", "#4dabf7", "#7dce6a", "#fffdf8", "#b197fc", "#ff9f43"];

type Bit = {
  node: SVGElement;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  life: number;
  max: number;
  spin: number;
};

type Cloud = { g: SVGGElement; x: number; y: number; s: number; smile: boolean };

export type FinaleScene = {
  update: (dt: number) => void;
  reset: () => void;
  destroy: () => void;
  get badge(): boolean;
};

export function mountFinale(
  host: HTMLElement,
  audio: Sfx,
  hooks: { onBadge: (show: boolean) => void; onBoost: () => void },
  reduced: boolean,
  holiday: HolidayId = "christmas",
): FinaleScene {
  const svg = el("svg", { class: "finale-svg" });
  svg.setAttribute("preserveAspectRatio", "xMidYMid slice");
  const defs = el("defs");
  const skyGrad = el("linearGradient", { id: "finale-sky", x1: "0", y1: "0", x2: "0", y2: "1" });
  const skyStops = [0, 1, 2, 3].map((i) => el("stop", { offset: ["0%", "42%", "72%", "100%"][i] }));
  skyGrad.append(...skyStops);
  const sunGrad = el("radialGradient", { id: "finale-sun", cx: "35%", cy: "35%", r: "70%" });
  sunGrad.append(el("stop", { offset: "0%", "stop-color": "#fff7d0" }));
  sunGrad.append(el("stop", { offset: "55%", "stop-color": "#ffd447" }));
  sunGrad.append(el("stop", { offset: "100%", "stop-color": "#ffb703" }));
  const metal = el("linearGradient", { id: "finale-metal", x1: "0", y1: "0", x2: "0", y2: "1" });
  metal.append(el("stop", { offset: "0%", "stop-color": "#fff6d4" }));
  metal.append(el("stop", { offset: "45%", "stop-color": "#f0c14d" }));
  metal.append(el("stop", { offset: "100%", "stop-color": "#d0892c" }));
  defs.append(skyGrad, sunGrad, metal);

  const sky = el("rect", { fill: "url(#finale-sky)" });
  const beamGroup = el("g", { opacity: "0" });
  for (let i = 0; i < 10; i += 1) {
    const ray = el("polygon", { points: "-16,0 16,0 4,-280 -4,-280", fill: "#fff4c4", opacity: "0.28" });
    ray.setAttribute("transform", `rotate(${i * 36})`);
    beamGroup.append(ray);
  }
  const screenStars = Array.from({ length: 28 }, () => {
    const star = el("circle", { r: String(1.2 + Math.random() * 1.8), fill: "#fffdf8" });
    star.dataset.x = String(Math.random());
    star.dataset.y = String(Math.random() * 0.72);
    star.dataset.p = String(Math.random() * Math.PI * 2);
    return star;
  });
  const screenStarLayer = el("g");
  screenStarLayer.append(...screenStars);

  const world = el("g");
  const hill = el("ellipse", { cx: "0", cy: "70", rx: "460", ry: "110", fill: "#7dce62" });
  const hill2 = el("ellipse", { cx: "-40", cy: "46", rx: "240", ry: "64", fill: "#b6ee86" });
  const flowers = el("g");
  [-180, -90, 120, 200].forEach((x, i) => {
    const g = el("g", { transform: `translate(${x} 18)` });
    g.append(el("path", { d: "M0 0 V-28", stroke: "#3e8f45", "stroke-width": "3", "stroke-linecap": "round" }));
    g.append(el("circle", { cy: "-32", r: "7", fill: ["#ff5d78", "#ffd447", "#b197fc", "#fffdf8"][i] }));
    g.append(el("circle", { cy: "-32", r: "2.4", fill: "#ffb703" }));
    flowers.append(g);
  });

  const rainbow = el("g", { fill: "none", "stroke-linecap": "round", opacity: "0.9" });
  const bowColors = ["#ff5d78", "#ff9f43", "#ffd447", "#7dce6a", "#4dabf7"];
  bowColors.forEach((color, i) => {
    const r = 210 - i * 14;
    rainbow.append(el("path", {
      d: arcPath(0, -560, r, 206, 334),
      stroke: color,
      "stroke-width": "10",
    }));
  });

  const clouds: Cloud[] = [
    { x: -150, y: -200, s: 1, smile: false },
    { x: 170, y: -320, s: 0.82, smile: false },
    { x: -20, y: -480, s: 1.18, smile: true },
    { x: 160, y: -680, s: 0.9, smile: false },
    { x: -180, y: -860, s: 1.05, smile: false },
    { x: 30, y: -1040, s: 0.78, smile: true },
    { x: -70, y: -1240, s: 1.12, smile: false },
  ].map((spec) => {
    const g = cloudGraphic(spec.smile);
    return { g, ...spec };
  });

  const sun = el("g");
  sun.append(el("circle", { r: "78", fill: "url(#finale-sun)", stroke: "#2a3550", "stroke-width": "3" }));
  sun.append(el("circle", { cx: "-22", cy: "-8", r: "6", fill: "#2a3550" }));
  sun.append(el("circle", { cx: "22", cy: "-8", r: "6", fill: "#2a3550" }));
  const sunSmile = el("path", { d: "M-26 14 Q0 36 26 14", fill: "none", stroke: "#2a3550", "stroke-width": "4", "stroke-linecap": "round" });
  sun.append(sunSmile);

  const starField = Array.from({ length: 36 }, () => {
    const star = el("path", { d: starPath(4 + Math.random() * 4), fill: "#fff6d0" });
    star.dataset.x = String(-220 + Math.random() * 440);
    star.dataset.y = String(-700 - Math.random() * 700);
    star.dataset.p = String(Math.random() * 6);
    return star;
  });

  const rack = el("g");
  [-78, 78].forEach((x) => {
    rack.append(el("rect", { x: String(x - 8), y: "-96", width: "16", height: "96", rx: "6", fill: "#3d4b6e", stroke: "#2a3550", "stroke-width": "2.5" }));
    rack.append(el("rect", { x: String(x - 22), y: "-8", width: "44", height: "12", rx: "5", fill: "#2a3550" }));
    rack.append(el("circle", { cx: String(x), cy: "-104", r: "8", fill: "#ffd447", stroke: "#2a3550", "stroke-width": "2" }));
  });

  const shadow = el("ellipse", { fill: "#24324b", opacity: "0.28" });
  const ribbon = el("polyline", {
    fill: "none",
    stroke: "#fff4c4",
    "stroke-width": "10",
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
    opacity: "0.7",
  });
  const bar = buildBar();
  const actor = el("g");
  const fx = el("g");
  const speed = Array.from({ length: 14 }, () => el("line", {
    stroke: "#fffdf8",
    "stroke-width": "4",
    "stroke-linecap": "round",
    opacity: "0",
  }));
  fx.append(...speed);

  world.append(
    hill, hill2, flowers, rainbow,
    ...clouds.map((c) => c.g),
    sun,
    ...starField,
    rack,
    shadow,
    ribbon,
    bar,
    actor,
  );
  svg.append(defs, sky, beamGroup, screenStarLayer, world, fx);
  host.append(svg);

  const rig: Rig = mountRig(actor, { shadow: false });
  rig.setOutfit(holiday);
  paintHolidayGround(holiday, hill, hill2, flowers);

  const bits: Bit[] = [];
  let time = 0;
  let boostY = 0;
  let boostV = 0;
  let cam = 0;
  let camReady = false;
  let badge = false;
  let rumbling = false;
  let fanfarePlayed = false;
  let w = 390;
  let h = 844;
  const origin = { x: 0, y: -METRICS.footLine };
  const barTrail: Pt[] = [];

  const measure = (): void => {
    const rect = host.getBoundingClientRect();
    w = Math.max(320, rect.width);
    h = Math.max(520, rect.height);
    svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
    sky.setAttribute("width", String(w));
    sky.setAttribute("height", String(h));
    screenStars.forEach((star) => {
      star.setAttribute("cx", String(Number(star.dataset.x) * w));
      star.setAttribute("cy", String(Number(star.dataset.y) * h));
    });
  };
  measure();
  const observer = new ResizeObserver(measure);
  observer.observe(host);

  const onPointer = (event: PointerEvent): void => {
    if (event.target instanceof Element && event.target.closest("button")) return;
    boostV -= 560;
    audio.unlock();
    audio.pop();
    const point = clientToSvg(svg, event.clientX, event.clientY);
    burst(point.x, point.y, 16, true);
    hooks.onBoost();
  };
  svg.addEventListener("pointerdown", onPointer);

  function update(dt: number): void {
    time += dt;
    const frameDt = Math.min(dt, 0.05);
    const choreo = sampleChoreo(time);
    let raw: Pose = { ...choreo.pose, sweat: choreo.sweat };
    if (choreo.grip) {
      const left = ikArm("l", raw, choreo.grip.l);
      const right = ikArm("r", raw, choreo.grip.r);
      raw = { ...raw, lua: left.upper, lfa: left.fore, rua: right.upper, rfa: right.fore };
    }
    const shake = choreo.shake * (reduced ? 0.25 : 1);
    raw = {
      ...raw,
      y: raw.y + choreo.altitude + boostY,
      rot: raw.rot + Math.sin(time * 46) * shake * 1.15,
      x: raw.x + Math.sin(time * 61) * shake * 1.7,
    };

    boostV += -boostY * 5.5 * frameDt;
    boostV *= Math.exp(-2.4 * frameDt);
    boostY = clamp(boostY + boostV * frameDt, -280, 50);

    const stage = clamp(Math.min(w / 430, h / 780), 0.84, 1.16);
    raw = { ...raw, sx: raw.sx * stage, sy: raw.sy * stage };
    const drawn = rig.update(raw, time, origin);
    const leftHand = localToWorld(drawn.points.lhand, drawn.pose, origin);
    const rightHand = localToWorld(drawn.points.rhand, drawn.pose, origin);
    const gripY = choreo.grip ? (leftHand.y + rightHand.y) / 2 : -74;
    const barX = choreo.grip ? (leftHand.x + rightHand.x) / 2 : 0;
    const barY = gripY;
    const barScale = stage * clamp((w - 36) / 360, 0.82, 1.08);
    bar.setAttribute("transform", `translate(${barX} ${barY}) scale(${barScale})`);
    ribbon.setAttribute("points", barTrail.map((p) => `${p.x},${p.y}`).join(" "));
    ribbon.setAttribute("opacity", time > 4 ? "0.75" : "0");
    const glow = bar.querySelector(".bar-glow");
    if (glow) glow.setAttribute("opacity", String(0.25 + choreo.barGlow * 0.55));

    barTrail.push({ x: barX, y: barY });
    if (barTrail.length > 8) barTrail.shift();

    const footScreenTarget = mix(h * 0.72, h * 0.56, choreo.follow);
    const targetCam = footScreenTarget - drawn.pose.y;
    if (!camReady) {
      cam = targetCam;
      camReady = true;
    } else {
      const followEase = 1 - Math.exp(-frameDt * (choreo.follow > 0.4 ? 3.2 : 6));
      cam += (targetCam - cam) * followEase;
    }
    world.setAttribute("transform", `translate(${w / 2} ${cam})`);

    const air = Math.max(0, -drawn.pose.y);
    shadow.setAttribute("cx", String(origin.x + drawn.pose.x));
    shadow.setAttribute("cy", String(origin.y + METRICS.footLine + 8));
    shadow.setAttribute("rx", String(Math.max(24, (72 - air * 0.05) * stage)));
    shadow.setAttribute("ry", String(Math.max(7, 14 * stage)));
    shadow.setAttribute("opacity", String(Math.max(0.05, 0.28 - air * 0.0004)));

    paintSky(choreo.sky);
    const sunWorld = { x: 16, y: -1100 };
    const sunScreenY = cam + sunWorld.y;
    sun.setAttribute("transform", `translate(${sunWorld.x} ${sunWorld.y}) scale(${1 + Math.sin(time * 2) * 0.03})`);
    sunSmile.setAttribute("d", choreo.sky > 0.55 ? "M-28 10 Q0 42 28 10" : "M-26 14 Q0 34 26 14");
    beamGroup.setAttribute("transform", `translate(${w / 2 + sunWorld.x} ${sunScreenY}) rotate(${time * 8})`);
    beamGroup.setAttribute("opacity", String(choreo.sky * 0.55));
    screenStars.forEach((star) => {
      const tw = 0.35 + Math.abs(Math.sin(time * 2.5 + Number(star.dataset.p))) * 0.65;
      star.setAttribute("opacity", String(choreo.sky * tw));
    });
    starField.forEach((star) => {
      const tw = 0.4 + Math.abs(Math.sin(time * 3 + Number(star.dataset.p))) * 0.6;
      star.setAttribute("transform", `translate(${star.dataset.x} ${star.dataset.y}) rotate(${time * 20})`);
      star.setAttribute("opacity", String(tw));
    });

    clouds.forEach((cloud) => {
      const dist = Math.hypot(cloud.x - barX, cloud.y - barY);
      const bump = dist < 140 ? 1 - (1 - dist / 140) * 0.22 : 1;
      const drift = Math.sin(time * 0.7 + cloud.x) * 8;
      cloud.g.setAttribute("transform", `translate(${cloud.x + drift} ${cloud.y}) scale(${cloud.s * bump} ${cloud.s * (2 - bump)})`);
    });

    const chest = localToWorld(drawn.points.chest, drawn.pose, origin);
    const chestScreen = { x: w / 2 + chest.x, y: cam + chest.y };
    speed.forEach((line, i) => {
      const ang = (i / speed.length) * Math.PI * 2 + time * 0.6;
      const inner = 70;
      const outer = 70 + 90 + (i % 3) * 24;
      line.setAttribute("x1", String(chestScreen.x + Math.cos(ang) * inner));
      line.setAttribute("y1", String(chestScreen.y + Math.sin(ang) * inner));
      line.setAttribute("x2", String(chestScreen.x + Math.cos(ang) * outer));
      line.setAttribute("y2", String(chestScreen.y + Math.sin(ang) * outer));
      line.setAttribute("opacity", String(choreo.burst * (0.35 + (i % 4) * 0.08)));
    });

    if (choreo.rumble && !rumbling) {
      audio.startRumble();
      rumbling = true;
    }
    if (!choreo.rumble && rumbling) {
      audio.stopRumble();
      rumbling = false;
    }
    if (choreo.fanfare && !fanfarePlayed) {
      fanfarePlayed = true;
      audio.fanfare();
      burst(w / 2, h * 0.3, reduced ? 10 : 28, false);
    }
    if (!reduced && choreo.sky > 0.35 && Math.random() < 0.45) {
      spawnConfetti(Math.random() < 0.5 ? -10 : w + 10, h * (0.2 + Math.random() * 0.4), false);
    }
    stepBits(frameDt);

    if (choreo.showBadge !== badge) {
      badge = choreo.showBadge;
      hooks.onBadge(badge);
    }
  }

  function reset(): void {
    time = 0;
    boostY = 0;
    boostV = 0;
    camReady = false;
    fanfarePlayed = false;
    barTrail.length = 0;
    if (rumbling) {
      audio.stopRumble();
      rumbling = false;
    }
    for (const bit of bits) bit.node.remove();
    bits.length = 0;
    if (badge) {
      badge = false;
      hooks.onBadge(false);
    }
  }

  function burst(x: number, y: number, count: number, aimedUp: boolean): void {
    for (let i = 0; i < count; i += 1) {
      spawnConfetti(x, y, aimedUp);
      if (i % 2 === 0) spawnStar(x, y);
    }
  }

  function spawnConfetti(x: number, y: number, aimedUp: boolean): void {
    const node = el("rect", {
      width: String(8 + Math.random() * 6),
      height: String(10 + Math.random() * 8),
      rx: "2",
      fill: CONFETTI[bits.length % CONFETTI.length],
      stroke: "#2a3550",
      "stroke-width": "1",
    });
    fx.append(node);
    const angle = aimedUp ? -Math.PI / 2 + (Math.random() - 0.5) * 1.4 : Math.random() * Math.PI * 2;
    const speed = 180 + Math.random() * 320;
    bits.push({
      node,
      x,
      y,
      vx: Math.cos(angle) * speed * (aimedUp ? 0.7 : 1),
      vy: Math.sin(angle) * speed - (aimedUp ? 80 : 0),
      rot: Math.random() * 360,
      vr: -240 + Math.random() * 480,
      life: 0,
      max: 1.3 + Math.random() * 0.8,
      spin: 1,
    });
  }

  function spawnStar(x: number, y: number): void {
    const node = el("path", { d: starPath(10 + Math.random() * 8), fill: "#ffd447", stroke: "#2a3550", "stroke-width": "1.4" });
    fx.append(node);
    bits.push({
      node,
      x,
      y,
      vx: -80 + Math.random() * 160,
      vy: -360 - Math.random() * 280,
      rot: Math.random() * 360,
      vr: -120 + Math.random() * 240,
      life: 0,
      max: 1.1,
      spin: 1,
    });
  }

  function stepBits(dt: number): void {
    for (let i = bits.length - 1; i >= 0; i -= 1) {
      const bit = bits[i];
      bit.life += dt;
      bit.vy += 520 * dt;
      bit.x += bit.vx * dt;
      bit.y += bit.vy * dt;
      bit.rot += bit.vr * dt;
      const fade = 1 - bit.life / bit.max;
      bit.node.setAttribute("transform", `translate(${bit.x} ${bit.y}) rotate(${bit.rot})`);
      bit.node.setAttribute("opacity", String(Math.max(0, fade)));
      if (bit.life > bit.max) {
        bit.node.remove();
        bits.splice(i, 1);
      }
    }
  }

  function paintSky(amount: number): void {
    const low = FINALE_SKY[holiday].low;
    const high = FINALE_SKY[holiday].high;
    skyStops.forEach((stop, i) => stop.setAttribute("stop-color", mixHex(low[i], high[i], amount)));
  }

  return {
    update,
    reset,
    destroy() {
      if (rumbling) audio.stopRumble();
      observer.disconnect();
      svg.removeEventListener("pointerdown", onPointer);
      rig.destroy();
      svg.remove();
    },
    get badge() {
      return badge;
    },
  };
}

const FINALE_SKY: Record<HolidayId, { low: string[]; high: string[] }> = {
  christmas: { low: ["#9fd0ff", "#e7f4ff", "#f7fbff", "#eef6ea"], high: ["#1a2748", "#3d5a8a", "#d7ecff", "#f4f7fb"] },
  halloween: { low: ["#2a1848", "#6a2d78", "#ff8a3d", "#3d2458"], high: ["#12081f", "#3a1858", "#ff8a3d", "#2a1848"] },
  thanksgiving: { low: ["#ffd27a", "#ffe7b0", "#fff4d6", "#e7b15a"], high: ["#3a2410", "#8a4b18", "#ffd27a", "#f0c27a"] },
  "new-year": { low: ["#070b24", "#162056", "#2a3d8f", "#12183a"], high: ["#050714", "#12183a", "#3c4e96", "#ffd447"] },
  valentines: { low: ["#ffd0dc", "#ffe4ea", "#fff1e4", "#ffd6c8"], high: ["#4a1830", "#a33d68", "#ffd0dc", "#ffe4ea"] },
  "st-patrick": { low: ["#7ed0ff", "#d7f4ff", "#f4ffe8", "#8ed56c"], high: ["#0e2a18", "#1f6a3c", "#b6ee86", "#e7f7ff"] },
  easter: { low: ["#8fd4ff", "#e7f7ff", "#fff6fb", "#c8efb0"], high: ["#243056", "#6a8ad4", "#f7d6ff", "#e7f7ff"] },
  "july-fourth": { low: ["#1b2a62", "#3d5aa8", "#ffb36a", "#f0d7a2"], high: ["#0c1430", "#1b2a62", "#e23b4a", "#fffdf8"] },
};

function paintHolidayGround(
  holiday: HolidayId,
  hill: SVGEllipseElement,
  hill2: SVGEllipseElement,
  flowers: SVGGElement,
): void {
  const ground: Record<HolidayId, [string, string]> = {
    christmas: ["#f4f7fb", "#ffffff"],
    halloween: ["#3d2458", "#5a3478"],
    thanksgiving: ["#e0a15a", "#f0c27a"],
    "new-year": ["#1b2458", "#2a3d8f"],
    valentines: ["#ffb7c8", "#ffd0dc"],
    "st-patrick": ["#7dce62", "#b6ee86"],
    easter: ["#9edc78", "#c8efb0"],
    "july-fourth": ["#3d6b45", "#6aa35a"],
  };
  hill.setAttribute("fill", ground[holiday][0]);
  hill2.setAttribute("fill", ground[holiday][1]);
  if (holiday === "christmas" || holiday === "halloween" || holiday === "thanksgiving" || holiday === "new-year") {
    flowers.setAttribute("opacity", "0");
  }
}

function clientToSvg(svg: SVGSVGElement, x: number, y: number): Pt {
  const point = svg.createSVGPoint();
  point.x = x;
  point.y = y;
  const ctm = svg.getScreenCTM();
  if (!ctm) return { x, y };
  const local = point.matrixTransform(ctm.inverse());
  return { x: local.x, y: local.y };
}

function arcPath(cx: number, cy: number, r: number, start: number, end: number): string {
  const a = (start * Math.PI) / 180;
  const b = (end * Math.PI) / 180;
  const x1 = cx + Math.cos(a) * r;
  const y1 = cy + Math.sin(a) * r;
  const x2 = cx + Math.cos(b) * r;
  const y2 = cy + Math.sin(b) * r;
  return `M${x1} ${y1} A${r} ${r} 0 0 1 ${x2} ${y2}`;
}

function starPath(r: number): string {
  let d = "";
  for (let i = 0; i < 10; i += 1) {
    const rad = i % 2 === 0 ? r : r * 0.42;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    d += `${i === 0 ? "M" : "L"}${Math.cos(a) * rad} ${Math.sin(a) * rad}`;
  }
  return `${d}Z`;
}

function cloudGraphic(smile: boolean): SVGGElement {
  const g = el("g");
  const puff = (cx: number, cy: number, r: number) => el("ellipse", {
    cx: String(cx), cy: String(cy), rx: String(r * 1.3), ry: String(r),
    fill: "#fffdf8", stroke: "#2a3550", "stroke-width": "2.5",
  });
  g.append(puff(0, 8, 28), puff(-36, 14, 20), puff(38, 14, 22), puff(-8, -8, 22));
  if (smile) {
    g.append(el("circle", { cx: "-10", cy: "2", r: "2.4", fill: "#2a3550", stroke: "none" }));
    g.append(el("circle", { cx: "12", cy: "2", r: "2.4", fill: "#2a3550", stroke: "none" }));
    g.append(el("path", { d: "M-10 12 Q2 20 14 12", fill: "none", stroke: "#2a3550", "stroke-width": "2", "stroke-linecap": "round" }));
  }
  return g;
}

function buildBar(): SVGGElement {
  const g = el("g");
  const glow = el("ellipse", { class: "bar-glow", cx: "0", cy: "0", rx: "180", ry: "46", fill: "#ffe08a", opacity: "0.4" });
  const rod = el("rect", {
    x: "-132", y: "-7", width: "264", height: "14", rx: "7",
    fill: "url(#finale-metal)", stroke: "#2a3550", "stroke-width": "2.5",
  });
  const shine = el("rect", { x: "-120", y: "-4", width: "240", height: "3", rx: "1.5", fill: "#fffdf8", opacity: "0.8", stroke: "none" });
  g.append(glow, rod, shine);
  const plates = [
    { x: -112, r: 46, fill: "#ffd447" },
    { x: -146, r: 32, fill: "#ff5d78" },
    { x: 112, r: 46, fill: "#ffd447" },
    { x: 146, r: 32, fill: "#ff5d78" },
  ];
  for (const plate of plates) {
    g.append(el("circle", { cx: String(plate.x), cy: "0", r: String(plate.r), fill: plate.fill, stroke: "#2a3550", "stroke-width": "3" }));
    g.append(el("circle", { cx: String(plate.x), cy: "0", r: String(plate.r * 0.45), fill: "none", stroke: "#2a3550", "stroke-width": "3" }));
    const stamp = el("path", { d: starPath(plate.r * 0.28), fill: "#fffdf8", stroke: "#2a3550", "stroke-width": "1.4" });
    stamp.setAttribute("transform", `translate(${plate.x} 0)`);
    g.append(stamp);
    g.append(el("ellipse", { cx: String(plate.x - plate.r * 0.28), cy: String(-plate.r * 0.3), rx: String(plate.r * 0.18), ry: String(plate.r * 0.1), fill: "#fffdf8", opacity: "0.65", stroke: "none" }));
  }
  [-96, 96].forEach((x) => {
    g.append(el("rect", { x: String(x), y: "-12", width: "10", height: "24", rx: "3", fill: "#2a3550" }));
  });
  return g;
}
