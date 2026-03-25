/**
 * Unit Tests for groupings module
 */
import { describe, it, expect } from "vitest";
import { groupBy, groupByPeriod, aggregateByPeriod } from "./groupings";
import { PERIOD_TYPES } from "./constants";

describe("groupBy", () => {
  it("returns empty Map for null/empty data", () => {
    const r = groupBy(null, (x) => x.type);
    expect(r.size).toBe(0);
  });

  it("groups by key function", () => {
    const data = [
      { type: "A", val: 1 },
      { type: "B", val: 2 },
      { type: "A", val: 3 },
    ];
    const result = groupBy(data, (r) => r.type);
    expect(result.get("A")).toHaveLength(2);
    expect(result.get("B")).toHaveLength(1);
  });
});

describe("groupByPeriod", () => {
  const data = [
    { orderDate: new Date("2025-01-15") },
    { orderDate: new Date("2025-01-20") },
    { orderDate: new Date("2025-02-10") },
    { orderDate: new Date("2025-Q2") }, // invalid date
  ];

  it("groups by month", () => {
    const result = groupByPeriod(data, PERIOD_TYPES.MONTH);
    expect(result.get("2025-01")).toHaveLength(2);
    expect(result.get("2025-02")).toHaveLength(1);
  });

  it("groups by quarter", () => {
    const result = groupByPeriod(data, PERIOD_TYPES.QUARTER);
    expect(result.get("2025-Q1")).toHaveLength(3);
  });

  it("groups by year", () => {
    const result = groupByPeriod(data, PERIOD_TYPES.YEAR);
    expect(result.get("2025")).toHaveLength(3);
  });
});

describe("aggregateByPeriod", () => {
  const data = [
    { orderDate: new Date("2025-01-15"), total: 100, organization_id: "C1", order_id: "O1", part_id: "P1" },
    { orderDate: new Date("2025-01-20"), total: 200, organization_id: "C1", order_id: "O2", part_id: "P1" },
    { orderDate: new Date("2025-02-10"), total: 300, organization_id: "C2", order_id: "O3", part_id: "P2" },
  ];

  it("aggregates correctly by month", () => {
    const result = aggregateByPeriod(data, PERIOD_TYPES.MONTH);
    expect(result).toHaveLength(2);
    expect(result.find((r) => r.period === "2025-01")).toMatchObject({
      revenue: 300,
      customers: 1,
      orders: 2,
      skus: 1,
    });
    expect(result.find((r) => r.period === "2025-02")).toMatchObject({
      revenue: 300,
      customers: 1,
      orders: 1,
      skus: 1,
    });
  });

  it("returns empty array for null data", () => {
    expect(aggregateByPeriod(null, PERIOD_TYPES.MONTH)).toEqual([]);
  });

  it("sorts periods chronologically", () => {
    const result = aggregateByPeriod(data, PERIOD_TYPES.MONTH);
    expect(result[0].period).toBe("2025-01");
    expect(result[1].period).toBe("2025-02");
  });

  it("calculates derived metrics", () => {
    const result = aggregateByPeriod(data, PERIOD_TYPES.MONTH);
    const jan = result.find((r) => r.period === "2025-01");
    expect(jan.avgRevenuePerCustomer).toBe(300);
    expect(jan.avgOrderValue).toBe(150);
    expect(jan.avgSkusPerOrder).toBe(0.5);
  });
});
