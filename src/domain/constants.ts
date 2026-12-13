export const DEFAULT_CARD_WIDTH = 360;
export const DEFAULT_CARD_HEIGHT = 210;
export const DEFAULT_GROUP_WIDTH_2COL = 736;
export const DEFAULT_GROUP_WIDTH_1COL = 368;

export const MIN_WIDGET_WIDTH = 160;
export const MAX_WIDGET_WIDTH = 1400;
export const MIN_WIDGET_HEIGHT = 100;
export const MAX_WIDGET_HEIGHT = 1200;

export const MIN_STANDALONE_WIDTH = 160;
export const MAX_STANDALONE_WIDTH = 1600;
export const MIN_STANDALONE_HEIGHT = 100;
export const MAX_STANDALONE_HEIGHT = 1600;

export const MIN_GROUP_WIDTH = 200;
export const MAX_GROUP_WIDTH = 2400;
export const MIN_GROUP_HEIGHT = 120;
export const MAX_GROUP_HEIGHT = 2200;

export function clampNumber(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
