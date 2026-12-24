import { Sfx } from "./audio";
import { mountRig, type Rig } from "./character";
import {
  advanceBook,
  exerciseById,
  exercisesFrom,
  idlePose,
  normalizeBook,
  shuffleBook,
  type Exercise,
} from "./exercises";
import { mountFinale, type FinaleScene } from "./finale";
import { HOLIDAY_IDS, HOLIDAYS, isHolidayChoice, resolveHoliday, type HolidayId } from "./holidays";
import { sceneryMarkup } from "./scenery";
import {
  checkpointMessage,
  completeWorkout,
  dailyGoalLabel,
  GOAL_CHOICES,
  goalAwarded,
  goalMet,
  loadProgress,
  saveProgress,
  setDailyGoal,
  todayCount,
  todayKey,
  type Progress,
} from "./storage";
import { createWakeLock } from "./wakeLock";
import {
  goHome,
  initialWorkout,
  moveDuration,
  nextMove,
  openReplay,
  remainingMs,
  replayFinale,
  routeFinish,
  setDemoMode,
  startWorkout,
  tick,
  togglePause,
  type Phase,
  type WorkoutState,
} from "./workout";

const NS = "http://www.w3.org/2000/svg";
const CHEERS = ["Nice!", "Super!", "Yes!", "Wow!", "Star!"];

const WORK_BOX = "-260 -430 520 610";
const HERO_BOX = "-160 -236 320 372";
const MINI_BOX = "-180 -250 360 400";
const WORK_ORIGIN = { x: 0, y: 24 };
const HERO_ORIGIN = { x: 0, y: 18 };
const MINI_ORIGIN = { x: 0, y: 12 };

export function startApp(): void {
  const root = document.querySelector<HTMLElement>("#app");
  if (!root) return;

  const audio = new Sfx();
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let progress = normalizeBook(loadProgress());
  saveProgress(progress);
  audio.setMuted(progress.muted);
  let workout = initialWorkout();
  let preview: Exercise[] = [];
  let demoCount = 0;
  const wake = createWakeLock(navigator);
  const syncWake = () => {
    wake.sync(workout.phase === "workout" && !workout.paused);
  };
  document.addEventListener("visibilitychange", () => {
    const visible = document.visibilityState === "visible";
    wake.onVisibility(visible);
    if (visible && workout.phase === "home" && activeHoliday() !== shownHoliday) {
      applyTheme();
      repaintHome();
    }
  });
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
    <div class="decor" id="decor" aria-hidden="true"></div>
    <div id="screen"></div>
  `;
  const screenEl = root.querySelector<HTMLElement>("#screen")!;
  const decor = root.querySelector<HTMLElement>("#decor")!;
  let shownHoliday: HolidayId | null = null;

  const activeHoliday = (): HolidayId => resolveHoliday(progress.holiday, new Date());

  const applyTheme = () => {
    const holiday = activeHoliday();
    if (holiday === shownHoliday) return holiday;
    shownHoliday = holiday;
    document.body.dataset.holiday = holiday;
    document.body.dataset.sky = HOLIDAYS[holiday].sky;
    decor.innerHTML = sceneryMarkup(holiday);
    return holiday;
  };

  const loop = (now: number) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const t = now / 1000;

    if (workout.phase === "home") {
      hero?.update(idlePose(t), t, HERO_ORIGIN);
      preview.forEach((exercise, index) => {
        const phase = (t + index * 0.17) % (exercise.cycleMs / 1000);
        const wrapped = phase / (exercise.cycleMs / 1000);
        minis[index]?.update(exercise.poseAt(wrapped), t, MINI_ORIGIN);
      });
    }

    if (workout.phase === "checkpoint") {
      hero?.update(idlePose(t), t, HERO_ORIGIN);
    }

    if (workout.phase === "workout") {
      if (!workout.paused) {
        moveTime += dt;
        const step = tick(workout, dt * 1000);
        if (step.sessionEnded) {
          workout = settle(step.state);
          sync();
        } else {
          const changedMove = step.state.phase === "workout" && step.state.index !== workout.index;
          workout = step.state;
          if (changedMove) {
            moveTime = 0;
            shownSecond = -1;
            audio.chime();
            flashCheer();
            paintWorkout();
          } else {
            paintTimer(false);
          }
        }
      }
      if (workout.phase === "workout") {
        const exercise = exerciseById(workout.lineup[workout.index] ?? "");
        if (exercise && stage) {
          stage.setProp(exercise.prop);
          const phase = (moveTime % (exercise.cycleMs / 1000)) / (exercise.cycleMs / 1000);
          stage.update(exercise.poseAt(phase), t, WORK_ORIGIN);
        }
      }
    }

    if (workout.phase === "finale") finale?.update(dt);
    requestAnimationFrame(loop);
  };

  const sync = () => {
    if (workout.phase !== screen) {
      teardown();
      screen = workout.phase;
      document.body.classList.toggle("locked", screen !== "home");
      if (screen === "home") renderHome();
      else if (screen === "workout") renderWorkout();
      else if (screen === "checkpoint") renderCheckpoint();
      else renderFinale();
    }
    syncWake();
  };

  const settle = (state: WorkoutState): WorkoutState => {
    if (state.demoMode) {
      demoCount += 1;
      const goal = progress.dailyGoal;
      const count = demoCount;
      const bonus = count > goal;
      progress = advanceBook(progress);
      saveProgress(progress);
      return routeFinish(
        { ...state, finishedCount: count, finishedGoal: goal, bonus },
        count >= goal && !bonus,
      );
    }
    const result = completeWorkout(progress, todayKey());
    progress = result.progress;
    progress = advanceBook(progress);
    saveProgress(progress);
    return routeFinish(
      {
        ...state,
        finishedCount: result.count,
        finishedGoal: result.goal,
        bonus: result.bonus,
      },
      result.awardedNow,
    );
  };

  const repaintHome = () => {
    teardown();
    renderHome();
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
    preview = exercisesFrom(progress.routines[progress.equipment]);
    screenEl.innerHTML = `
      <main class="home">
        <div class="home-grid">
          <header class="topbar">
            ${logo()}
            ${holidayPicker(progress, activeHoliday())}
            ${muteButton()}
          </header>
          <section class="hero-col">
            <p class="eyebrow">A tiny workout with a giant finish</p>
            <h1>Lift your day up to the sky.</h1>
            ${dailyCard(progress)}
            ${equipmentPicker(progress)}
            <div class="hero-frame sticker">
              <div id="hero-mount"></div>
            </div>
            <div class="stats">
              <div class="stat sticker">${flame()}<span><strong>${streakLabel(progress.streak)}</strong><small>Day streak</small></span></div>
              <div class="stat sticker">${trophy()}<span><strong>${progress.totalWorkouts}</strong><small>${progress.totalWorkouts === 1 ? "Trophy" : "Trophies"}</small></span></div>
            </div>
            <button class="btn btn-primary btn-start" id="start" type="button">Start Workout!</button>
            ${goalMet(progress, todayKey()) ? `<button class="btn btn-ghost btn-replay" id="replay-home" type="button">Replay the Lift!</button>` : ""}
            <div class="mode" role="group" aria-label="Workout length">
              <button type="button" data-mode="full" aria-pressed="${workout.demoMode ? "false" : "true"}">Full workout</button>
              <button type="button" data-mode="quick" aria-pressed="${workout.demoMode ? "true" : "false"}">Quick Demo Mode</button>
            </div>
            <p class="mode-help" id="mode-help">${workout.demoMode ? "5 seconds each move — tries today’s goal, streak stays put" : "20 seconds each move"}</p>
          </section>
          <section class="moves">
            <div class="moves-head">
              <h2>Your five moves</h2>
              <button class="btn btn-ghost btn-shuffle" id="shuffle" type="button">Shuffle</button>
            </div>
            <ol class="move-list">
              ${preview.map((exercise, index) => `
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
    const holiday = applyTheme();
    hero = mountRig(heroMount);
    hero.setProp("none");
    hero.setOutfit(holiday);
    minis = preview.map((exercise, index) => {
      const mount = svgMount(screenEl.querySelector(`#mini-${index}`)!, MINI_BOX, "xMidYMax meet", "");
      mount.removeAttribute("role");
      mount.setAttribute("aria-hidden", "true");
      const rig = mountRig(mount, { trails: false });
      rig.setProp(exercise.prop);
      rig.setOutfit(holiday);
      return rig;
    });
    screenEl.querySelector("#start")!.addEventListener("click", () => {
      audio.unlock();
      moveTime = 0;
      shownSecond = -1;
      workout = { ...workout, lineup: [...progress.routines[progress.equipment]] };
      const step = startWorkout(workout);
      workout = step.state;
      sync();
    });
    screenEl.querySelector("#replay-home")?.addEventListener("click", () => {
      audio.unlock();
      workout = openReplay(workout);
      sync();
    });
    screenEl.querySelectorAll<HTMLButtonElement>("[data-mode]").forEach((button) => {
      button.addEventListener("click", () => {
        const quick = button.dataset.mode === "quick";
        if (quick !== workout.demoMode) demoCount = 0;
        workout = setDemoMode(workout, quick);
        screenEl.querySelectorAll<HTMLButtonElement>("[data-mode]").forEach((other) => {
          other.setAttribute("aria-pressed", String(other === button));
        });
        const help = screenEl.querySelector("#mode-help");
        if (help) {
          help.textContent = workout.demoMode
            ? "5 seconds each move — tries today’s goal, streak stays put"
            : "20 seconds each move";
        }
      });
    });
    screenEl.querySelectorAll<HTMLButtonElement>("[data-goal]").forEach((button) => {
      button.addEventListener("click", () => {
        const goal = Number(button.dataset.goal);
        const result = setDailyGoal(progress, goal, todayKey());
        progress = result.progress;
        saveProgress(progress);
        demoCount = 0;
        repaintHome();
      });
    });
    screenEl.querySelectorAll<HTMLButtonElement>("[data-equip]").forEach((button) => {
      button.addEventListener("click", () => {
        const equipment = button.dataset.equip === "dumbbells" ? "dumbbells" : "bodyweight";
        if (equipment === progress.equipment) return;
        progress = { ...progress, equipment };
        saveProgress(progress);
        repaintHome();
      });
    });
    screenEl.querySelector("#shuffle")!.addEventListener("click", () => {
      progress = shuffleBook(progress);
      saveProgress(progress);
      repaintHome();
    });
    screenEl.querySelector<HTMLSelectElement>("#holiday")!.addEventListener("change", (event) => {
      const value = (event.currentTarget as HTMLSelectElement).value;
      progress = { ...progress, holiday: isHolidayChoice(value) ? value : "auto" };
      saveProgress(progress);
      shownHoliday = null;
      applyTheme();
      repaintHome();
    });
    bindMute(screenEl);
  };

  const renderWorkout = () => {
    const moves = exercisesFrom(workout.lineup);
    const exercise = moves[workout.index] ?? moves[0];
    screenEl.innerHTML = `
      <section class="workout" style="--accent:${exercise.accent}">
        <header class="topbar">
          <button class="icon-btn" id="end" type="button" aria-label="Back to home">
            ${homeIcon()}
          </button>
          <div class="dots" id="dots">${dots(workout.index, moves)}</div>
          ${muteButton()}
        </header>
        <p class="count" id="count">Move ${workout.index + 1} of ${moves.length}</p>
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
    stage.setProp(exercise.prop);
    stage.setOutfit(activeHoliday());
    paintTimer(true);
    screenEl.querySelector("#pause")!.addEventListener("click", () => {
      workout = togglePause(workout);
      paintPause();
      syncWake();
    });
    screenEl.querySelector("#next")!.addEventListener("click", () => skip());
    screenEl.querySelector("#end")!.addEventListener("click", () => {
      workout = goHome(workout);
      sync();
    });
    bindMute(screenEl);
  };

  const renderCheckpoint = () => {
    const message = checkpointMessage(workout.finishedCount, workout.finishedGoal, workout.bonus);
    const filled = workout.bonus || workout.finishedCount >= workout.finishedGoal
      ? workout.finishedGoal
      : workout.finishedCount;
    screenEl.innerHTML = `
      <section class="checkpoint">
        <header class="topbar">
          <button class="icon-btn" id="home-icon" type="button" aria-label="Back to home">${homeIcon()}</button>
          ${muteButton()}
        </header>
        <div class="hero-frame sticker checkpoint-frame">
          <div id="checkpoint-mount"></div>
        </div>
        <div class="slots slots-inline" aria-hidden="true">${slotRow(workout.finishedGoal, filled)}</div>
        <h1>${message.title}</h1>
        <p class="checkpoint-detail">${message.detail}</p>
        ${workout.demoMode ? `<p class="demo-note">Quick demo — your streak stays put.</p>` : ""}
        <div class="checkpoint-actions">
          <button class="btn btn-primary" id="again" type="button">Next Workout</button>
          ${workout.bonus ? `<button class="btn btn-ghost" id="replay" type="button">Replay the Lift!</button>` : ""}
          <button class="btn btn-ghost" id="home" type="button">Home</button>
        </div>
      </section>
    `;
    const mount = svgMount(
      screenEl.querySelector("#checkpoint-mount")!,
      HERO_BOX,
      "xMidYMid meet",
      "Your workout buddy cheering you on",
    );
    hero = mountRig(mount);
    hero.setOutfit(activeHoliday());
    const beginNext = () => {
      audio.unlock();
      moveTime = 0;
      shownSecond = -1;
      workout = { ...workout, lineup: [...progress.routines[progress.equipment]] };
      workout = startWorkout(workout).state;
      sync();
    };
    screenEl.querySelector("#again")!.addEventListener("click", beginNext);
    screenEl.querySelector("#replay")?.addEventListener("click", () => {
      audio.unlock();
      workout = openReplay(workout);
      sync();
    });
    const home = () => {
      workout = goHome(workout);
      sync();
    };
    screenEl.querySelector("#home")!.addEventListener("click", home);
    screenEl.querySelector("#home-icon")!.addEventListener("click", home);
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
    }, reduced, activeHoliday());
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
    if (step.sessionEnded) {
      workout = settle(step.state);
      sync();
      return;
    }
    const changedMove = step.state.phase === "workout" && step.state.index !== workout.index;
    workout = step.state;
    if (changedMove) {
      moveTime = 0;
      shownSecond = -1;
      audio.chime();
      flashCheer();
      paintWorkout();
    }
  };

  const paintWorkout = () => {
    const moves = exercisesFrom(workout.lineup);
    const exercise = moves[workout.index];
    const section = screenEl.querySelector<HTMLElement>(".workout");
    if (!exercise || !section) return;
    section.style.setProperty("--accent", exercise.accent);
    const count = screenEl.querySelector("#count");
    const name = screenEl.querySelector("#move-name");
    const cue = screenEl.querySelector("#cue");
    const dotsEl = screenEl.querySelector("#dots");
    if (count) count.textContent = `Move ${workout.index + 1} of ${moves.length}`;
    if (name) name.textContent = exercise.name;
    if (cue) cue.textContent = exercise.cue;
    if (dotsEl) dotsEl.innerHTML = dots(workout.index, moves);
    if (exercise) stage?.setProp(exercise.prop);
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
      syncWake();
    } else if (event.code === "ArrowRight" && workout.phase === "workout") {
      skip();
    } else if (event.key === "Escape" && workout.phase !== "home") {
      workout = goHome(workout);
      sync();
    }
  });

  applyTheme();
  sync();
  requestAnimationFrame(loop);
}

function streakLabel(days: number): string {
  if (days <= 0) return "0 days";
  return days === 1 ? "1 day" : `${days} days`;
}

function dots(index: number, moves: readonly { name: string }[]): string {
  return moves.map((exercise, i) => {
    const state = i < index ? "done" : i === index ? "now" : "";
    return `<span class="dot ${state}" title="${exercise.name}"></span>`;
  }).join("");
}

function holidayPicker(progress: Progress, active: HolidayId): string {
  const autoLabel = `Auto · ${HOLIDAYS[active].name}`;
  const options = [
    `<option value="auto"${progress.holiday === "auto" ? " selected" : ""}>${autoLabel}</option>`,
    ...HOLIDAY_IDS.map((id) => `<option value="${id}"${progress.holiday === id ? " selected" : ""}>${HOLIDAYS[id].name}</option>`),
  ].join("");
  return `<label class="holiday-badge"><span class="sr-only">Holiday outfit</span><select id="holiday" aria-label="Holiday outfit">${options}</select></label>`;
}

function equipmentPicker(progress: Progress): string {
  const bells = progress.equipment === "dumbbells";
  return `
    <div class="equip" role="group" aria-label="Equipment">
      <button type="button" data-equip="bodyweight" aria-pressed="${bells ? "false" : "true"}">No Weights</button>
      <button type="button" data-equip="dumbbells" aria-pressed="${bells ? "true" : "false"}">
        <span>Light Dumbbells</span>
        <small>5–10 lb · Slow & steady</small>
      </button>
    </div>
  `;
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

function dailyCard(progress: Progress): string {
  const today = todayKey();
  const goal = progress.dailyGoal;
  const count = todayCount(progress, today);
  const awarded = goalAwarded(progress, today);
  const label = dailyGoalLabel(count, goal, awarded);
  const filled = Math.min(goal, Math.max(0, count));
  const choices = GOAL_CHOICES.map((choice) => `
    <button type="button" data-goal="${choice}" aria-pressed="${choice === goal ? "true" : "false"}">${choice}</button>
  `).join("");
  return `
    <section class="daily sticker">
      <div class="slots" aria-hidden="true">${slotRow(goal, filled)}</div>
      <p class="daily-label">${label}</p>
      <div class="goal-pick">
        <span id="goal-label">Workouts a day</span>
        <div class="goal-choices" role="group" aria-labelledby="goal-label">${choices}</div>
      </div>
    </section>
  `;
}

function slotRow(goal: number, filled: number): string {
  return Array.from({ length: goal }, (_, index) => {
    const done = index < filled;
    return `<div class="slot${done ? " filled" : ""}">${slotMark(done)}</div>`;
  }).join("");
}

function slotMark(filled: boolean): string {
  const plate = filled ? "#ffd447" : "#d5e4f2";
  const bar = filled ? "#fffdf8" : "#e7eef6";
  const star = filled ? "#ff5d78" : "#c5d4e4";
  return `<svg viewBox="0 0 72 56" aria-hidden="true"><circle cx="14" cy="34" r="10" fill="${plate}" stroke="#24324b" stroke-width="3"/><circle cx="58" cy="34" r="10" fill="${plate}" stroke="#24324b" stroke-width="3"/><rect x="20" y="29" width="32" height="10" rx="5" fill="${bar}" stroke="#24324b" stroke-width="3"/><path d="M36 6l2.2 4.6 5 .7-3.6 3.5.9 5L36 17.4 31.5 19.8l.9-5-3.6-3.5 5-.7z" fill="${star}" stroke="#24324b" stroke-width="2" stroke-linejoin="round"/></svg>`;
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
