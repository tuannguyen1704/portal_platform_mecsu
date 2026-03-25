/**
 * Nút phóng to cạnh tiêu đề biểu đồ (Overview bar charts).
 */
export default function ChartExpandButton({ onClick, label = 'Phóng to biểu đồ' }) {
  return (
    <button
      type="button"
      className="chart-expand-btn"
      onClick={onClick}
      aria-label={label}
      title={label}
    >
      <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
        <path d="M21 9V3h-6M3 15v6h6" />
      </svg>
    </button>
  );
}
