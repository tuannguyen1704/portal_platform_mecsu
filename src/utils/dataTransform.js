/**
 * Logic Layer - Data Transformation Utilities
 *
 * BARREL FILE — re-exports from specialized modules.
 * Old monolithic implementation has been split into:
 *   aggregations.js   — basic metric calculations
 *   groupings.js      — group & aggregate by period
 *   businessMetrics.js — revenue by dimension, customer stats
 *   batchData.js      — batch index reads (avoids n+1)
 *   constants.js      — PERIOD_TYPES, CUSTOMER_TYPES, etc.
 *
 * This file keeps backward compatibility for existing imports while
 * delegating to the appropriate specialized module.
 */

// ── Constants ──────────────────────────────────────────────────────────────
export {
  PERIOD_TYPES,
  CUSTOMER_TYPES,
  STANDARD_PRODUCT_LINES,
  LINE_DONUT_COLORS,
  DEFAULT_FILTERS,
} from "./constants";

// ── Batch Data (index reads) ─────────────────────────────────────────────────
export {
  getDataForPeriods,
  getAllRowsForPeriods,
  countUniqueAcrossPeriods,
} from "./batchData";

// ── Aggregations ─────────────────────────────────────────────────────────────
export {
  calculateRevenue,
  countUniqueCustomers,
  countUniqueOrders,
  countUniqueSkus,
  calculateChange,
} from "./aggregations";

// ── Groupings ────────────────────────────────────────────────────────────────
export { groupBy, groupByPeriod, aggregateByPeriod } from "./groupings";

// ── Business Metrics ─────────────────────────────────────────────────────────
export {
  canonicalStandardLine,
  buildStandardLineDonutData,
  calculateRevenueByLine,
  calculateRevenueBySalePerson,
  calculateRevenueByCustomer,
  calculateOrdersByCustomer,
  calculateRevenueByProduct,
  calculateOrdersByProduct,
  calculateCustomersByProduct,
  calculateRevenueByBrand,
  calculateSkusByBrand,
  getCustomerDetailMetrics,
  aggregateCustomerSalesByPeriod,
} from "./businessMetrics";

// ── Chart Series (uses batch reads + period constants) ───────────────────────
import { PERIOD_TYPES } from "./constants";
import { getDataForPeriod } from "../services/dataIndexer";
import {
  getDataForPeriods,
  getAllRowsForPeriods,
  countUniqueAcrossPeriods,
} from "./batchData";
import {
  calculateRevenue,
  countUniqueCustomers,
  countUniqueOrders,
  countUniqueSkus,
} from "./aggregations";
import { aggregateByPeriod } from "./groupings";
import { firstOrderMatchesNewInPeriod } from "./filterData";

/** Resolve YYYY-MM anchor for charts from global filters (rolling windows). */
export const resolveChartEndMonthKey = (filters, indexManager) => {
  if (!filters || !indexManager?.getMonthsForYear) return null;
  const { periodType, periodValue, year } = filters;

  if (periodType === PERIOD_TYPES.MONTH && periodValue) {
    return periodValue;
  }
  if (periodType === PERIOD_TYPES.QUARTER && periodValue) {
    const m = periodValue.match(/^(\d{4})-Q([1-4])$/);
    if (m) {
      const y = m[1];
      const q = parseInt(m[2], 10);
      const lastM = q * 3;
      return `${y}-${String(lastM).padStart(2, "0")}`;
    }
  }
  if (periodType === PERIOD_TYPES.YEAR) {
    const months = indexManager.getMonthsForYear(year);
    if (months.length) return months[months.length - 1];
    return `${year}-12`;
  }
  return null;
};

/** Quarter kết thúc cửa sổ biểu đồ theo filter (YYYY-Q1…Q4). */
export const resolveChartEndQuarterKey = (filters, indexManager) => {
  if (!filters || !indexManager?.getQuartersForYear) return null;
  const { periodType, periodValue, year } = filters;

  if (periodType === PERIOD_TYPES.QUARTER && periodValue) {
    return periodValue;
  }
  if (periodType === PERIOD_TYPES.MONTH && periodValue) {
    const m = periodValue.match(/^(\d{4})-(\d{2})$/);
    if (m) {
      const y = parseInt(m[1], 10);
      const month = parseInt(m[2], 10);
      const q = Math.ceil(month / 3);
      return `${y}-Q${q}`;
    }
  }
  if (periodType === PERIOD_TYPES.YEAR) {
    const quarters = indexManager.getQuartersForYear(year);
    if (quarters.length) return quarters[quarters.length - 1];
    return `${year}-Q4`;
  }
  if (periodType === PERIOD_TYPES.DAY && periodValue) {
    const m = periodValue.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (m) {
      const y = parseInt(m[1], 10);
      const mo = parseInt(m[2], 10);
      const q = Math.ceil(mo / 3);
      return `${y}-Q${q}`;
    }
  }
  return null;
};

/** Năm dùng cho biểu đồ khi periodType === 'year'. */
export const resolveChartYearForYearMode = (filters) => {
  if (!filters) return null;
  const pv = filters.periodValue;
  if (pv != null && pv !== "" && /^\d{4}$/.test(String(pv))) {
    const n = parseInt(String(pv), 10);
    if (!Number.isNaN(n)) return n;
  }
  const y = filters.year;
  if (y == null || y === "") return null;
  if (typeof y === "number") return Number.isNaN(y) ? null : y;
  const n = parseInt(String(y), 10);
  return Number.isNaN(n) ? null : n;
};

function formatQuarterKey(year, q) {
  return `${year}-Q${q}`;
}

/** Unique customers across quarter keys — dùng batch reads. */
export const countUniqueCustomersAcrossQuarters = (
  indexes,
  quarterKeys,
  filters,
) => {
  if (!indexes || !quarterKeys?.length) return 0;

  let maxYear = 0;
  for (const key of quarterKeys) {
    const m = key.match(/^(\d{4})-Q[1-4]$/);
    if (m) {
      const y = parseInt(m[1], 10);
      if (y > maxYear) maxYear = y;
    }
  }

  // Lấy tất cả rows trong 1 batch call
  const byPeriod = getDataForPeriods(
    indexes,
    PERIOD_TYPES.QUARTER,
    quarterKeys,
    filters,
  );
  const set = new Set();

  for (const [key, rows] of byPeriod) {
    const m = key.match(/^(\d{4})-Q[1-4]$/);
    if (!m) continue;
    const y = parseInt(m[1], 10);

    if (y === maxYear) {
      // Năm hiện tại: chỉ lấy quý lớn nhất
      const maxQKey = Math.max(
        ...quarterKeys
          .filter((k) => {
            const mm = k.match(/^(\d{4})-Q([1-4])$/);
            return mm && parseInt(mm[1], 10) === maxYear;
          })
          .map((k) => parseInt(k.match(/Q([1-4])$/)?.[1] ?? "1", 10)),
      );
      const targetKey = `${maxYear}-Q${maxQKey}`;
      if (key === targetKey) {
        for (const row of rows) {
          if (row.organization_id) set.add(row.organization_id);
        }
      }
    } else {
      // Năm trước: gom tất cả quý
      for (const row of rows) {
        if (row.organization_id) set.add(row.organization_id);
      }
    }
  }

  return set.size;
};

/**
 * Unique customers across many month keys — batch read, no n+1.
 * 1 call thay vì N calls.
 */
export const countUniqueCustomersAcrossMonths = (
  indexes,
  monthKeys,
  filters,
) => {
  if (!indexes || !monthKeys?.length) return 0;
  return countUniqueAcrossPeriods(
    indexes,
    PERIOD_TYPES.MONTH,
    monthKeys,
    "organization_id",
    filters,
  );
};

/**
 * Rolling month series — batch read all months in one call.
 *
 * @param {Object} indexes
 * @param {string} endMonthKey
 * @param {number} spanMonths
 * @param {Object} [filters] - filters object (for customerType="new" filtering)
 */
export const buildRollingMonthSeries = (
  indexes,
  endMonthKey,
  spanMonths = 13,
  filters,
) => {
  if (!indexes || !endMonthKey || typeof endMonthKey !== "string") return [];
  const parts = endMonthKey.split("-");
  if (parts.length < 2) return [];
  let y = parseInt(parts[0], 10);
  let m = parseInt(parts[1], 10);
  if (Number.isNaN(y) || Number.isNaN(m)) return [];

  const keys = [];
  for (let i = 0; i < spanMonths; i++) {
    keys.unshift(`${y}-${String(m).padStart(2, "0")}`);
    m -= 1;
    if (m < 1) {
      m = 12;
      y -= 1;
    }
  }

  // Batch fetch all months at once
  const byPeriod = getDataForPeriods(
    indexes,
    PERIOD_TYPES.MONTH,
    keys,
    filters,
  );

  return keys.map((period) => {
    const rows = byPeriod.get(period) || [];
    const revenue = calculateRevenue(rows);
    const customers = countUniqueCustomers(rows);
    const orders = countUniqueOrders(rows);
    const skus = countUniqueSkus(rows);
    return {
      period,
      name: period,
      revenue,
      customers,
      orders,
      skus,
      avgRevenuePerCustomer: customers > 0 ? revenue / customers : 0,
    };
  });
};

/** Year total series — single period, no batch needed. */
export const buildYearTotalChartSeries = (indexes, year) => {
  const y = typeof year === "number" ? year : parseInt(String(year), 10);
  if (!indexes || Number.isNaN(y)) return [];
  const rows = getDataForPeriod(indexes, PERIOD_TYPES.YEAR, String(y)) || [];
  const label = String(y);
  const revenue = calculateRevenue(rows);
  const customers = countUniqueCustomers(rows);
  return [
    {
      period: label,
      name: label,
      revenue,
      customers,
      orders: countUniqueOrders(rows),
      skus: countUniqueSkus(rows),
      avgRevenuePerCustomer: customers > 0 ? revenue / customers : 0,
    },
  ];
};

/**
 * Rolling quarter series — batch reads cho cumulative + prev-year.
 *
 * @param {Object} indexes
 * @param {string} selectedQuarterKey
 * @param {Object} [filters] - filters object (for customerType="new" filtering)
 */
export const buildRollingQuarterSeries = (
  indexes,
  selectedQuarterKey,
  filters,
) => {
  if (!indexes || !selectedQuarterKey || typeof selectedQuarterKey !== "string")
    return [];
  const m = selectedQuarterKey.match(/^(\d{4})-Q([1-4])$/);
  if (!m) return [];
  const selY = parseInt(m[1], 10);
  const selQ = parseInt(m[2], 10);
  if (Number.isNaN(selY) || Number.isNaN(selQ)) return [];

  // Quý năm hiện tại: Q1 → selQ
  const selYearQuarters = [];
  for (let q = 1; q <= selQ; q++) {
    selYearQuarters.push({
      key: formatQuarterKey(selY, q),
      isSelected: q === selQ,
      isCurrentYear: true,
    });
  }

  const prevY = selY - 1;
  const prevAll = [1, 2, 3, 4].map((q) => formatQuarterKey(prevY, q));

  // Batch check prev year has all 4 quarters
  const prevByPeriod = getDataForPeriods(
    indexes,
    PERIOD_TYPES.QUARTER,
    prevAll,
    filters,
  );
  const prevHasAll = prevAll.every(
    (k) => (prevByPeriod.get(k) || []).length > 0,
  );

  let orderedQuarters = [...selYearQuarters];
  if (prevHasAll) {
    orderedQuarters = prevAll
      .map((key) => ({
        key,
        isSelected: false,
        isCurrentYear: false,
      }))
      .concat(orderedQuarters);
  }

  // Batch fetch all quarters at once
  const allKeys = orderedQuarters.map((q) => q.key);
  const byPeriod = getDataForPeriods(
    indexes,
    PERIOD_TYPES.QUARTER,
    allKeys,
    filters,
  );

  // Hàm tính metric cộng dồn trong một năm: Q1 → Q2 → Q3 → Q4
  const computeCumulative = (year, upToQ, passFilters) => {
    const cumKeys = [];
    for (let q = 1; q <= upToQ; q++) {
      cumKeys.push(formatQuarterKey(year, q));
    }
    const cumByPeriod = getDataForPeriods(
      indexes,
      PERIOD_TYPES.QUARTER,
      cumKeys,
      passFilters,
    );
    let revenue = 0;
    let customersSet = new Set();
    let ordersSet = new Set();
    let skusSet = new Set();
    for (const rows of cumByPeriod.values()) {
      revenue += calculateRevenue(rows);
      for (const r of rows) {
        if (r.organization_id) customersSet.add(r.organization_id);
        if (r.order_id) ordersSet.add(r.order_id);
        if (r.part_id) skusSet.add(r.part_id);
      }
    }
    return {
      revenue,
      customers: customersSet.size,
      orders: ordersSet.size,
      skus: skusSet.size,
    };
  };

  return orderedQuarters.map(({ key, isSelected, isCurrentYear }) => {
    const isPrevYear = !isCurrentYear;
    let revenue, customers, orders, skus;

    if (isPrevYear) {
      const rows = byPeriod.get(key) || [];
      revenue = calculateRevenue(rows);
      customers = countUniqueCustomers(rows);
      orders = countUniqueOrders(rows);
      skus = countUniqueSkus(rows);
    } else {
      const q = parseInt(key.match(/Q([1-4])$/)?.[1] ?? "1", 10);
      const cum = computeCumulative(selY, q, filters);
      revenue = cum.revenue;
      customers = cum.customers;
      orders = cum.orders;
      skus = cum.skus;
    }

    return {
      period: key,
      name: key,
      revenue,
      customers,
      orders,
      skus,
      avgRevenuePerCustomer: customers > 0 ? revenue / customers : 0,
      _isSelected: isSelected,
      _isCurrentYear: isCurrentYear,
    };
  });
};

// ── KPI & Chart Helpers ───────────────────────────────────────────────────────

export const getDashboardStats = (data) => {
  if (!data || !data.length) {
    return {
      totalRevenue: 0,
      totalCustomers: 0,
      totalOrders: 0,
      totalSkus: 0,
      avgRevenuePerCustomer: 0,
      avgOrderValue: 0,
    };
  }

  return {
    totalRevenue: calculateRevenue(data),
    totalCustomers: countUniqueCustomers(data),
    totalOrders: countUniqueOrders(data),
    totalSkus: countUniqueSkus(data),
    avgRevenuePerCustomer: calculateRevenue(data) / countUniqueCustomers(data),
    avgOrderValue: calculateRevenue(data) / countUniqueOrders(data),
  };
};

export const getChartDataByPeriod = (data, periodType = PERIOD_TYPES.MONTH) => {
  if (!data || !data.length)
    return { labels: [], revenue: [], customers: [], orders: [], skus: [] };

  const aggregated = aggregateByPeriod(data, periodType);

  return {
    labels: aggregated.map((item) => item.period),
    revenue: aggregated.map((item) => item.revenue),
    customers: aggregated.map((item) => item.customers),
    orders: aggregated.map((item) => item.orders),
    skus: aggregated.map((item) => item.skus),
  };
};

export const calculateMoMChange = (currentValue, previousValue) => {
  if (!previousValue || previousValue === 0) return null;
  return ((currentValue - previousValue) / previousValue) * 100;
};

export const calculateYoYChange = (currentValue, previousYearValue) => {
  if (!previousYearValue || previousYearValue === 0) return null;
  return ((currentValue - previousYearValue) / previousYearValue) * 100;
};

export const getPeriodComparison = (
  indexes,
  currentPeriod,
  previousPeriod,
  periodType,
) => {
  const currentData = getDataForPeriod(indexes, periodType, currentPeriod);
  const previousData = getDataForPeriod(indexes, periodType, previousPeriod);

  const currentStats = getDashboardStats(currentData);
  const previousStats = getDashboardStats(previousData);

  return {
    current: currentStats,
    previous: previousStats,
    changes: {
      revenue: calculateMoMChange(
        currentStats.totalRevenue,
        previousStats.totalRevenue,
      ),
      customers: calculateMoMChange(
        currentStats.totalCustomers,
        previousStats.totalCustomers,
      ),
      orders: calculateMoMChange(
        currentStats.totalOrders,
        previousStats.totalOrders,
      ),
      skus: calculateMoMChange(currentStats.totalSkus, previousStats.totalSkus),
    },
  };
};
