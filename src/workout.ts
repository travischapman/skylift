import { EXERCISES } from "./exercises";

export const FULL_MOVE_MS = 20_000;
export const DEMO_MOVE_MS = 5_000;

export type Phase = "home" | "workout" | "finale";

export type WorkoutState = {
  phase: Phase;
  index: number;
  elapsedMs: number;
  paused: boolean;
  demoMode: boolean;
  replay: number;
};

export type Transition = {
  state: WorkoutState;
  /** True once, when a full (non-demo) workout first reaches the finale. */
  justFinished: boolean;
};

export function initialWorkout(): WorkoutState {
  return {
    phase: "home",
    index: 0,
    elapsedMs: 0,
    paused: false,
    demoMode: false,
    replay: 0,
  };
}

export function moveDuration(state: WorkoutState): number {
  return state.demoMode ? DEMO_MOVE_MS : FULL_MOVE_MS;
}

function done(state: WorkoutState, justFinished = false): Transition {
  return { state, justFinished };
}

export function setDemoMode(state: WorkoutState, demoMode: boolean): WorkoutState {
  return { ...state, demoMode };
}

export function startWorkout(state: WorkoutState): Transition {
  return done({
    ...state,
    phase: "workout",
    index: 0,
    elapsedMs: 0,
    paused: false,
  });
}

export function togglePause(state: WorkoutState): WorkoutState {
  if (state.phase !== "workout") return state;
  return { ...state, paused: !state.paused };
}

function toFinale(state: WorkoutState): Transition {
  if (state.phase === "finale") return done(state);
  return done(
    { ...state, phase: "finale", paused: false, elapsedMs: 0 },
    !state.demoMode,
  );
}

function advance(state: WorkoutState): Transition {
  if (state.phase !== "workout") return done(state);
  if (state.index >= EXERCISES.length - 1) return toFinale(state);
  return done({
    ...state,
    index: state.index + 1,
    elapsedMs: 0,
    paused: false,
  });
}

/** Skip to the next move, or the finale after the last one. */
export function nextMove(state: WorkoutState): Transition {
  return advance(state);
}

/**
 * Advance the timer. A long gap (a backgrounded tab) completes at most
 * one move so the rest of the workout is not skipped.
 */
export function tick(state: WorkoutState, dtMs: number): Transition {
  if (state.phase !== "workout" || state.paused) return done(state);
  const dt = Math.max(0, dtMs);
  const elapsed = state.elapsedMs + dt;
  const duration = moveDuration(state);
  if (elapsed < duration) return done({ ...state, elapsedMs: elapsed });
  return advance({ ...state, elapsedMs: duration });
}

export function goHome(state: WorkoutState): WorkoutState {
  return {
    ...state,
    phase: "home",
    index: 0,
    elapsedMs: 0,
    paused: false,
  };
}

export function replayFinale(state: WorkoutState): WorkoutState {
  if (state.phase !== "finale") return state;
  return { ...state, replay: state.replay + 1 };
}

export function remainingMs(state: WorkoutState): number {
  return Math.max(0, moveDuration(state) - state.elapsedMs);
}
