import { describe, expect, it } from "vitest";
import { createWakeLock, type WakeLockSentinelLike } from "../src/wakeLock";

function flush(): Promise<void> {
  return Promise.resolve();
}

describe("screen wake lock", () => {
  it("requests a lock while a workout runs and releases it when the workout stops", async () => {
    const requests: string[] = [];
    let released = 0;
    const lock = createWakeLock({
      wakeLock: {
        async request(type) {
          requests.push(type);
          const sentinel: WakeLockSentinelLike = {
            release: async () => {
              released += 1;
            },
          };
          return sentinel;
        },
      },
    });

    lock.sync(true);
    await flush();
    expect(requests).toEqual(["screen"]);
    expect(lock.isHeld()).toBe(true);

    lock.sync(true);
    await flush();
    expect(requests).toHaveLength(1);

    lock.sync(false);
    await flush();
    expect(released).toBe(1);
    expect(lock.isHeld()).toBe(false);
  });

  it("reacquires the lock when the page returns while a workout is still running", async () => {
    const requests: string[] = [];
    const lock = createWakeLock({
      wakeLock: {
        async request(type) {
          requests.push(type);
          return { release: async () => {} };
        },
      },
    });

    lock.sync(true);
    await flush();
    lock.onVisibility(false);
    expect(lock.isHeld()).toBe(false);
    lock.onVisibility(true);
    await flush();
    expect(requests).toEqual(["screen", "screen"]);
    expect(lock.isHeld()).toBe(true);

    lock.sync(false);
    lock.onVisibility(true);
    await flush();
    expect(requests).toHaveLength(2);
  });

  it("does nothing when the browser has no wake lock", async () => {
    const lock = createWakeLock({});
    expect(() => {
      lock.sync(true);
      lock.onVisibility(false);
      lock.onVisibility(true);
      lock.sync(false);
    }).not.toThrow();
    await flush();
    expect(lock.isHeld()).toBe(false);

    const rejecting = createWakeLock({
      wakeLock: {
        async request() {
          throw new Error("not allowed");
        },
      },
    });
    rejecting.sync(true);
    await flush();
    expect(rejecting.isHeld()).toBe(false);
  });
});
