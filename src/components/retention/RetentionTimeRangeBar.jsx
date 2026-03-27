/**
 * Khung thời gian cohort: 12 tháng / 6 tháng / Theo quý / Theo năm / Tất cả.
 */

const OPTIONS = [
  { id: "12months", label: "12 tháng" },
  { id: "6months", label: "6 tháng" },
  { id: "quarter", label: "Theo quý" },
  { id: "year", label: "Theo năm" },
  { id: "all", label: "Tất cả" },
];

/**
 * @param {{ value: string; onChange: (id: string) => void }} props
 */
export default function RetentionTimeRangeBar({ value, onChange }) {
  return (
    <div className="retention-time-range">
      <span className="retention-time-range__label">Khung thời gian:</span>
      <div
        className="retention-time-range__segment"
        role="tablist"
        aria-label="Khung thời gian cohort"
      >
        {OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            role="tab"
            aria-selected={value === opt.id}
            className={`retention-time-range__btn ${value === opt.id ? "retention-time-range__btn--active" : ""}`}
            onClick={() => onChange(opt.id)}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export { OPTIONS as RETENTION_TIME_RANGE_OPTIONS };
