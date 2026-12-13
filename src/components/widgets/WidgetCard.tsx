import React from "react";
import { Settings } from "lucide-react";
import { ResolvedWidgetStyle } from "../../utils/styleVars";

interface WidgetCardProps {
  title?: string;
  headerRight?: React.ReactNode;
  style: ResolvedWidgetStyle;
  colSpan?: number;
  editMode?: boolean;
  onOpenSettings?: () => void;
  children: React.ReactNode;
}

export const WidgetCard: React.FC<WidgetCardProps> = ({
  title,
  headerRight,
  style,
  colSpan = 1,
  editMode = false,
  onOpenSettings,
  children,
}) => {
  return (
    <div
      className={`widget-card ${editMode ? "widget-card--edit" : ""}`}
      style={{
        gridColumn: colSpan > 1 ? `span ${colSpan}` : undefined,
        backgroundColor: style.cardBg,
        border: style.border,
        borderRadius: `${style.borderRadius}px`,
        fontFamily: style.fontFamily,
        color: style.textColor,
        minHeight: style.minHeight ? `${style.minHeight}px` : undefined,
      }}
    >
      {style.showHeader && title && (
        <div
          className="widget-card__header"
          style={{
            backgroundColor: style.headerBg,
            color: style.headerTextColor,
            fontSize: `${Math.round(12 * style.fontSizeScale)}px`,
          }}
        >
          <span className="widget-card__title">{title}</span>
          <div className="widget-card__header-right">
            {headerRight}
            {onOpenSettings && (
              <button
                type="button"
                className="widget-card__gear"
                title="Ustawienia widżetu"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenSettings();
                }}
              >
                <Settings size={11} />
              </button>
            )}
          </div>
        </div>
      )}

      {!style.showHeader && onOpenSettings && (
        <button
          type="button"
          className="widget-card__floating-gear"
          title="Ustawienia widżetu"
          onClick={(e) => {
            e.stopPropagation();
            onOpenSettings();
          }}
        >
          <Settings size={12} />
        </button>
      )}

      <div className="widget-card__body">{children}</div>
    </div>
  );
};
