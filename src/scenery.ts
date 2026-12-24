import type { HolidayId } from "./holidays";

const INK = "#24324b";

/** Storybook backdrop for Home, the workout stage, and the checkpoint. */
export function sceneryMarkup(holiday: HolidayId): string {
  return `
    <svg class="scene" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>${skyDef(holiday)}</defs>
      <rect width="390" height="844" fill="url(#sky)"/>
      ${SCENES[holiday]}
    </svg>
  `;
}

function skyDef(holiday: HolidayId): string {
  const stops = SKY[holiday];
  return `<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">${stops
    .map((color, index) => `<stop offset="${(index / (stops.length - 1)) * 100}%" stop-color="${color}"/>`)
    .join("")}</linearGradient>`;
}

const SKY: Record<HolidayId, string[]> = {
  christmas: ["#9fd0ff", "#e7f4ff", "#f7fbff", "#eef6ea"],
  halloween: ["#2a1848", "#6a2d78", "#ff8a3d", "#3d2458"],
  thanksgiving: ["#ffd27a", "#ffe7b0", "#fff4d6", "#e7b15a"],
  "new-year": ["#070b24", "#162056", "#2a3d8f", "#12183a"],
  valentines: ["#ffd0dc", "#ffe4ea", "#fff1e4", "#ffd6c8"],
  "st-patrick": ["#7ed0ff", "#d7f4ff", "#f4ffe8", "#8ed56c"],
  easter: ["#8fd4ff", "#e7f7ff", "#fff6fb", "#c8efb0"],
  "july-fourth": ["#1b2a62", "#3d5aa8", "#ffb36a", "#f0d7a2"],
};

function star(x: number, y: number, r: number, fill = "#fff6d0"): string {
  return `<g class="twinkle"><path d="${starPath(r)}" fill="${fill}" stroke="${INK}" stroke-width="1.2" transform="translate(${x} ${y})"/></g>`;
}

function starPath(r: number): string {
  let d = "";
  for (let i = 0; i < 10; i += 1) {
    const rad = i % 2 === 0 ? r : r * 0.42;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    d += `${i === 0 ? "M" : "L"}${(Math.cos(a) * rad).toFixed(1)} ${(Math.sin(a) * rad).toFixed(1)}`;
  }
  return `${d}Z`;
}

function cloud(x: number, y: number, s = 1): string {
  return `<g transform="translate(${x} ${y}) scale(${s})" fill="#fffdf8" stroke="${INK}" stroke-width="3" stroke-linejoin="round">
    <ellipse cx="0" cy="8" rx="34" ry="18"/>
    <circle cx="-22" cy="4" r="16"/>
    <circle cx="8" cy="-6" r="18"/>
    <circle cx="26" cy="6" r="14"/>
  </g>`;
}

function hill(fill: string, y = 760): string {
  return `<ellipse cx="195" cy="${y + 80}" rx="280" ry="120" fill="${fill}" stroke="${INK}" stroke-width="3"/>`;
}

function pine(x: number, y: number, s = 1): string {
  return `<g transform="translate(${x} ${y}) scale(${s})">
    <rect x="-6" y="28" width="12" height="22" rx="3" fill="#8a4b28" stroke="${INK}" stroke-width="2.5"/>
    <path d="M0-46 L28 8 H-28Z" fill="#1f8a4c" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M0-22 L32 28 H-32Z" fill="#27a35c" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
    <circle cx="0" cy="-8" r="4" fill="#ffd447" stroke="${INK}" stroke-width="1.5"/>
    <circle cx="-10" cy="12" r="3.5" fill="#ff5d78" stroke="${INK}" stroke-width="1.4"/>
    <circle cx="12" cy="16" r="3.5" fill="#4dabf7" stroke="${INK}" stroke-width="1.4"/>
  </g>`;
}

function gift(x: number, y: number, fill: string): string {
  return `<g transform="translate(${x} ${y})">
    <rect x="-16" y="-14" width="32" height="28" rx="4" fill="${fill}" stroke="${INK}" stroke-width="2.5"/>
    <rect x="-3" y="-14" width="6" height="28" fill="#fffdf8" stroke="${INK}" stroke-width="1.5"/>
    <path d="M-8-14 Q0-26 8-14" fill="none" stroke="${INK}" stroke-width="2.5"/>
  </g>`;
}

function pumpkin(x: number, y: number, s = 1): string {
  return `<g transform="translate(${x} ${y}) scale(${s})">
    <ellipse cx="0" cy="4" rx="22" ry="16" fill="#ff8a1f" stroke="${INK}" stroke-width="2.5"/>
    <path d="M-8 0 Q-4 6-8 10 M0-2 Q4 6 0 12 M8 0 Q4 6 8 10" fill="none" stroke="${INK}" stroke-width="1.6"/>
    <rect x="-3" y="-16" width="6" height="8" rx="2" fill="#3e8f45" stroke="${INK}" stroke-width="1.6"/>
    <circle cx="-7" cy="2" r="2" fill="${INK}"/>
    <circle cx="7" cy="2" r="2" fill="${INK}"/>
    <path d="M-6 9 Q0 14 6 9" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>
  </g>`;
}

function heart(x: number, y: number, s: number, fill: string): string {
  return `<g class="floaty"><path d="M0 10 C-12 2-10-10 0-4 C10-10 12 2 0 10Z" fill="${fill}" stroke="${INK}" stroke-width="2" transform="translate(${x} ${y}) scale(${s})"/></g>`;
}

function shamrock(x: number, y: number, s = 1): string {
  return `<g transform="translate(${x} ${y}) scale(${s})" fill="#1fad57" stroke="${INK}" stroke-width="2">
    <circle cx="-6" cy="-2" r="7"/><circle cx="6" cy="-2" r="7"/><circle cx="0" cy="6" r="7"/>
    <path d="M0 8 V20" fill="none" stroke="#147a3c" stroke-width="3" stroke-linecap="round"/>
  </g>`;
}

function egg(x: number, y: number, fill: string): string {
  return `<g transform="translate(${x} ${y})">
    <ellipse rx="12" ry="16" fill="${fill}" stroke="${INK}" stroke-width="2.4"/>
    <path d="M-8-2 Q0 4 8-2" fill="none" stroke="#fffdf8" stroke-width="2.4"/>
  </g>`;
}

function flower(x: number, y: number, fill: string): string {
  return `<g transform="translate(${x} ${y})">
    <path d="M0 0 V18" stroke="#3e8f45" stroke-width="3" stroke-linecap="round"/>
    <circle cy="-4" r="7" fill="${fill}" stroke="${INK}" stroke-width="2"/>
    <circle cy="-4" r="2.4" fill="#ffd447"/>
  </g>`;
}

function firework(x: number, y: number, color: string): string {
  const rays = [0, 45, 90, 135, 180, 225, 270, 315]
    .map((deg) => {
      const a = (deg * Math.PI) / 180;
      return `<line x1="${Math.cos(a) * 8}" y1="${Math.sin(a) * 8}" x2="${Math.cos(a) * 22}" y2="${Math.sin(a) * 22}" stroke="${color}" stroke-width="3.5" stroke-linecap="round"/>`;
    })
    .join("");
  return `<g class="twinkle"><g transform="translate(${x} ${y})">${rays}<circle r="4" fill="#fffdf8" stroke="${INK}" stroke-width="1.4"/></g></g>`;
}

function snow(count: number): string {
  return Array.from({ length: count }, (_, i) => {
    const x = i % 2 === 0 ? 8 + ((i * 5) % 12) : 372 + ((i * 4) % 12);
    const y = 36 + ((i * 73) % 620);
    const r = 2.2 + (i % 3);
    return `<circle class="fall" cx="${x}" cy="${y}" r="${r}" fill="#fffdf8" stroke="${INK}" stroke-width="1" style="animation-delay:${(i % 7) * 0.4}s"/>`;
  }).join("");
}

function leaves(count: number): string {
  const colors = ["#e23b4a", "#ff8a1f", "#e0a100", "#d9782c"];
  return Array.from({ length: count }, (_, i) => {
    const x = i % 2 === 0 ? 6 + ((i * 4) % 12) : 372 + ((i * 3) % 12);
    const y = 430 + ((i * 67) % 280);
    return `<g class="fall" style="animation-delay:${(i % 6) * 0.35}s"><path d="M0 8 C-7 3-6-6 0-9 C6-6 7 3 0 8Z" fill="${colors[i % colors.length]}" stroke="${INK}" stroke-width="1.4" transform="translate(${x} ${y}) rotate(${i * 24})"/></g>`;
  }).join("");
}

function bat(x: number, y: number): string {
  return `<g class="floaty"><g transform="translate(${x} ${y})" fill="#2a1848" stroke="${INK}" stroke-width="2" stroke-linejoin="round">
    <path d="M0 0 Q-16-12-28 2 Q-14-2-8 8 Q-4 2 0 6 Q4 2 8 8 Q14-2 28 2 Q16-12 0 0Z"/>
    <circle cx="-3" cy="1" r="1.3" fill="#ffd447" stroke="none"/>
    <circle cx="3" cy="1" r="1.3" fill="#ffd447" stroke="none"/>
  </g></g>`;
}

const SCENES: Record<HolidayId, string> = {
  christmas: `
    ${star(48, 70, 8)} ${star(330, 96, 6)} ${star(300, 48, 5)} ${star(70, 140, 5)}
    ${snow(16)}
    ${hill("#f4f7fb", 800)}
    ${pine(26, 620, 0.72)} ${pine(364, 628, 0.68)}
    ${gift(24, 668, "#e23b4a")} ${gift(366, 668, "#1f8a4c")}
    <path d="M352 700 Q360 668 376 676" fill="none" stroke="#e23b4a" stroke-width="7" stroke-linecap="round"/>
    <path d="M352 700 Q360 668 376 676" fill="none" stroke="#fffdf8" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="5 5"/>
  `,
  halloween: `
    ${star(40, 64, 6, "#ffe08a")} ${star(120, 40, 4, "#fff6d0")} ${star(300, 150, 5, "#ffe08a")}
    <circle cx="318" cy="92" r="46" fill="#ffe7a3" stroke="${INK}" stroke-width="3"/>
    <circle cx="332" cy="84" r="8" fill="#f0d48a" stroke="none"/>
    ${bat(70, 120)} ${bat(150, 78)} ${bat(250, 130)}
    ${hill("#3d2458", 808)}
    ${pumpkin(28, 640, 0.78)} ${pumpkin(362, 648, 0.74)}
  `,
  thanksgiving: `
    ${cloud(70, 90, 0.8)} ${cloud(310, 70, 0.7)}
    ${leaves(14)}
    ${hill("#e0a15a", 800)} ${hill("#f0c27a", 820)}
    ${pumpkin(28, 648, 0.72)} ${pumpkin(362, 652, 0.7)}
  `,
  "new-year": `
    ${star(36, 50, 5)} ${star(90, 110, 4)} ${star(340, 70, 6)} ${star(280, 40, 4)} ${star(200, 80, 3)}
    ${firework(70, 150, "#ffd447")} ${firework(310, 120, "#ff5d78")} ${firework(190, 70, "#7dce6a")}
    ${hill("#1b2458", 810)}
    <rect class="fall" x="16" y="180" width="8" height="12" rx="2" fill="#ffd447" stroke="${INK}" stroke-width="1"/>
    <rect class="fall" x="28" y="260" width="7" height="11" rx="2" fill="#ff5d78" stroke="${INK}" stroke-width="1" style="animation-delay:.4s"/>
    <rect class="fall" x="356" y="200" width="8" height="12" rx="2" fill="#4dabf7" stroke="${INK}" stroke-width="1" style="animation-delay:.8s"/>
    <rect class="fall" x="368" y="280" width="7" height="11" rx="2" fill="#ffd447" stroke="${INK}" stroke-width="1" style="animation-delay:1.1s"/>
  `,
  valentines: `
    ${cloud(64, 100, 0.85)} ${cloud(320, 80, 0.75)} ${cloud(200, 150, 0.55)}
    ${heart(22, 168, 0.85, "#ff5d78")} ${heart(368, 156, 0.8, "#ff8aa8")} ${heart(20, 300, 0.65, "#ff7a9a")} ${heart(370, 320, 0.75, "#ff4d78")}
    ${hill("#ffb7c8", 810)}
  `,
  "st-patrick": `
    ${cloud(60, 88, 0.8)} ${cloud(300, 64, 0.9)}
    <g fill="none" stroke-linecap="round">
      <path d="M20 210 A170 170 0 0 1 370 210" stroke="#ff5d78" stroke-width="10"/>
      <path d="M32 210 A158 158 0 0 1 358 210" stroke="#ff9f43" stroke-width="10"/>
      <path d="M44 210 A146 146 0 0 1 346 210" stroke="#ffd447" stroke-width="10"/>
      <path d="M56 210 A134 134 0 0 1 334 210" stroke="#7dce6a" stroke-width="10"/>
      <path d="M68 210 A122 122 0 0 1 322 210" stroke="#4dabf7" stroke-width="10"/>
    </g>
    ${hill("#7dce62", 808)}
    ${shamrock(26, 640, 0.8)}
    <g transform="translate(348 648)">
      <path d="M-22 8 Q-26-16 0-18 Q26-16 22 8 Z" fill="#2a2430" stroke="${INK}" stroke-width="2.5"/>
      <ellipse cx="0" cy="-16" rx="16" ry="6" fill="#ffd447" stroke="${INK}" stroke-width="2"/>
      <circle cx="-6" cy="-18" r="3" fill="#ffe08a"/><circle cx="5" cy="-17" r="3.4" fill="#ffd447"/>
    </g>
  `,
  easter: `
    ${cloud(70, 84, 0.85)} ${cloud(310, 70, 0.7)}
    <circle cx="318" cy="78" r="28" fill="#ffd447" stroke="${INK}" stroke-width="3"/>
    ${hill("#9edc78", 808)}
    ${flower(22, 620, "#ff8ab0")} ${flower(368, 628, "#ffd447")}
    ${egg(26, 668, "#ffd6ea")} ${egg(364, 668, "#fff4b0")}
  `,
  "july-fourth": `
    ${star(40, 56, 6, "#fffdf8")} ${star(100, 96, 4, "#fffdf8")} ${star(340, 48, 5, "#fffdf8")}
    ${firework(64, 140, "#ff5d78")} ${firework(320, 110, "#fffdf8")} ${firework(200, 64, "#4dabf7")}
    ${hill("#3d6b45", 812)}
  `,
};
