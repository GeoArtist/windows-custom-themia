import { invoke } from "@tauri-apps/api/core";
import { listen, UnlistenFn } from "@tauri-apps/api/event";
import { AppConfig } from "../types/config";

export interface BackendGateway {
  invoke<T>(command: string, args?: Record<string, unknown>): Promise<T>;
  listen<T>(event: string, handler: (payload: T) => void): Promise<UnlistenFn>;
}

export const tauriBackend: BackendGateway = {
  invoke<T>(command: string, args?: Record<string, unknown>): Promise<T> {
    return invoke<T>(command, args);
  },
  listen<T>(event: string, handler: (payload: T) => void): Promise<UnlistenFn> {
    return listen<T>(event, (ev) => handler(ev.payload));
  },
};

interface ConfigSaveQueue {
  enqueue(next: AppConfig): Promise<void>;
  isBusy(): boolean;
}

/**
 * Serializes rapid config mutations (such as color picker drags) so only the latest
 * snapshot is persisted in-order without out-of-order IPC overwrites.
 */
export function createConfigSaveQueue(
  persist: (config: AppConfig) => Promise<unknown>,
): ConfigSaveQueue {
  let pending: AppConfig | null = null;
  let flushing = false;

  const flush = async (): Promise<void> => {
    if (flushing) return;
    flushing = true;
    try {
      while (pending) {
        const next = pending;
        pending = null;
        await persist(next);
      }
    } finally {
      flushing = false;
    }
  };

  return {
    enqueue(next: AppConfig): Promise<void> {
      pending = next;
      return flush();
    },
    isBusy(): boolean {
      return flushing || pending !== null;
    },
  };
}
