/**
 * Unit Tests for constants module
 */
import { describe, it, expect } from "vitest";
import {
  PERIOD_TYPES,
  CUSTOMER_TYPES,
  STANDARD_PRODUCT_LINES,
  LINE_DONUT_COLORS,
  DEFAULT_FILTERS,
} from "./constants";

describe("PERIOD_TYPES", () => {
  it("has all 4 period types", () => {
    expect(PERIOD_TYPES.DAY).toBe("day");
    expect(PERIOD_TYPES.MONTH).toBe("month");
    expect(PERIOD_TYPES.QUARTER).toBe("quarter");
    expect(PERIOD_TYPES.YEAR).toBe("year");
  });

  it("values are unique strings", () => {
    const values = Object.values(PERIOD_TYPES);
    expect(new Set(values).size).toBe(values.length);
  });
});

describe("CUSTOMER_TYPES", () => {
  it("has all customer types", () => {
    expect(CUSTOMER_TYPES.ALL).toBe("all");
    expect(CUSTOMER_TYPES.NEW).toBe("new");
  });
});

describe("STANDARD_PRODUCT_LINES", () => {
  it("contains expected product lines", () => {
    expect(STANDARD_PRODUCT_LINES).toContain("M00");
    expect(STANDARD_PRODUCT_LINES).toContain("M1");
    expect(STANDARD_PRODUCT_LINES).toContain("M6");
    expect(STANDARD_PRODUCT_LINES).toContain("MB");
    expect(STANDARD_PRODUCT_LINES).toContain("MM");
  });

  it("has 5 product lines", () => {
    expect(STANDARD_PRODUCT_LINES.length).toBe(5);
  });
});

describe("LINE_DONUT_COLORS", () => {
  it("has color for every standard product line", () => {
    for (const line of STANDARD_PRODUCT_LINES) {
      expect(LINE_DONUT_COLORS[line]).toBeDefined();
      expect(typeof LINE_DONUT_COLORS[line]).toBe("string");
      expect(LINE_DONUT_COLORS[line]).toMatch(/^#[0-9a-fA-F]{6}$/);
    }
  });

  it("colors are unique", () => {
    const colors = Object.values(LINE_DONUT_COLORS);
    expect(new Set(colors).size).toBe(colors.length);
  });
});

describe("DEFAULT_FILTERS", () => {
  it("has default year as current year", () => {
    expect(DEFAULT_FILTERS.year).toBe(new Date().getFullYear());
  });

  it("has default periodType as month", () => {
    expect(DEFAULT_FILTERS.periodType).toBe(PERIOD_TYPES.MONTH);
  });

  it("has null periodValue by default", () => {
    expect(DEFAULT_FILTERS.periodValue).toBeNull();
  });

  it("has 'all' as default for filters that support it", () => {
    expect(DEFAULT_FILTERS.line).toBe("all");
    expect(DEFAULT_FILTERS.customerType).toBe(CUSTOMER_TYPES.ALL);
    expect(DEFAULT_FILTERS.salePerson).toBe("all");
  });
});
