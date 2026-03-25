/**
 * Chart color utilities — shared across all chart components.
 * Rule: 2025 = xanh dương, 2026 = xanh lá.
 */

import { CHART_COLORS } from "../components/charts/ChartComponents";

export const BLUE = CHART_COLORS[0];
export const GREEN = CHART_COLORS[1];

/** Pre-compiled regex — module level, not re-compiled per call */
const YEAR_RE = /^(\d{4})/;

/**
 * Trả về year number từ period key.
 * Handles "2025-01", "2025-Q1", "2025-01-15", "2025" → 2025
 * Returns null for invalid input.
 */
export function extractYear(period) {
  if (!period || typeof period !== "string") return null;
  const m = YEAR_RE.exec(period);
  return m ? parseInt(m[1], 10) : null;
}

/**
 * Trả về màu bar theo năm chứa trong period key.
 * 2025 → xanh dương (BLUE)
 * 2026+ → xanh lá (GREEN)
 */
export function yearColor(period) {
  const y = extractYear(period);
  if (y === 2026) return GREEN;
  return BLUE;
}

/**
 * Chuyển period key thành label hiển thị cho trục X.
 * "2025-01-15" → "2025-01"
 * "2025-Q1"    → "2025-Q1" (giữ nguyên)
 * "2025-01"    → "2025-01"
 */
export function periodToLabel(period) {
  if (!period || typeof period !== "string") return period;
  if (/^\d{4}-\d{2}(-\d{2})?$/.test(period)) return period.slice(0, 7);
  return period;
}
