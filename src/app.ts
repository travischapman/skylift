import { Sfx } from "./audio";
import { mountRig, type Rig } from "./character";
import { EXERCISES, idlePose } from "./exercises";
import { mountFinale, type FinaleScene } from "./finale";
import { loadProgress, recordWorkout, saveProgress, todayKey, type Progress } from "./storage";
import {
  goHome,
  initialWorkout,
  moveDuration,
  nextMove,
  remainingMs,
  replayFinale,
  setDemoMode,
  startWorkout,
  tick,
  togglePause,
  type Phase,
} from "./workout";

const NS = "http://www.w3.org/2000/svg";
const CHEERS = ["Nice!", "Super!", "Yes!", "Wow!", "Star!"];

const WORK_BOX = "-260 -430 520 610";
const HERO_BOX = "-170 -210 340 360";
const MINI_BOX = "-190 -250 380 410";
const WORK_ORIGIN = { x: 0, y: 24 };
const HERO_ORIGIN = { x: 0, y: 18 };
const MINI_ORIGIN = { x: 0, y: 12 };

export function startApp(): void {
  const root = document.querySelector<HTMLElement>("#app");
  if (!root) return;

  const audio = new Sfx();
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let progress = loadProgress();
  audio.setMuted(progress.muted);
  let workout = initialWorkout();
  let screen: Phase | null = null;
  let moveTime = 0;
  let shownSecond = -1;
  let cheerIndex = 0;
  let hero: Rig | null = null;
  let minis: Rig[] = [];
  let stage: Rig | null = null;
  let finale: FinaleScene | null = null;
  let last = performance.now();

  root.innerHTML = `
    <div class="decor" aria-hidden="true">
      <div class="sun-glow"></div>
      <div class="cloud cloud-a"></div>
      <div class="cloud cloud-b"></div>
      <div class="cloud cloud-c"></div>
      <div class="meadow"></div>
    </div>
    <div id="screen"></div>
  `;
  const screenEl = root.querySelector<HTMLElement>("#screen")!;

  const loop = (now: number) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const t = now / 1000;

    if (workout.phase === "home") {
      hero?.update(idlePose(t), t, HERO_ORIGIN);
      EXERCISES.forEach((exercise, index) => {
        const phase = (t + index * 0.17) % (exercise.cycleMs / 1000);
        const wrapped = phase / (exercise.cycleMs / 1000);
        minis[index]?.update(exercise.poseAt(wrapped), t, MINI_ORIGIN);
      });
    }

    if (workout.phase === "workout") {
      if (!workout.paused) {
        moveTime += dt;
        const step = tick(workout, dt * 1000);
        const changedMove = step.state.phase === "workout" && step.state.index !== workout.index;
        const enteredFinale = step.state.phase !== workout.phase;
        if (step.justFinished) progress = commitWorkout(progress);
        workout = step.state;
        if (enteredFinale) {
          sync();
        } else if (changedMove) {
          moveTime = 0;
          shownSecond = -1;
          audio.chime();
          flashCheer();
          paintWorkout();
        } else {
          paintTimer(false);
        }
      }
      const exercise = EXERCISES[workout.index];
      if (exercise && stage) {
        const phase = (moveTime % (exercise.cycleMs / 1000)) / (exercise.cycleMs / 1000);
        stage.update(exercise.poseAt(phase), t, WORK_ORIGIN);
      }
    }

    if (workout.phase === "finale") finale?.update(dt);
    requestAnimationFrame(loop);
  };

  const sync = () => {
    if (workout.phase === screen) return;
    teardown();
    screen = workout.phase;
    document.body.classList.toggle("locked", screen !== "home");
    if (screen === "home") renderHome();
    else if (screen === "workout") renderWorkout();
    else renderFinale();
  };

  const teardown = () => {
    hero?.destroy();
    hero = null;
    minis.forEach((rig) => rig.destroy());
    minis = [];
    stage?.destroy();
    stage = null;
    finale?.destroy();
    finale = null;
  };

  const renderHome = () => {
    screenEl.innerHTML = `
      <main class="home">
        <div class="home-grid">
          <header class="topbar">
            ${logo()}
            ${muteButton()}
          </header>
          <section class="hero-col">
            <p class="eyebrow">A tiny workout with a giant finish</p>
            <h1>Lift your day up to the sky.</h1>
            <div class="hero-frame sticker">
              <div id="hero-mount"></div>
            </div>
            <div class="stats">
              <div class="stat sticker">${flame()}<span><strong>${streakLabel(progress.streak)}</strong><small>Day streak</small></span></div>
              <div class="stat sticker">${trophy()}<span><strong>${progress.totalWorkouts}</strong><small>${progress.totalWorkouts === 1 ? "Trophy" : "Trophies"}</small></span></div>
            </div>
            <button class="btn btn-primary btn-start" id="start" type="button">Start Workout!</button>
            <div class="mode" role="group" aria-label="Workout length">
              <button type="button" data-mode="full" aria-pressed="${workout.demoMode ? "false" : "true"}">Full workout</button>
              <button type="button" data-mode="quick" aria-pressed="${workout.demoMode ? "true" : "false"}">Quick Demo Mode</button>
            </div>
            <p class="mode-help" id="mode-help">${workout.demoMode ? "5 seconds each move — a fast preview" : "20 seconds each move"}</p>
          </section>
          <section class="moves">
            <h2>Your five moves</h2>
            <ol class="move-list">
              ${EXERCISES.map((exercise, index) => `
                <li class="move sticker">
                  <div class="move-art" id="mini-${index}"></div>
                  <div>
                    <strong>${exercise.name}</strong>
                    <span>${exercise.cue}</span>
                  </div>
                </li>
              `).join("")}
            </ol>
          </section>
        </div>
      </main>
    `;
    const heroMount = svgMount(screenEl.querySelector("#hero-mount")!, HERO_BOX, "xMidYMid meet", "Your workout buddy waving hello");
    hero = mountRig(heroMount);
    minis = EXERCISES.map((_, index) => {
      const mount = svgMount(screenEl.querySelector(`#mini-${index}`)!, MINI_BOX, "xMidYMax meet", "");
      mount.removeAttribute("role");
      mount.setAttribute("aria-hidden", "true");
      return mountRig(mount, { trails: false });
    });
    screenEl.querySelector("#start")!.addEventListener("click", () => {
      audio.unlock();
      moveTime = 0;
      shownSecond = -1;
      const step = startWorkout(workout);
      workout = step.state;
      sync();
    });
    screenEl.querySelectorAll<HTMLButtonElement>("[data-mode]").forEach((button) => {
      button.addEventListener("click", () => {
        workout = setDemoMode(workout, button.dataset.mode === "quick");
        screenEl.querySelectorAll<HTMLButtonElement>("[data-mode]").forEach((other) => {
          other.setAttribute("aria-pressed", String(other === button));
        });
        const help = screenEl.querySelector("#mode-help");
        if (help) help.textContent = workout.demoMode ? "5 seconds each move — a fast preview" : "20 seconds each move";
      });
    });
    bindMute(screenEl);
  };

  const renderWorkout = () => {
    const exercise = EXERCISES[workout.index];
    screenEl.innerHTML = `
      <section class="workout" style="--accent:${exercise.accent}">
        <header class="topbar">
          <button class="icon-btn" id="end" type="button" aria-label="Back to home">
            ${homeIcon()}
          </button>
          <div class="dots" id="dots">${dots(workout.index)}</div>
          ${muteButton()}
        </header>
        <p class="count" id="count">Move ${workout.index + 1} of ${EXERCISES.length}</p>
        <h1 id="move-name">${exercise.name}</h1>
        <p class="cue" id="cue">${exercise.cue}</p>
        <div class="stage" id="stage"></div>
        <p class="cheer" id="cheer" aria-hidden="true"></p>
        <div class="controls">
          <div class="timer" id="timer" role="timer" aria-live="polite" aria-atomic="true">
            <svg viewBox="0 0 120 120" aria-hidden="true">
              <circle class="ring-track" cx="60" cy="60" r="48"></circle>
              <circle class="ring-value" cx="60" cy="60" r="48" transform="rotate(-90 60 60)"></circle>
            </svg>
            <div class="timer-num"><strong id="secs">20</strong><small id="demo-tag">${workout.demoMode ? "demo" : "sec"}</small></div>
          </div>
          <div class="control-buttons">
            <button class="btn btn-ghost" id="pause" type="button">Pause</button>
            <button class="btn btn-primary" id="next" type="button">I Did It!</button>
          </div>
        </div>
      </section>
    `;
    const mount = svgMount(screenEl.querySelector("#stage")!, WORK_BOX, "xMidYMax meet", `${exercise.name}. ${exercise.cue}`);
    drawMat(mount);
    stage = mountRig(mount);
    paintTimer(true);
    screenEl.querySelector("#pause")!.addEventListener("click", () => {
      workout = togglePause(workout);
      paintPause();
    });
    screenEl.querySelector("#next")!.addEventListener("click", () => skip());
    screenEl.querySelector("#end")!.addEventListener("click", () => {
      workout = goHome(workout);
      sync();
    });
    bindMute(screenEl);
  };

  const renderFinale = () => {
    screenEl.innerHTML = `
      <section class="finale" id="finale">
        <div class="finale-stage" id="finale-stage"></div>
        <div class="finale-ui">
          <div class="finale-top">${muteButton()}</div>
          <div class="finale-bottom">
            <div class="victory sticker">
              <div class="medal" aria-hidden="true">${medal()}</div>
              <div>
                <h2>Workout Complete!</h2>
                <p>You hoisted the weight into the sky!</p>
                <p class="finale-streak">${flame()} <strong>${streakLabel(progress.streak)}</strong> · ${trophy()} <strong>${progress.totalWorkouts}</strong> ${progress.totalWorkouts === 1 ? "trophy" : "trophies"}</p>
                ${workout.demoMode ? `<p class="demo-note">Quick demo — your streak stays put.</p>` : ""}
              </div>
            </div>
            <p class="tap-hint" id="tap-hint">Tap for star boosts!</p>
            <div class="finale-actions">
              <button class="btn btn-primary" id="replay" type="button">Replay the Lift!</button>
              <button class="btn btn-ghost" id="home" type="button">Back to Home</button>
            </div>
          </div>
        </div>
      </section>
    `;
    const host = screenEl.querySelector<HTMLElement>("#finale-stage")!;
    const finaleRoot = screenEl.querySelector<HTMLElement>("#finale")!;
    finale = mountFinale(host, audio, {
      onBadge(show) {
        finaleRoot.classList.toggle("show-badge", show);
      },
      onBoost() {
        screenEl.querySelector("#tap-hint")?.classList.add("gone");
      },
    }, reduced);
    screenEl.querySelector("#replay")!.addEventListener("click", () => {
      audio.unlock();
      workout = replayFinale(workout);
      finale?.reset();
      screenEl.querySelector("#tap-hint")?.classList.remove("gone");
    });
    screenEl.querySelector("#home")!.addEventListener("click", () => {
      workout = goHome(workout);
      sync();
    });
    bindMute(screenEl);
  };

  const skip = () => {
    const step = nextMove(workout);
    const changedMove = step.state.phase === "workout" && step.state.index !== workout.index;
    if (step.justFinished) progress = commitWorkout(progress);
    workout = step.state;
    if (workout.phase === "finale") {
      sync();
      return;
    }
    if (changedMove) {
      moveTime = 0;
      shownSecond = -1;
      audio.chime();
      flashCheer();
      paintWorkout();
    }
  };

  const paintWorkout = () => {
    const exercise = EXERCISES[workout.index];
    const section = screenEl.querySelector<HTMLElement>(".workout");
    if (!exercise || !section) return;
    section.style.setProperty("--accent", exercise.accent);
    const count = screenEl.querySelector("#count");
    const name = screenEl.querySelector("#move-name");
    const cue = screenEl.querySelector("#cue");
    const dotsEl = screenEl.querySelector("#dots");
    if (count) count.textContent = `Move ${workout.index + 1} of ${EXERCISES.length}`;
    if (name) name.textContent = exercise.name;
    if (cue) cue.textContent = exercise.cue;
    if (dotsEl) dotsEl.innerHTML = dots(workout.index);
    const stageSvg = screenEl.querySelector("#stage svg");
    stageSvg?.setAttribute("aria-label", `${exercise.name}. ${exercise.cue}`);
    paintPause();
    paintTimer(true);
  };

  const paintPause = () => {
    const button = screenEl.querySelector<HTMLButtonElement>("#pause");
    if (!button) return;
    button.textContent = workout.paused ? "Resume" : "Pause";
    button.setAttribute("aria-pressed", String(workout.paused));
  };

  const paintTimer = (force: boolean) => {
    const total = moveDuration(workout);
    const left = remainingMs(workout);
    const secs = Math.max(1, Math.ceil(left / 1000));
    const shown = left <= 0 ? 0 : secs;
    const ring = screenEl.querySelector<SVGCircleElement>(".ring-value");
    if (ring) {
      const length = 2 * Math.PI * 48;
      ring.style.strokeDasharray = `${length}`;
      ring.style.strokeDashoffset = `${length * (1 - left / total)}`;
    }
    if (force || shown !== shownSecond) {
      if (!force && shownSecond > shown && workout.phase === "workout" && !workout.paused) {
        audio.countdown(shown);
      }
      shownSecond = shown;
      const label = screenEl.querySelector("#secs");
      if (label) label.textContent = String(shown);
      const timer = screenEl.querySelector("#timer");
      timer?.setAttribute("aria-label", `${shown} seconds left`);
      const num = screenEl.querySelector(".timer-num");
      num?.classList.remove("tick");
      if (num instanceof HTMLElement) void num.offsetWidth;
      num?.classList.add("tick");
    }
  };

  const flashCheer = () => {
    const node = screenEl.querySelector<HTMLElement>("#cheer");
    if (!node) return;
    node.textContent = CHEERS[cheerIndex % CHEERS.length];
    cheerIndex += 1;
    node.classList.remove("show");
    void node.offsetWidth;
    node.classList.add("show");
  };

  const bindMute = (scope: ParentNode) => {
    const button = scope.querySelector<HTMLButtonElement>("[data-mute]");
    if (!button) return;
    paintMute(button, progress.muted);
    button.addEventListener("click", () => {
      audio.unlock();
      progress = { ...progress, muted: !progress.muted };
      saveProgress(progress);
      audio.setMuted(progress.muted);
      paintMute(button, progress.muted);
    });
  };

  document.addEventListener("keydown", (event) => {
    if (event.target instanceof HTMLElement && event.target.tagName === "BUTTON") return;
    if (event.code === "Space" && workout.phase === "workout") {
      event.preventDefault();
      workout = togglePause(workout);
      paintPause();
    } else if (event.code === "ArrowRight" && workout.phase === "workout") {
      skip();
    } else if (event.key === "Escape" && workout.phase !== "home") {
      workout = goHome(workout);
      sync();
    }
  });

  sync();
  requestAnimationFrame(loop);
}

function commitWorkout(progress: Progress): Progress {
  const next = recordWorkout(progress, todayKey());
  saveProgress(next);
  return next;
}

function streakLabel(days: number): string {
  if (days <= 0) return "0 days";
  return days === 1 ? "1 day" : `${days} days`;
}

function dots(index: number): string {
  return EXERCISES.map((exercise, i) => {
    const state = i < index ? "done" : i === index ? "now" : "";
    return `<span class="dot ${state}" title="${exercise.name}"></span>`;
  }).join("");
}

function svgMount(host: Element, viewBox: string, ratio: string, label: string): SVGSVGElement {
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", viewBox);
  svg.setAttribute("preserveAspectRatio", ratio);
  svg.setAttribute("width", "100%");
  svg.setAttribute("height", "100%");
  if (label) {
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", label);
  }
  host.append(svg);
  return svg;
}

function drawMat(svg: SVGSVGElement): void {
  const mat = document.createElementNS(NS, "g");
  mat.setAttribute("aria-hidden", "true");
  const pad = document.createElementNS(NS, "rect");
  pad.setAttribute("x", "-132");
  pad.setAttribute("y", "116");
  pad.setAttribute("width", "264");
  pad.setAttribute("height", "26");
  pad.setAttribute("rx", "13");
  pad.setAttribute("fill", "#ff7b93");
  pad.setAttribute("stroke", "#24324b");
  pad.setAttribute("stroke-width", "3");
  const stripe = document.createElementNS(NS, "rect");
  stripe.setAttribute("x", "-132");
  stripe.setAttribute("y", "126");
  stripe.setAttribute("width", "264");
  stripe.setAttribute("height", "6");
  stripe.setAttribute("fill", "#fffdf8");
  stripe.setAttribute("opacity", "0.85");
  mat.append(pad, stripe);
  svg.append(mat);
}

function paintMute(button: HTMLButtonElement, muted: boolean): void {
  button.setAttribute("aria-pressed", String(muted));
  button.setAttribute("aria-label", muted ? "Unmute sounds" : "Mute sounds");
  button.innerHTML = speaker(!muted);
}

function logo(): string {
  return `<div class="logo">${barbellMark()}<span>SkyLift</span></div>`;
}

function muteButton(): string {
  return `<button class="icon-btn" type="button" data-mute aria-pressed="false" aria-label="Mute sounds">${speaker(true)}</button>`;
}

function speaker(on: boolean): string {
  return on
    ? `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M6 12h5l7-5v18l-7-5H6z" fill="currentColor"/><path d="M22 11c2 1.4 3 3 3 5s-1 3.6-3 5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`
    : `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M6 12h5l7-5v18l-7-5H6z" fill="currentColor"/><path d="M22 12l7 8M29 12l-7 8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`;
}

function flame(): string {
  return `<svg class="mini-icon" viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3c2 5-2 7-2 11 0 2 1 3 3 3 4 0 7-3 7-8 4 3 6 8 6 12a10 10 0 1 1-20 0c0-5 3-8 6-18z" fill="#ff7b54"/><path d="M16 18c1.2 1.6-.4 3-.4 4.2 0 .8.5 1.4 1.4 1.4 1.8 0 3.2-1.5 3.2-3.4 1.5 1 2.2 2.4 2.2 4a4.4 4.4 0 1 1-8.8 0c0-2.2 1.2-3.6 2.4-6.2z" fill="#ffd447"/></svg>`;
}

function trophy(): string {
  return `<svg class="mini-icon" viewBox="0 0 32 32" aria-hidden="true"><path d="M8 6h16v8a8 8 0 0 1-16 0V6z" fill="#ffd447" stroke="#24324b" stroke-width="2"/><path d="M8 8H4c0 5 2 8 6 8M24 8h4c0 5-2 8-6 8" fill="none" stroke="#24324b" stroke-width="2" stroke-linecap="round"/><path d="M12 22h8l-1 4h-6zM10 28h12" fill="#ffd447" stroke="#24324b" stroke-width="2" stroke-linejoin="round"/></svg>`;
}

function homeIcon(): string {
  return `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M6 14 L16 6 L26 14 V26 H20 V19 H12 V26 H6Z" fill="currentColor"/></svg>`;
}

function barbellMark(): string {
  return `<svg class="mark" viewBox="0 0 48 32" aria-hidden="true"><circle cx="10" cy="16" r="7" fill="#ffd447" stroke="#24324b" stroke-width="2"/><circle cx="38" cy="16" r="7" fill="#ff5d78" stroke="#24324b" stroke-width="2"/><rect x="14" y="13" width="20" height="6" rx="3" fill="#fffdf8" stroke="#24324b" stroke-width="2"/><path d="M24 4l1.2 2.6L28 8l-2.8 1.2L24 12l-1.2-2.8L20 8l2.8-1.4z" fill="#fffdf8" stroke="#24324b" stroke-width="1"/></svg>`;
}

function medal(): string {
  return `<svg viewBox="0 0 64 64"><circle cx="32" cy="36" r="18" fill="#ffd447" stroke="#24324b" stroke-width="3"/><path d="M22 8h8l2 12-6-4-6 4zM34 8h8l2 12-6-4-6 4z" fill="#ff5d78" stroke="#24324b" stroke-width="2" stroke-linejoin="round"/><path d="M32 27.5l2.1 4.2 4.6.7-3.3 3.2.8 4.6L32 38l-4.2 2.2.8-4.6-3.3-3.2 4.6-.7z" fill="#fffdf8" stroke="#24324b" stroke-width="1.4"/></svg>`;
}
