/**
 * Ngày / Tháng / Quý / Năm — độc lập trên từng card biểu đồ Overview.
 */

import { PERIOD_TYPES } from "../../utils/constants";

const OPTIONS = [
  { id: PERIOD_TYPES.DAY, label: "Ngày" },
  { id: PERIOD_TYPES.MONTH, label: "Tháng" },
  { id: PERIOD_TYPES.QUARTER, label: "Quý" },
  { id: PERIOD_TYPES.YEAR, label: "Năm" },
];

export default function ChartPeriodToggle({ value, onChange, className = "" }) {
  return (
    <div
      className={`chart-period-toggle inline-flex shrink-0 flex-wrap items-center gap-0 rounded-lg border border-slate-200 bg-slate-50/90 p-0.5 shadow-sm ${className}`}
      role="group"
      aria-label="Độ phân giải biểu đồ"
    >
      {OPTIONS.map((opt) => (
        <button
          key={opt.id}
          type="button"
          onClick={() => onChange(opt.id)}
          className={`rounded-md px-2 py-1 text-[11px] font-semibold transition-all duration-200 sm:text-xs ${
            value === opt.id
              ? "bg-sky-100 text-sky-900 ring-1 ring-sky-400/80 shadow-sm"
              : "text-slate-600 hover:bg-white hover:text-slate-900"
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
