/**
 * ORDER RETENTION (OR) — % số đơn so với T0.
 */

import { formatNumber } from "../../utils/formatters";
import { getOrHeatmapColors } from "../../utils/retentionHeatmap";
import RetentionCohortMetricTable from "./RetentionCohortMetricTable";

function CartIcon() {
  return (
    <svg
      className="retention-cohort-card__svg-icon"
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      aria-hidden
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
        d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z"
      />
    </svg>
  );
}

export default function RetentionOrTable({
  displayMode,
  matrixRows,
  avgPct,
  maxLag,
  onCellClick,
}) {
  return (
    <RetentionCohortMetricTable
      displayMode={displayMode}
      matrixRows={matrixRows}
      avgPct={avgPct}
      titlePrefix="ORDER RETENTION (OR)"
      baselineHeader="Đơn (T0)"
      formatBaseline={(n) => `${formatNumber(n, 0)} đơn`}
      hint="% Số đơn so với T0"
      headVariant="or"
      getHeatmapColors={(pct, lag, maxLag) => getOrHeatmapColors(pct, lag, maxLag)}
      emptyMessage="Không đủ dữ liệu để hiển thị OR."
      titleIcon={<CartIcon />}
      maxLag={maxLag}
      onCellClick={onCellClick}
      enableCellClick={typeof onCellClick === "function"}
    />
  );
}
