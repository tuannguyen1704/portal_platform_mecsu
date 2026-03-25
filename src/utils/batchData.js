/**
 * Batch Data Operations
 * Optimized data fetching to avoid n+1 reads from Map indexes
 */

import { getDataForPeriod } from "../services/dataIndexer";
import { firstOrderMatchesNewInPeriod } from "./filterData";

/**
 * Filter rows that belong to "new customers" — customers whose first-ever
 * order day falls inside the selected period.
 * Requires indexes.firstAppearanceDay (Map<orgId, YYYY-MM-DD>).
 *
 * @param {Array} rows
 * @param {Object} filters
 * @returns {Array}
 */
export function filterNewCustomersOnly(rows, filters) {
  if (!rows?.length) return rows ?? [];
  if (filters.customerType !== "new") return rows;
  const { periodType, periodValue, year } = filters;
  const firstDayMap =
    filters._indexes?.firstAppearanceDay ?? new Map();
  return rows.filter((row) => {
    const firstDay = firstDayMap.get(row.organization_id);
    return firstOrderMatchesNewInPeriod(firstDay, periodType, periodValue, year);
  });
}

/**
 * Collect all rows for multiple period keys in a single pass.
 *
 * @param {Object} indexes - IndexManager.getIndexes()
 * @param {string} periodType - "month" | "quarter" | "year" | "day"
 * @param {string[]} periodKeys - Array of period keys
 * @param {Object} [filters] - Optional filters (for customerType="new" filtering)
 * @returns {Map<string, Array>} Map of periodKey → rows array
 */
export function getDataForPeriods(indexes, periodType, periodKeys, filters) {
  if (!indexes || !periodKeys?.length) return new Map();

  let baseIndex;
  switch (periodType) {
    case "year":
      baseIndex = indexes.dataByYear;
      break;
    case "quarter":
      baseIndex = indexes.dataByQuarter;
      break;
    case "month":
      baseIndex = indexes.dataByMonth;
      break;
    case "day":
      baseIndex = indexes.dataByDay;
      break;
    default:
      return new Map();
  }

  const result = new Map();
  for (const key of periodKeys) {
    let lookupKey = key;
    if (periodType === "year") {
      const n = typeof key === "number" ? key : parseInt(String(key), 10);
      if (!Number.isNaN(n)) lookupKey = n;
    }
    let rows =
      baseIndex.get(lookupKey) ??
      baseIndex.get(String(lookupKey)) ??
      [];
    if (filters?.customerType === "new" && indexes?.firstAppearanceDay) {
      rows = rows.filter((row) => {
        const firstDay = indexes.firstAppearanceDay.get(row.organization_id);
        return firstOrderMatchesNewInPeriod(
          firstDay,
          filters.periodType,
          String(lookupKey),
          filters.year,
        );
      });
    }
    result.set(key, rows);
  }
  return result;
}

/**
 * Collect rows for multiple months/quarters at once, returning a single combined array.
 * Use when you need all rows from a window of periods (e.g. 13-month rolling window).
 *
 * @param {Object} indexes - IndexManager.getIndexes()
 * @param {string} periodType - "month" | "quarter"
 * @param {string[]} periodKeys - Array of period keys to fetch
 * @param {Object} [filters] - Optional filters (for customerType="new" filtering)
 * @returns {Array} Combined array of all rows
 */
export function getAllRowsForPeriods(indexes, periodType, periodKeys, filters) {
  const byPeriod = getDataForPeriods(indexes, periodType, periodKeys, filters);
  const combined = [];
  for (const rows of byPeriod.values()) {
    combined.push(...rows);
  }
  return combined;
}

/**
 * Count unique values of a field across multiple periods (batch, no n+1).
 * When customerType="new", counts only new customers for each period independently.
 *
 * @param {Object} indexes - IndexManager.getIndexes()
 * @param {string} periodType - "month" | "quarter"
 * @param {string[]} periodKeys - Array of period keys
 * @param {string} field - Field name to count unique values ("organization_id", "order_id", "part_id")
 * @param {Object} [filters] - Optional filters (for customerType="new" filtering)
 * @returns {number} Unique count
 */
export function countUniqueAcrossPeriods(indexes, periodType, periodKeys, field, filters) {
  if (!indexes || !periodKeys?.length) return 0;
  const byPeriod = getDataForPeriods(indexes, periodType, periodKeys, filters);
  const set = new Set();
  for (const rows of byPeriod.values()) {
    for (const row of rows) {
      const val = row[field];
      if (val) set.add(val);
    }
  }
  return set.size;
}
