export type WakeLockSentinelLike = {
  release: () => Promise<void>;
  addEventListener?: (type: "release", listener: () => void) => void;
};

export type WakeLockSource = {
  wakeLock?: {
    request: (type: "screen") => Promise<WakeLockSentinelLike>;
  };
};

export type WakeLockController = {
  /** Hold the screen awake while a workout is running, and release otherwise. */
  sync: (active: boolean) => void;
  /** Call when the page becomes visible or hidden. Visible reacquires if a workout is still running. */
  onVisibility: (visible: boolean) => void;
  isHeld: () => boolean;
};

/**
 * Screen Wake Lock for an in-progress workout.
 * Missing APIs and rejected requests are ignored so unsupported browsers stay quiet.
 */
export function createWakeLock(source: WakeLockSource | undefined): WakeLockController {
  let want = false;
  let held: WakeLockSentinelLike | null = null;
  let pending = false;

  const acquire = () => {
    const locks = source?.wakeLock;
    if (!want || !locks || held || pending) return;
    pending = true;
    locks.request("screen").then(
      (sentinel) => {
        pending = false;
        if (!want) {
          sentinel.release().catch(() => {});
          return;
        }
        held = sentinel;
        sentinel.addEventListener?.("release", () => {
          if (held === sentinel) held = null;
        });
      },
      () => {
        pending = false;
        held = null;
      },
    );
  };

  const release = () => {
    const current = held;
    held = null;
    if (!current) return;
    current.release().catch(() => {});
  };

  return {
    sync(active) {
      want = active;
      if (active) acquire();
      else release();
    },
    onVisibility(visible) {
      if (!visible) {
        held = null;
        pending = false;
        return;
      }
      if (want) acquire();
    },
    isHeld: () => held !== null,
  };
}
