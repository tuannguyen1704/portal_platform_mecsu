/**
 * Application Constants
 * Single source of truth for all magic strings used across the app
 */

/** Period type values used in filters and data operations */
export const PERIOD_TYPES = {
  DAY: "day",
  MONTH: "month",
  QUARTER: "quarter",
  YEAR: "year",
};

/** Standard product lines (donut "Doanh Số Theo Line") */
export const STANDARD_PRODUCT_LINES = ["M00", "M1", "M6", "MB", "MM"];

/** Segment colors aligned with legacy VARIN-style donut */
export const LINE_DONUT_COLORS = {
  M00: "#3b82f6",
  M1: "#ec4899",
  M6: "#fb923c",
  MB: "#10b981",
  MM: "#8b5cf6",
};

/** Customer type filter values */
export const CUSTOMER_TYPES = {
  ALL: "all",
  NEW: "new",
};

/** Default filter values */
export const DEFAULT_FILTERS = {
  year: new Date().getFullYear(),
  periodType: PERIOD_TYPES.MONTH,
  periodValue: null,
  line: "all",
  customerType: CUSTOMER_TYPES.ALL,
  salePerson: "all",
};
