/**
 * Groupings Module
 * Group and aggregate data by various dimensions
 */

import { PERIOD_TYPES } from "./constants";
import {
  calculateRevenue,
  countUniqueCustomers,
  countUniqueOrders,
  countUniqueSkus,
} from "./aggregations";

/**
 * Group data by a key function (single-pass)
 */
export const groupBy = (data, keyFn) => {
  if (!data || !data.length) return new Map();

  const groups = new Map();

  for (const row of data) {
    const key = keyFn(row);
    if (!groups.has(key)) {
      groups.set(key, []);
    }
    groups.get(key).push(row);
  }

  return groups;
};

/**
 * Group data by period (day/month/quarter/year)
 */
export const groupByPeriod = (data, periodType = PERIOD_TYPES.MONTH) => {
  if (!data || !data.length) return new Map();

  const getPeriodKey = (date) => {
    if (!date) return "unknown";

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    switch (periodType) {
      case PERIOD_TYPES.YEAR:
        return `${year}`;
      case PERIOD_TYPES.QUARTER:
        return `${year}-Q${Math.ceil((date.getMonth() + 1) / 3)}`;
      case PERIOD_TYPES.DAY:
        return `${year}-${month}-${day}`;
      case PERIOD_TYPES.MONTH:
      default:
        return `${year}-${month}`;
    }
  };

  return groupBy(data, (row) => getPeriodKey(row.orderDate));
};

/**
 * Aggregate metrics by period
 */
export const aggregateByPeriod = (data, periodType = PERIOD_TYPES.MONTH) => {
  if (!data || !data.length) return [];

  const groups = groupByPeriod(data, periodType);
  const result = [];

  for (const [period, rows] of groups) {
    const revenue = calculateRevenue(rows);
    const customers = countUniqueCustomers(rows);
    const orders = countUniqueOrders(rows);
    const skus = countUniqueSkus(rows);

    result.push({
      period,
      revenue,
      customers,
      orders,
      skus,
      avgRevenuePerCustomer: customers > 0 ? revenue / customers : 0,
      avgOrderValue: orders > 0 ? revenue / orders : 0,
      avgSkusPerOrder: orders > 0 ? skus / orders : 0,
    });
  }

  result.sort((a, b) => a.period.localeCompare(b.period));
  return result;
};
