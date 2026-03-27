/**
 * Formatting utilities
 */

/**
 * Format number as currency (VND)
 */
export const formatCurrency = (value, decimals = 0) => {
  if (value === null || value === undefined || isNaN(value)) return "0";

  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
};

/**
 * Format number as compact (1K, 1M, etc.)
 */
export const formatCompact = (value) => {
  if (value === null || value === undefined || isNaN(value)) return "0";

  return new Intl.NumberFormat("vi-VN", {
    notation: "compact",
    compactDisplay: "short",
    maximumFractionDigits: 1,
  }).format(value);
};

/**
 * Format number with thousands separator
 */
export const formatNumber = (value, decimals = 0) => {
  if (value === null || value === undefined || isNaN(value)) return "0";

  return new Intl.NumberFormat("vi-VN", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
};

/**
 * Format percentage
 */
export const formatPercentage = (value, decimals = 1) => {
  if (value === null || value === undefined || isNaN(value)) return "0%";
  return `${value >= 0 ? "+" : ""}${value.toFixed(decimals)}%`;
};

/**
 * Format date to Vietnamese format
 */
export const formatDate = (date, format = "short") => {
  if (!date) return "";

  const d = date instanceof Date ? date : new Date(date);

  if (isNaN(d.getTime())) return "";

  if (format === "short") {
    return d.toLocaleDateString("vi-VN");
  }

  if (format === "long") {
    return d.toLocaleDateString("vi-VN", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  }

  if (format === "month") {
    return `Tháng ${d.getMonth() + 1} ${d.getFullYear()}`;
  }

  if (format === "monthShort") {
    return `${d.getMonth() + 1}/${d.getFullYear()}`;
  }

  return d.toLocaleDateString("vi-VN");
};

/**
 * Parse period string to display format
 */
export const formatPeriod = (period, periodType = "month") => {
  if (!period) return "";

  const parts = period.split("-");

  if (periodType === "year") {
    return `Năm ${parts[0]}`;
  }

  if (periodType === "quarter") {
    return `${parts[1]} ${parts[0]}`;
  }

  if (periodType === "month") {
    const month = parseInt(parts[1], 10);
    return `Tháng ${month} ${parts[0]}`;
  }

  if (periodType === "day") {
    const date = new Date(period);
    return formatDate(date, "short");
  }

  return period;
};

/**
 * Nhãn kỳ báo cáo (đồng bộ header / datebox) — hiển thị trong badge "Thời gian báo cáo".
 * Tháng: "Tháng 2/2026" · Quý: "Quý 1/2026" · Năm: "Năm 2026" · Ngày: "Ngày 15/01/2026"
 */
export const formatDashboardFilterSubtitle = (filters) => {
  if (!filters) return "";
  const { periodType, periodValue, year } = filters;

  if (periodType === "year") {
    return `Năm ${year ?? ""}`;
  }
  if (periodType === "month" && periodValue) {
    const [y, m] = String(periodValue).split("-");
    if (y && m) {
      const monthNum = parseInt(m, 10);
      return Number.isFinite(monthNum) ? `Tháng ${monthNum}/${y}` : String(periodValue);
    }
    return String(periodValue);
  }
  if (periodType === "quarter" && periodValue) {
    const m = /^(\d{4})-Q([1-4])$/.exec(String(periodValue));
    return m ? `Quý ${m[2]}/${m[1]}` : String(periodValue);
  }
  if (periodType === "day" && periodValue) {
    const parts = String(periodValue).split("-");
    if (parts.length === 3) {
      return `Ngày ${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return String(periodValue);
  }
  return "";
};

/**
 * Format change indicator
 */
export const formatChange = (value, showSign = true) => {
  if (value === null || value === undefined || isNaN(value)) {
    return showSign ? "—" : "0%";
  }

  const sign = value >= 0 ? "+" : "";
  return `${showSign ? sign : ""}${value.toFixed(1)}%`;
};

/**
 * KPI revenue: VND with automatic unit selection.
 * Values >= 1B: "X Tỷ"
 * Values >= 1M and < 1B: "X Tr"
 * Values < 1M: giữ nguyên số (vd. 800.000 → 800.000)
 */
export const formatRevenueKpi = (value) => {
  if (value == null || isNaN(value)) return "0";

  const billion = 1_000_000_000;
  const million = 1_000_000;

  if (value >= billion) {
    const inBillions = value / billion;
    const isInteger = inBillions === Math.floor(inBillions);
    const formatted = new Intl.NumberFormat("vi-VN", {
      maximumFractionDigits: isInteger ? 0 : 1,
      minimumFractionDigits: 0,
    }).format(inBillions);
    return `${formatted} Tỷ`;
  }

  if (value >= million) {
    const inMillions = value / million;
    const formatted = new Intl.NumberFormat("vi-VN", {
      maximumFractionDigits: 1,
      minimumFractionDigits: 0,
    }).format(inMillions);
    return `${formatted} Tr`;
  }

  // < 1 triệu → giữ nguyên số (vd. 800.000)
  return new Intl.NumberFormat("vi-VN").format(value);
};

/** Format TB/Đơn — không có phần thập phân */
export const formatRevenueKpiInteger = (value) => {
  if (value == null || isNaN(value)) return "0";

  const billion = 1_000_000_000;
  const million = 1_000_000;

  if (value >= billion) {
    const inBillions = value / billion;
    const formatted = new Intl.NumberFormat("vi-VN", {
      maximumFractionDigits: 0,
    }).format(Math.round(inBillions));
    return `${formatted} Tỷ`;
  }

  if (value >= million) {
    const inMillions = value / million;
    const formatted = new Intl.NumberFormat("vi-VN", {
      maximumFractionDigits: 0,
    }).format(Math.round(inMillions));
    return `${formatted} Tr`;
  }

  // < 1 triệu (vd. TB/Đơn ~848.801 VND) — chỉ số nguyên, không phần thập phân
  return new Intl.NumberFormat("vi-VN", {
    maximumFractionDigits: 0,
  }).format(Math.round(value));
};

/**
 * Get change color class
 */
export const getChangeColorClass = (value) => {
  if (value === null || value === undefined || isNaN(value)) {
    return "text-slate-400";
  }
  return value >= 0 ? "text-emerald-600" : "text-red-600";
};

/**
 * Truncate text with ellipsis
 */
export const truncateText = (text, maxLength = 50) => {
  if (!text) return "";
  if (text.length <= maxLength) return text;
  return `${text.substring(0, maxLength)}...`;
};
