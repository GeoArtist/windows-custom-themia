import { RefObject, useLayoutEffect } from "react";

interface UseWindowAutoSizeOptions {
  ref: RefObject<HTMLElement | null>;
  enabled: boolean;
  onMeasure: (el: HTMLElement) => void;
  deps: readonly unknown[];
}

/**
 * Keeps a transparent Tauri window tightly sized around its rendered DOM content
 * using ResizeObserver + requestAnimationFrame.
 */
export function useWindowAutoSize({
  ref,
  enabled,
  onMeasure,
  deps,
}: UseWindowAutoSizeOptions): void {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return;

    let rafId = 0;
    const syncSize = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => onMeasure(el));
    };

    syncSize();
    const timer = window.setTimeout(syncSize, 80);
    const ro = new ResizeObserver(syncSize);
    ro.observe(el);

    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref, enabled, ...deps]);
}
