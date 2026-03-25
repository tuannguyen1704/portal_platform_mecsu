/**
 * KPI Card Component
 */

import {
  formatCurrency,
  formatCompact,
  formatChange,
  formatNumber,
  formatRevenueKpi,
  getChangeColorClass,
} from "../../utils/formatters";

function ChangeBadge({ label, value }) {
  if (value === null || value === undefined || isNaN(value)) {
    return (
      <span className="kpi-card__badge text-xs font-bold px-2 py-1 rounded-full bg-slate-100 text-slate-400">
        {label} —
      </span>
    );
  }
  const arrow = value >= 0 ? "▲" : "▼";
  const tone =
    value >= 0 ? "text-emerald-700 bg-emerald-50" : "text-red-700 bg-red-50";
  return (
    <span className={`kpi-card__badge text-xs font-bold px-2 py-1 rounded-full ${tone}`}>
      {label} {arrow} {formatChange(value, false)}
    </span>
  );
}

export default function KPICard({
  title,
  value,
  change,
  changeType = "mom",
  momChange,
  yoyChange,
  periodType,
  valueMode = "auto",
  icon,
  iconColor = "blue",
  loading = false,
}) {
  const colorClasses = {
    blue: "bg-blue-100 text-blue-600",
    green: "bg-emerald-100 text-emerald-600",
    purple: "bg-violet-100 text-violet-600",
    amber: "bg-amber-100 text-amber-600",
    slate: "bg-slate-100 text-slate-600",
  };

  const formatValue = (val) => {
    if (typeof val === "number") {
      if (valueMode === "revenue") return formatRevenueKpi(val);
      if (valueMode === "number") return formatNumber(val);
      if (val >= 1000000000) return formatCompact(val);
      return formatCurrency(val);
    }
    return val || "0";
  };

  if (loading) {
    return (
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm animate-pulse">
        <div className="flex justify-between items-start mb-4">
          <div className="h-4 bg-slate-200 rounded w-24"></div>
          <div className="h-10 w-10 bg-slate-200 rounded-xl"></div>
        </div>
        <div className="h-8 bg-slate-200 rounded w-32 mb-2"></div>
        <div className="h-6 bg-slate-200 rounded w-20"></div>
      </div>
    );
  }

  return (
    <div className="kpi-card bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
      <div className="flex justify-between items-start mb-2">
        <p className="text-slate-500 text-sm font-medium">{title}</p>
        {icon && (
          <div
            className={`kpi-card__icon-wrap w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${colorClasses[iconColor]}`}
          >
            {icon}
          </div>
        )}
      </div>

      <h3 className="kpi-card__value text-3xl font-bold text-slate-900 mb-2">
        {formatValue(value)}
      </h3>

      {/* Always render the badge row so the card height is stable.
          Năm: only YoY. Tháng/Quý: YoY + MoM/QoQ. */}
      <div className="kpi-card__badges mt-2 flex items-center justify-between gap-2">
        <ChangeBadge label="YoY" value={yoyChange} />
        {periodType !== "year" && (
          <ChangeBadge
            label={periodType === "quarter" ? "QoQ" : "MoM"}
            value={momChange}
          />
        )}
      </div>
    </div>
  );
}
