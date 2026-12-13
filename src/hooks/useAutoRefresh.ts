import { useEffect } from "react";
import { tauriBackend } from "../services/backend";

/**
 * Periodically triggers `load` and subscribes to the global `"force-refresh-data"` event.
 * Shared across data-fetching widgets (MarketWidget, WeatherWidget).
 */
export function useAutoRefresh(
  load: (force: boolean) => void | Promise<void>,
  intervalSeconds: number,
  minSeconds: number,
  disabled = false,
): void {
  useEffect(() => {
    if (disabled) return;
    void load(false);
    const intervalMs = Math.max(minSeconds, intervalSeconds) * 1000;
    const timer = window.setInterval(() => void load(true), intervalMs);
    const unlistenPromise = tauriBackend.listen("force-refresh-data", () => {
      void load(true);
    });
    return () => {
      window.clearInterval(timer);
      unlistenPromise.then((fn) => fn()).catch(() => {});
    };
  }, [load, intervalSeconds, minSeconds, disabled]);
}
