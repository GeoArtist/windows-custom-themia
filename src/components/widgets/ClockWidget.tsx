import React, { useEffect, useState } from "react";
import { ClockSettings } from "../../types/config";
import { formatClockDate, formatClockTime } from "../../utils/formatters";
import { ResolvedWidgetStyle } from "../../utils/styleVars";
import { WidgetCard } from "./WidgetCard";

interface ClockWidgetProps {
  settings: ClockSettings;
  style: ResolvedWidgetStyle;
  colSpan: number;
  editMode?: boolean;
  onOpenSettings?: () => void;
}

export const ClockWidget: React.FC<ClockWidgetProps> = ({
  settings,
  style,
  colSpan,
  editMode,
  onOpenSettings,
}) => {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const timeText = formatClockTime(now, settings.use24h, settings.showSeconds, settings.timezone);
  const dateText = settings.showDate
    ? formatClockDate(now, settings.dateLocale, settings.timezone)
    : "";

  return (
    <WidgetCard
      title={settings.headerTitle || "ZEGAR"}
      style={style}
      colSpan={colSpan}
      editMode={editMode}
      onOpenSettings={onOpenSettings}
    >
      <div className="clock-widget">
        <div
          className="clock-widget__time"
          style={{ fontSize: `${Math.round(40 * style.fontSizeScale)}px` }}
        >
          {timeText}
        </div>
        {settings.showDate && (
          <div
            className="clock-widget__date"
            style={{
              color: style.mutedTextColor,
              fontSize: `${Math.round(12 * style.fontSizeScale)}px`,
            }}
          >
            {dateText}
          </div>
        )}
      </div>
    </WidgetCard>
  );
};
