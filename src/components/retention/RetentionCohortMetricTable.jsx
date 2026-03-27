/**
 * Bảng cohort retention dùng chung (NRR / OR / CR).
 */

import { formatCohortLabel } from "../../utils/retentionCohort";

/**
 * @param {{
 *   displayMode: 'month'|'quarter'|'year';
 *   matrixRows: Array<{ cohortKey: string; baseline: number; percents: number[] }>;
 *   avgPct: number;
 *   titlePrefix: string;
 *   baselineHeader: string;
 *   formatBaseline: (n: number) => string;
 *   hint: string;
 *   headVariant: 'nrr' | 'or' | 'cr';
 *   getHeatmapColors: (percent: number, lag: number, maxLag: number) => { backgroundColor: string; color: string };
 *   emptyMessage?: string;
 *   titleIcon?: import('react').ReactNode;
 *   maxLag: number;
 *   onCellClick?: (payload: { cohortKey: string; lag: number; percent: number }) => void;
 *   enableCellClick?: boolean;
 * }} props
 */
export default function RetentionCohortMetricTable({
  displayMode,
  matrixRows,
  avgPct,
  titlePrefix,
  baselineHeader,
  formatBaseline,
  hint,
  headVariant,
  getHeatmapColors,
  emptyMessage = "Không đủ dữ liệu.",
  titleIcon = null,
  maxLag,
  onCellClick,
  enableCellClick = false,
}) {
  if (!matrixRows?.length) {
    return (
      <div className="retention-cohort-card retention-cohort-card--empty">
        <p className="text-sm text-slate-500">{emptyMessage}</p>
      </div>
    );
  }

  const headClass = `retention-cohort-card__head retention-cohort-card__head--${headVariant}`;
  const variantClass =
    headVariant === "nrr"
      ? "retention-cohort-card--nrr"
      : headVariant === "or"
        ? "retention-cohort-card--or"
        : "retention-cohort-card--cr";
  const cardClass = `retention-cohort-card retention-cohort-card--heatmap ${variantClass}`;

  return (
    <div className={cardClass}>
      <div className={headClass}>
        <div className="retention-cohort-card__title-row">
          {titleIcon ? (
            <span className="retention-cohort-card__title-icon" aria-hidden>
              {titleIcon}
            </span>
          ) : null}
          <h3 className="retention-cohort-card__title">
            {titlePrefix} ~ AVG: {avgPct}%
          </h3>
        </div>
        <span className="retention-cohort-card__hint">{hint}</span>
      </div>
      <div className="retention-cohort-table-wrap">
        <table className="retention-cohort-table retention-cohort-table--heatmap">
          <thead>
            <tr>
              <th className="retention-cohort-table__th-cohort">Cohort</th>
              <th className="retention-cohort-table__th-baseline">{baselineHeader}</th>
              {Array.from({ length: maxLag + 1 }, (_, i) => (
                <th
                  key={i}
                  className={
                    i === 0
                      ? "retention-cohort-table__th-lag retention-cohort-table__th-lag--first"
                      : "retention-cohort-table__th-lag"
                  }
                >
                  T+{i}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {matrixRows.map((row) => (
              <tr key={row.cohortKey}>
                <td className="retention-cohort-table__cohort">
                  {formatCohortLabel(row.cohortKey, displayMode)}
                </td>
                <td className="retention-cohort-table__baseline">
                  {formatBaseline(row.baseline)}
                </td>
                {row.percents.slice(0, maxLag + 1).map((pct, lag) => {
                  const colors = getHeatmapColors(pct, lag, maxLag);
                  const isEmpty = pct === 0;
                  const label = `${Math.round(pct)}%`;
                  const clickable = Boolean(enableCellClick && onCellClick);
                  return (
                    <td
                      key={lag}
                      className={`retention-cohort-table__cell${isEmpty ? " retention-cohort-table__cell--empty" : ""}${lag === 0 ? " retention-cohort-table__cell--lag-first" : ""}${clickable ? " retention-cohort-table__cell--clickable" : ""}`}
                      onClick={
                        clickable
                          ? () =>
                              onCellClick({
                                cohortKey: row.cohortKey,
                                lag,
                                percent: pct,
                              })
                          : undefined
                      }
                      onKeyDown={
                        clickable
                          ? (e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                onCellClick({
                                  cohortKey: row.cohortKey,
                                  lag,
                                  percent: pct,
                                });
                              }
                            }
                          : undefined
                      }
                      role={clickable ? "button" : undefined}
                      tabIndex={clickable ? 0 : undefined}
                    >
                      <span
                        className={`retention-cohort-table__pill${isEmpty ? " retention-cohort-table__pill--empty" : ""}`}
                        style={
                          isEmpty
                            ? undefined
                            : {
                                backgroundColor: colors.backgroundColor,
                                color: colors.color,
                              }
                        }
                      >
                        {label}
                      </span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
