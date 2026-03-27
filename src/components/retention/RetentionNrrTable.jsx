/**
 * Bảng NET REVENUE RETENTION (NRR).
 */

import { formatRevenueKpi } from "../../utils/formatters";
import { getNrrHeatmapColors } from "../../utils/retentionHeatmap";
import RetentionCohortMetricTable from "./RetentionCohortMetricTable";

function DollarIcon() {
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
        d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
      />
    </svg>
  );
}

export default function RetentionNrrTable({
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
      titlePrefix="NET REVENUE RETENTION (NRR)"
      baselineHeader="DT (T0)"
      formatBaseline={formatRevenueKpi}
      hint="% Doanh thu so với T0"
      headVariant="nrr"
      getHeatmapColors={(pct, lag, maxLag) =>
        getNrrHeatmapColors(pct, lag, maxLag)
      }
      emptyMessage="Không đủ dữ liệu để hiển thị NRR."
      maxLag={maxLag}
      titleIcon={<DollarIcon />}
      onCellClick={onCellClick}
      enableCellClick={typeof onCellClick === "function"}
    />
  );
}
