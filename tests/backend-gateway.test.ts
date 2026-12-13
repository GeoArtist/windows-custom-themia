import { describe, expect, it } from "vite-plus/test";
import { createConfigSaveQueue } from "../src/services/backend";
import { AppConfig } from "../src/types/config";

function dummyConfig(version: number): AppConfig {
  return { version } as unknown as AppConfig;
}

describe("createConfigSaveQueue (DI serialized persistence)", () => {
  it("coalesces rapid bursts so only the first and final snapshots hit IPC in order", async () => {
    const persisted: number[] = [];
    let releaseFirst: (() => void) | null = null;

    const queue = createConfigSaveQueue((cfg) => {
      persisted.push(cfg.version);
      if (cfg.version === 1) {
        return new Promise<void>((resolve) => {
          releaseFirst = resolve;
        });
      }
      return Promise.resolve();
    });

    const p1 = queue.enqueue(dummyConfig(1));
    expect(queue.isBusy()).toBe(true);

    // Burst while first save is still in-flight
    void queue.enqueue(dummyConfig(2));
    void queue.enqueue(dummyConfig(3));
    const p4 = queue.enqueue(dummyConfig(4));

    releaseFirst!();
    await Promise.all([p1, p4]);

    expect(queue.isBusy()).toBe(false);
    expect(persisted).toEqual([1, 4]);
  });
});
