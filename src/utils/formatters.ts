export function formatPrice(value: number, decimals: number): string {
  const safeDecimals = Number.isFinite(decimals) ? Math.max(0, Math.min(8, decimals)) : 2;
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: safeDecimals,
    maximumFractionDigits: safeDecimals,
  }).format(value);
}

export function formatPercent(value: number): string {
  const sign = value >= 0 ? "+" : "";
  return `${sign}${value.toFixed(2)}%`;
}

export function formatClockTime(
  date: Date,
  use24h: boolean,
  showSeconds: boolean,
  timezone: string,
): string {
  const opts: Intl.DateTimeFormatOptions = {
    hour: "2-digit",
    minute: "2-digit",
    hour12: !use24h,
  };
  if (showSeconds) {
    opts.second = "2-digit";
  }
  if (timezone && timezone !== "local") {
    opts.timeZone = timezone;
  }
  try {
    return new Intl.DateTimeFormat("en-GB", opts).format(date);
  } catch {
    return date.toLocaleTimeString();
  }
}

export function formatClockDate(date: Date, locale: string, timezone: string): string {
  const opts: Intl.DateTimeFormatOptions = {
    weekday: "long",
    month: "long",
    day: "numeric",
  };
  if (timezone && timezone !== "local") {
    opts.timeZone = timezone;
  }
  try {
    const formatted = new Intl.DateTimeFormat(locale || "en-US", opts).format(date);
    return formatted.charAt(0).toUpperCase() + formatted.slice(1);
  } catch {
    return date.toDateString();
  }
}
