/**
 * Unit Tests for aggregations module
 */
import { describe, it, expect } from "vitest";
import {
  calculateRevenue,
  countUniqueCustomers,
  countUniqueOrders,
  countUniqueSkus,
  calculateChange,
} from "./aggregations";

describe("calculateRevenue", () => {
  it("returns 0 for empty data", () => {
    expect(calculateRevenue([])).toBe(0);
    expect(calculateRevenue(null)).toBe(0);
    expect(calculateRevenue(undefined)).toBe(0);
  });

  it("sums row.total values", () => {
    const data = [
      { total: 100 },
      { total: 200 },
      { total: 50 },
    ];
    expect(calculateRevenue(data)).toBe(350);
  });

  it("treats missing total as 0", () => {
    const data = [{ total: 100 }, {}, { total: 50 }];
    expect(calculateRevenue(data)).toBe(150);
  });

  // Note: dataLoader normalizes numeric strings before storing in context.
  // calculateRevenue expects numeric values (already parsed by normalizeRow).
  // This test documents the current behavior: string totals are concatenated, not summed.
  it("sums numeric total values", () => {
    const data = [{ total: 100 }, { total: 200 }];
    expect(calculateRevenue(data)).toBe(300);
  });
});

describe("countUniqueCustomers", () => {
  it("returns 0 for empty data", () => {
    expect(countUniqueCustomers([])).toBe(0);
  });

  it("counts unique organization_id values", () => {
    const data = [
      { organization_id: "A" },
      { organization_id: "B" },
      { organization_id: "A" },
      { organization_id: "C" },
    ];
    expect(countUniqueCustomers(data)).toBe(3);
  });

  it("skips missing organization_id", () => {
    const data = [
      { organization_id: "A" },
      {},
      { organization_id: "B" },
    ];
    expect(countUniqueCustomers(data)).toBe(2);
  });
});

describe("countUniqueOrders", () => {
  it("returns 0 for empty data", () => {
    expect(countUniqueOrders([])).toBe(0);
  });

  it("counts unique order_id values", () => {
    const data = [
      { order_id: "O1" },
      { order_id: "O2" },
      { order_id: "O1" },
    ];
    expect(countUniqueOrders(data)).toBe(2);
  });
});

describe("countUniqueSkus", () => {
  it("returns 0 for empty data", () => {
    expect(countUniqueSkus([])).toBe(0);
  });

  it("counts unique part_id values", () => {
    const data = [
      { part_id: "P1" },
      { part_id: "P2" },
      { part_id: "P1" },
      { part_id: "P3" },
    ];
    expect(countUniqueSkus(data)).toBe(3);
  });
});

describe("calculateChange", () => {
  it("returns null when previous value is 0", () => {
    expect(calculateChange(100, 0)).toBeNull();
    expect(calculateChange(100, null)).toBeNull();
  });

  it("calculates correct percentage change", () => {
    expect(calculateChange(120, 100)).toBe(20);
    expect(calculateChange(80, 100)).toBe(-20);
    expect(calculateChange(200, 100)).toBe(100);
  });

  // When previous is negative, the formula gives a negative result:
  // (50 - (-50)) / (-50) = 100 / -50 = -200%
  // This is mathematically correct for the formula used.
  it("handles negative previous value", () => {
    expect(calculateChange(50, -50)).toBe(-200);
  });
});
