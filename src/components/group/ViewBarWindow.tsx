import React, { useRef } from "react";
import { Home, Layers, LayoutGrid, TrendingUp } from "lucide-react";
import { useAppConfig } from "../../hooks/useAppConfig";
import { useWindowAutoSize } from "../../hooks/useWindowAutoSize";
import { tauriBackend } from "../../services/backend";
import { hexToRgba } from "../../utils/styleVars";

interface ViewBarWindowProps {
  monitorId: string;
}

function renderViewIcon(icon: string, size: number) {
  switch (icon) {
    case "trending-up":
      return <TrendingUp size={size} />;
    case "layers":
      return <Layers size={size} />;
    case "grid":
      return <LayoutGrid size={size} />;
    default:
      return <Home size={size} />;
  }
}

export const ViewBarWindow: React.FC<ViewBarWindowProps> = ({ monitorId }) => {
  const { config } = useAppConfig();
  const barRef = useRef<HTMLDivElement>(null);

  const disp = config?.displays[monitorId];
  const sizeKey = disp?.viewBarSize || "M";
  const showLabels = disp?.viewBarShowLabels ?? true;

  useWindowAutoSize({
    ref: barRef,
    enabled: Boolean(config),
    onMeasure: (el) => {
      tauriBackend
        .invoke("resize_viewbar_window", {
          monitorId,
          width: Math.ceil(el.scrollWidth + 2),
          height: Math.ceil(el.offsetHeight + 2),
        })
        .catch(() => {});
    },
    deps: [config?.views.length, sizeKey, showLabels, monitorId],
  });

  if (!config) return null;

  const activeViewId = disp?.viewId || config.general.defaultViewId;
  const iconSize = sizeKey === "XL" ? 18 : sizeKey === "L" ? 16 : 14;

  return (
    <div
      ref={barRef}
      className={`viewbar viewbar--${sizeKey.toLowerCase()}`}
      style={{
        ["--accent" as string]: config.style.accentColor,
        ["--accent-soft" as string]: hexToRgba(config.style.accentColor, 22),
        fontFamily: `'${config.style.fontFamily}', 'JetBrains Mono', monospace`,
      }}
    >
      {config.views.map((view) => {
        const active = view.id === activeViewId;
        return (
          <button
            key={view.id}
            type="button"
            className={`viewbar__btn ${active ? "viewbar__btn--active" : ""}`}
            onClick={() =>
              tauriBackend
                .invoke("set_display_view", { monitorId, viewId: view.id })
                .catch(() => {})
            }
          >
            {renderViewIcon(view.icon, iconSize)}
            {showLabels && <span>{view.name}</span>}
          </button>
        );
      })}
    </div>
  );
};
