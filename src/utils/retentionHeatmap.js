/**
 * Heatmap cohort retention — NRR (doanh thu), OR/CR (đơn & KH) theo VARIN.
 */

function interpolateColor(color1, color2, min, max, value) {
  if (value <= min) return color1;
  if (value >= max) return color2;
  const ratio = (value - min) / (max - min);
  const hex = (x) => {
    const s = Math.round(x).toString(16);
    return s.length === 1 ? `0${s}` : s;
  };
  const r1 = parseInt(color1.substring(1, 3), 16);
  const g1 = parseInt(color1.substring(3, 5), 16);
  const b1 = parseInt(color1.substring(5, 7), 16);
  const r2 = parseInt(color2.substring(1, 3), 16);
  const g2 = parseInt(color2.substring(3, 5), 16);
  const b2 = parseInt(color2.substring(5, 7), 16);
  const r = Math.ceil(r1 * (1 - ratio) + r2 * ratio);
  const g = Math.ceil(g1 * (1 - ratio) + g2 * ratio);
  const b = Math.ceil(b1 * (1 - ratio) + b2 * ratio);
  return `#${hex(r)}${hex(g)}${hex(b)}`;
}

/**
 * Thang màu xanh / vàng cho OR & CR (không phải doanh thu) — giống VARIN retention.js.
 * T+0 = 100% xử lý riêng (navy) ở getOrHeatmapColors / getCrHeatmapColors.
 */
function nonRevenueBodyColors(percent) {
  if (percent === 0) {
    return { backgroundColor: "#ffffff", color: "#e5e7eb" };
  }
  if (percent > 100) {
    const t = Math.min(percent, 150);
    return {
      backgroundColor: interpolateColor("#225EA8", "#081D58", 100, 150, t),
      color: "#ffffff",
    };
  }
  const p = Math.min(percent, 100);
  if (p <= 25) {
    return {
      backgroundColor: interpolateColor("#FFFFD9", "#EDF8B1", 0, 25, p),
      color: "#374151",
    };
  }
  if (p <= 50) {
    const bg = interpolateColor("#EDF8B1", "#41B6C4", 25, 50, p);
    return {
      backgroundColor: bg,
      color: p >= 45 ? "#ffffff" : "#374151",
    };
  }
  if (p <= 75) {
    return {
      backgroundColor: interpolateColor("#41B6C4", "#225EA8", 50, 75, p),
      color: "#ffffff",
    };
  }
  return {
    backgroundColor: interpolateColor("#225EA8", "#081D58", 75, 100, p),
    color: "#ffffff",
  };
}

/**
 * NRR — mockup: T+0 = 100% nền cam/tan baseline; thấp đỏ đậm; 80–99 cam; >100 xanh.
 * @param {number} percent
 * @param {number} [lag]
 */
export function getNrrHeatmapColors(percent, lag = 0) {
  if (percent === 0) {
    return { backgroundColor: "#ffffff", color: "#e5e7eb" };
  }

  if (lag === 0 && percent >= 99.5 && percent <= 100.5) {
    return { backgroundColor: "#edd3a8", color: "#5c3d1e" };
  }
  if (lag > 0 && percent >= 99 && percent <= 101) {
    return { backgroundColor: "#e5c99a", color: "#5c4033" };
  }

  if (percent < 15) {
    const bgColor = interpolateColor("#7f1d1d", "#991b1b", 0, 15, percent);
    return { backgroundColor: bgColor, color: "#fef2f2" };
  }

  if (percent < 60) {
    const bgColor = interpolateColor("#991b1b", "#c2410c", 15, 60, percent);
    return { backgroundColor: bgColor, color: "#fff7ed" };
  }

  if (percent < 90) {
    const bgColor = interpolateColor("#c2410c", "#ea580c", 60, 90, percent);
    return { backgroundColor: bgColor, color: percent >= 75 ? "#431407" : "#fff7ed" };
  }

  if (percent <= 100) {
    const bgColor = interpolateColor("#ea580c", "#f5d0a8", 90, 100, percent);
    return { backgroundColor: bgColor, color: percent >= 95 ? "#422006" : "#7c2d12" };
  }

  if (percent <= 125) {
    const bgColor = interpolateColor("#d9f99d", "#84cc16", 100, 125, percent);
    return { backgroundColor: bgColor, color: "#365314" };
  }

  if (percent <= 150) {
    const bgColor = interpolateColor("#65a30d", "#15803d", 125, 150, percent);
    return { backgroundColor: bgColor, color: "#ffffff" };
  }

  const t = Math.min(percent, 220);
  const bgColor = interpolateColor("#15803d", "#052e16", 150, 220, t);
  return { backgroundColor: bgColor, color: "#ecfdf5" };
}

/**
 * ORDER RETENTION — ô T+0 = 100% nền navy (#1a237e).
 * @param {number} percent
 * @param {number} lag
 * @param {number} maxLag
 */
export function getOrHeatmapColors(percent, lag = 0, maxLag = Infinity) {
  if (percent === 0) {
    return { backgroundColor: "#ffffff", color: "#e5e7eb" };
  }
  if (lag === 0 && percent >= 99.5) {
    return { backgroundColor: "#1a237e", color: "#ffffff" };
  }
  return nonRevenueBodyColors(percent);
}

/** CUSTOMER RETENTION — cùng thang màu OR (mockup VARIN).
 * @param {number} percent
 * @param {number} lag
 * @param {number} maxLag
 */
export function getCrHeatmapColors(percent, lag = 0, maxLag = Infinity) {
  return getOrHeatmapColors(percent, lag, maxLag);
}
