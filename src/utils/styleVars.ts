import { StyleConfig, WidgetStyleOverride } from "../types/config";

export function hexToRgba(hex: string, opacityPercent: number): string {
  const clean = hex.replace("#", "").trim();
  const alpha = Math.max(0, Math.min(1, opacityPercent / 100));
  if (clean.length === 3) {
    const c0 = clean.charAt(0);
    const c1 = clean.charAt(1);
    const c2 = clean.charAt(2);
    const r = parseInt(c0 + c0, 16);
    const g = parseInt(c1 + c1, 16);
    const b = parseInt(c2 + c2, 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
  }
  return `rgba(24, 24, 24, ${alpha.toFixed(3)})`;
}

export interface ResolvedWidgetStyle {
  showHeader: boolean;
  accentColor: string;
  cardBg: string;
  headerBg: string;
  headerTextColor: string;
  border: string;
  borderRadius: number;
  fontFamily: string;
  fontSizeScale: number;
  positiveColor: string;
  negativeColor: string;
  textColor: string;
  mutedTextColor: string;
  minHeight?: number;
}

export function resolveWidgetStyle(
  globalStyle: StyleConfig,
  override?: WidgetStyleOverride,
): ResolvedWidgetStyle {
  const ov = override ?? {};
  const cardBgColor = ov.cardBgColor || globalStyle.cardBgColor;
  const cardBgOpacity = ov.cardBgOpacity ?? globalStyle.cardBgOpacity;
  const headerBgColor = ov.headerBgColor || globalStyle.headerBgColor;
  const headerTextColor = ov.headerTextColor || globalStyle.headerTextColor;
  const borderStyle = ov.borderStyle ?? globalStyle.borderStyle;
  const borderColor = ov.borderColor || globalStyle.borderColor;
  const borderRadius = ov.borderRadius ?? globalStyle.borderRadius;
  const fontFamily = ov.fontFamily || globalStyle.fontFamily;
  const fontSizePercent = ov.fontSizePercent ?? globalStyle.fontSizePercent;
  const positiveColor = ov.positiveColor || globalStyle.positiveColor;
  const negativeColor = ov.negativeColor || globalStyle.negativeColor;

  const border =
    borderStyle === "none"
      ? "1px solid rgba(255, 255, 255, 0.04)"
      : `${globalStyle.borderWidth}px ${borderStyle} ${hexToRgba(
          borderColor,
          globalStyle.borderOpacity,
        )}`;

  return {
    showHeader: ov.showHeader ?? true,
    accentColor: globalStyle.accentColor,
    cardBg: hexToRgba(cardBgColor, cardBgOpacity),
    headerBg: hexToRgba(headerBgColor, globalStyle.headerBgOpacity),
    headerTextColor,
    border,
    borderRadius,
    fontFamily: `'${fontFamily}', 'JetBrains Mono', Consolas, monospace`,
    fontSizeScale: fontSizePercent / 100,
    positiveColor,
    negativeColor,
    textColor: globalStyle.textColor,
    mutedTextColor: globalStyle.mutedTextColor,
    minHeight: ov.minHeight,
  };
}
