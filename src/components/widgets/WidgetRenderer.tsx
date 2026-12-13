import React from "react";
import { WidgetConfig } from "../../types/config";
import { ResolvedWidgetStyle } from "../../utils/styleVars";
import { ClockWidget } from "./ClockWidget";
import { MarketWidget } from "./MarketWidget";
import { WeatherWidget } from "./WeatherWidget";

interface WidgetRendererProps {
  widget: WidgetConfig;
  style: ResolvedWidgetStyle;
  colSpan?: number;
  editMode?: boolean;
  previewMode?: boolean;
  onOpenSettings?: () => void;
}

export const WidgetRenderer: React.FC<WidgetRendererProps> = ({
  widget,
  style,
  colSpan = 1,
  editMode = false,
  previewMode = false,
  onOpenSettings,
}) => {
  if (widget.kind === "clock" && widget.clock) {
    return (
      <ClockWidget
        settings={widget.clock}
        style={style}
        colSpan={colSpan}
        editMode={editMode}
        onOpenSettings={onOpenSettings}
      />
    );
  }
  if (widget.kind === "weather" && widget.weather) {
    return (
      <WeatherWidget
        settings={widget.weather}
        style={style}
        colSpan={colSpan}
        editMode={editMode}
        previewMode={previewMode}
        onOpenSettings={onOpenSettings}
      />
    );
  }
  if (widget.kind === "market" && widget.market) {
    return (
      <MarketWidget
        settings={widget.market}
        style={style}
        colSpan={colSpan}
        editMode={editMode}
        previewMode={previewMode}
        onOpenSettings={onOpenSettings}
      />
    );
  }
  return null;
};
