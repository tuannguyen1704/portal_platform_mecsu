/**
 * CUSTOMER RETENTION (CR) — % KH quay lại so với T0.
 */

import { formatNumber } from "../../utils/formatters";
import { getCrHeatmapColors } from "../../utils/retentionHeatmap";
import RetentionCohortMetricTable from "./RetentionCohortMetricTable";

function UsersIcon() {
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
        d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"
      />
    </svg>
  );
}

export default function RetentionCrTable({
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
      titlePrefix="CUSTOMER RETENTION (CR)"
      baselineHeader="KH (T0)"
      formatBaseline={(n) => `${formatNumber(n, 0)} KH`}
      hint="% KH quay lại"
      headVariant="cr"
      getHeatmapColors={(pct, lag, maxLag) => getCrHeatmapColors(pct, lag, maxLag)}
      emptyMessage="Không đủ dữ liệu để hiển thị CR."
      titleIcon={<UsersIcon />}
      maxLag={maxLag}
      onCellClick={onCellClick}
      enableCellClick={typeof onCellClick === "function"}
    />
  );
}
