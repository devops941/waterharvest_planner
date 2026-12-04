// Formatting utilities for WaterHarvest Planner
// Handles null/undefined/NaN gracefully — returns '—' (em dash) for missing values.

import { format as dateFnsFormat } from "date-fns";

const DASH = "—"; // em dash

function isInvalid(n: number | null | undefined): n is null | undefined {
  return n === null || n === undefined || Number.isNaN(n);
}

/**
 * Format a volume in litres. e.g. 1500 -> "1,500 L"
 */
export function formatLitres(n: number | null | undefined): string {
  if (isInvalid(n)) return DASH;
  return `${n.toLocaleString("en-IN", { maximumFractionDigits: 0 })} L`;
}

/**
 * Format a rainfall amount in millimetres. e.g. 123.5 -> "123.5 mm"
 */
export function formatMm(n: number | null | undefined): string {
  if (isInvalid(n)) return DASH;
  return `${n.toLocaleString("en-IN", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} mm`;
}

/**
 * Format a plain number with commas. e.g. 1234567 -> "1,23,45,67"
 */
export function formatNumber(n: number | null | undefined): string {
  if (isInvalid(n)) return DASH;
  return n.toLocaleString("en-IN");
}

/**
 * Format an area in square metres. e.g. 250 -> "250 m²"
 */
export function formatArea(n: number | null | undefined): string {
  if (isInvalid(n)) return DASH;
  return `${n.toLocaleString("en-IN", { maximumFractionDigits: 1 })} m²`;
}

/**
 * Format a percentage. e.g. 72.5 -> "72.5%"
 */
export function formatPct(n: number | null | undefined): string {
  if (isInvalid(n)) return DASH;
  return `${n.toLocaleString("en-IN", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
}

/**
 * Format an ISO date string as "dd MMM yyyy". e.g. "2026-11-15" -> "15 Nov 2026"
 * Returns DASH if the date is invalid.
 */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return DASH;
  try {
    return dateFnsFormat(new Date(iso), "dd MMM yyyy");
  } catch {
    return DASH;
  }
}
