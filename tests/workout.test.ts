import { describe, expect, it } from "vitest";
import { EXERCISES } from "../src/exercises";
import {
  DEMO_MOVE_MS,
  FULL_MOVE_MS,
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
} from "../src/workout";

describe("workout state machine", () => {
  it("starts on the first move and can pause without burning time", () => {
    let state = initialWorkout();
    expect(state.phase).toBe("home");
    const started = startWorkout(state);
    state = started.state;
    expect(started.justFinished).toBe(false);
    expect(started.sessionEnded).toBe(false);
    expect(state.phase).toBe("workout");
    expect(state.index).toBe(0);
    expect(state.elapsedMs).toBe(0);
    expect(moveDuration(state)).toBe(FULL_MOVE_MS);

    state = togglePause(state);
    expect(state.paused).toBe(true);
    const pausedTick = tick(state, 5_000);
    expect(pausedTick.state.elapsedMs).toBe(0);
    expect(pausedTick.state.index).toBe(0);
    expect(pausedTick.justFinished).toBe(false);

    state = togglePause(pausedTick.state);
    expect(state.paused).toBe(false);
    state = tick(state, 1500).state;
    expect(state.elapsedMs).toBe(1500);
    expect(remainingMs(state)).toBe(FULL_MOVE_MS - 1500);
  });

  it("advances to the next move when the timer finishes, one move at a time", () => {
    let state = startWorkout(initialWorkout()).state;
    const almost = tick(state, FULL_MOVE_MS - 1);
    expect(almost.state.index).toBe(0);
    const rolled = tick(almost.state, 50);
    expect(rolled.state.index).toBe(1);
    expect(rolled.state.elapsedMs).toBe(0);
    expect(rolled.state.phase).toBe("workout");
    expect(rolled.justFinished).toBe(false);
    expect(rolled.sessionEnded).toBe(false);

    const dumped = tick(rolled.state, FULL_MOVE_MS * 10);
    expect(dumped.state.index).toBe(2);
    expect(dumped.state.phase).toBe("workout");
  });

  it("ends the last move on a checkpoint until the daily goal unlocks the sky hoist", () => {
    let state = startWorkout(initialWorkout()).state;
    for (let i = 0; i < EXERCISES.length - 1; i += 1) {
      const step = nextMove(state);
      expect(step.justFinished).toBe(false);
      expect(step.sessionEnded).toBe(false);
      state = step.state;
      expect(state.index).toBe(i + 1);
      expect(state.phase).toBe("workout");
    }
    state = togglePause(state);
    expect(state.paused).toBe(true);
    const finish = nextMove(state);
    expect(finish.justFinished).toBe(true);
    expect(finish.sessionEnded).toBe(true);
    expect(finish.state.phase).toBe("checkpoint");
    expect(finish.state.paused).toBe(false);
    expect(routeFinish(finish.state, false).phase).toBe("checkpoint");
    const hoist = routeFinish(finish.state, true);
    expect(hoist.phase).toBe("finale");
    expect(nextMove(finish.state).sessionEnded).toBe(false);
  });

  it("completes when the final timer ends and lets a demo reach the checkpoint without a streak", () => {
    let state = startWorkout(initialWorkout()).state;
    state = { ...state, index: EXERCISES.length - 1, elapsedMs: FULL_MOVE_MS - 10 };
    const finish = tick(state, 10);
    expect(finish.state.phase).toBe("checkpoint");
    expect(finish.justFinished).toBe(true);
    expect(finish.sessionEnded).toBe(true);

    let demo = setDemoMode(initialWorkout(), true);
    expect(moveDuration(demo)).toBe(DEMO_MOVE_MS);
    demo = startWorkout(demo).state;
    expect(moveDuration(demo)).toBe(DEMO_MOVE_MS);
    demo = { ...demo, index: EXERCISES.length - 1 };
    const demoFinish = tick(demo, DEMO_MOVE_MS);
    expect(demoFinish.state.phase).toBe("checkpoint");
    expect(demoFinish.justFinished).toBe(false);
    expect(demoFinish.sessionEnded).toBe(true);
    expect(routeFinish(demoFinish.state, true).phase).toBe("finale");
    expect(routeFinish(demoFinish.state, false).phase).toBe("checkpoint");
  });

  it("replays the finale without finishing again and can return home", () => {
    const ended = nextMove({
      ...startWorkout(initialWorkout()).state,
      index: EXERCISES.length - 1,
    }).state;
    const finished = routeFinish(ended, true);
    expect(finished.phase).toBe("finale");
    expect(replayFinale(finished).replay).toBe(1);
    expect(replayFinale(finished).phase).toBe("finale");
    const home = goHome(finished);
    expect(home.phase).toBe("home");
    expect(home.index).toBe(0);
    expect(replayFinale(home).replay).toBe(0);
    expect(openReplay(home).phase).toBe("finale");
    expect(openReplay(home).replay).toBe(1);
  });

  it("ignores transport controls before a workout starts", () => {
    const home = initialWorkout();
    expect(tick(home, 1000).state).toEqual(home);
    expect(nextMove(home).state).toEqual(home);
    expect(togglePause(home)).toEqual(home);
  });
});
