/**
 * Unit Tests for businessMetrics module
 */
import { describe, it, expect } from "vitest";
import {
  aggregateCustomerSalesByPeriod,
  getMinMaxOrderDates,
  canonicalStandardLine,
  buildStandardLineDonutData,
  calculateRevenueByLine,
  calculateRevenueBySalePerson,
  calculateRevenueByCustomer,
  calculateOrdersByCustomer,
  calculateRevenueByProduct,
  getCustomerDetailMetrics,
} from "./businessMetrics";
import {
  STANDARD_PRODUCT_LINES,
  LINE_DONUT_COLORS,
  PERIOD_TYPES,
} from "./constants";

describe("canonicalStandardLine", () => {
  it("normalizes to uppercase", () => {
    expect(canonicalStandardLine("m00")).toBe("M00");
    expect(canonicalStandardLine("M00")).toBe("M00");
    expect(canonicalStandardLine("M1")).toBe("M1");
    expect(canonicalStandardLine("mm")).toBe("MM");
  });

  it("returns null for invalid codes", () => {
    expect(canonicalStandardLine("INVALID")).toBeNull();
    expect(canonicalStandardLine("")).toBeNull();
    expect(canonicalStandardLine(null)).toBeNull();
  });
});

describe("buildStandardLineDonutData", () => {
  it("returns fixed-length array with all standard lines", () => {
    const result = buildStandardLineDonutData([]);
    expect(result).toHaveLength(STANDARD_PRODUCT_LINES.length);
    for (const item of result) {
      expect(STANDARD_PRODUCT_LINES).toContain(item.name);
      expect(item.fill).toBe(LINE_DONUT_COLORS[item.name]);
    }
  });

  it("accumulates revenue by line", () => {
    const data = [
      { line: "M00", total: 100 },
      { line: "M00", total: 200 },
      { line: "M1", total: 50 },
    ];
    const result = buildStandardLineDonutData(data);
    const m00 = result.find((r) => r.name === "M00");
    const m1 = result.find((r) => r.name === "M1");
    expect(m00.value).toBe(300);
    expect(m1.value).toBe(50);
  });

  it("ignores non-standard lines", () => {
    const data = [
      { line: "M00", total: 100 },
      { line: "UNKNOWN", total: 999 },
    ];
    const result = buildStandardLineDonutData(data);
    const unknown = result.find((r) => r.name === "UNKNOWN");
    expect(unknown).toBeUndefined();
  });
});

describe("calculateRevenueByLine", () => {
  it("groups and sums by line", () => {
    const data = [
      { line: "M00", total: 100, order_id: "O1", organization_id: "C1", part_id: "P1" },
      { line: "M00", total: 200, order_id: "O2", organization_id: "C1", part_id: "P2" },
      { line: "M1", total: 50, order_id: "O3", organization_id: "C2", part_id: "P3" },
    ];
    const result = calculateRevenueByLine(data);
    expect(result).toHaveLength(2);
    expect(result.find((r) => r.line === "M00")).toMatchObject({
      revenue: 300,
      orders: 2,
      customers: 1,
      skus: 2,
    });
  });

  it("sorts by revenue descending", () => {
    const data = [
      { line: "M1", total: 50, order_id: "O1", organization_id: "C1", part_id: "P1" },
      { line: "M00", total: 100, order_id: "O2", organization_id: "C2", part_id: "P2" },
    ];
    const result = calculateRevenueByLine(data);
    expect(result[0].line).toBe("M00");
  });
});

describe("calculateRevenueBySalePerson", () => {
  it("prefers sale_person_email over other fields", () => {
    const data = [
      { sale_person_email: "alice@example.com", total: 100, order_id: "O1", organization_id: "C1", part_id: "P1" },
      { sale_person: "Bob", total: 200, order_id: "O2", organization_id: "C2", part_id: "P2" },
    ];
    const result = calculateRevenueBySalePerson(data);
    const names = result.map((r) => r.salePerson);
    expect(names).toContain("alice@example.com");
    expect(names).toContain("Bob");
  });

  it("skips unknown sale person", () => {
    const data = [
      { sale_person: "Alice", total: 100, order_id: "O1", organization_id: "C1", part_id: "P1" },
      { sale_person: "unknown", total: 200, order_id: "O2", organization_id: "C2", part_id: "P2" },
    ];
    const result = calculateRevenueBySalePerson(data);
    expect(result).toHaveLength(1);
    expect(result[0].salePerson).toBe("Alice");
  });
});

describe("calculateRevenueByCustomer", () => {
  it("limits results to top N", () => {
    const data = [
      { organization_id: "C1", customer_name: "Customer 1", total: 100, order_id: "O1", part_id: "P1" },
      { organization_id: "C2", customer_name: "Customer 2", total: 500, order_id: "O2", part_id: "P2" },
      { organization_id: "C3", customer_name: "Customer 3", total: 300, order_id: "O3", part_id: "P3" },
    ];
    const result = calculateRevenueByCustomer(data, 2);
    expect(result).toHaveLength(2);
    expect(result[0].customerName).toBe("Customer 2"); // 500 > 300 > 100
    expect(result[1].customerName).toBe("Customer 3");
  });
});

describe("calculateOrdersByCustomer", () => {
  it("sorts by orders descending", () => {
    const data = [
      { organization_id: "C1", customer_name: "Cust 1", total: 100, order_id: "O1", part_id: "P1" },
      { organization_id: "C1", total: 50, order_id: "O1", part_id: "P2" }, // same order → only 1 unique order
      { organization_id: "C2", total: 200, order_id: "O2", part_id: "P3" },
      { organization_id: "C2", total: 100, order_id: "O3", part_id: "P4" },
    ];
    const result = calculateOrdersByCustomer(data);
    // C2 has 2 unique orders (O2, O3), C1 has 1 unique order (O1)
    expect(result[0].customerName).toBe("C2");
    expect(result[0].orders).toBe(2);
    expect(result[1].customerName).toBe("Cust 1");
    expect(result[1].orders).toBe(1);
  });
});

describe("calculateRevenueByProduct", () => {
  it("uses part_number as key when present", () => {
    const data = [
      { part_number: "SKU001", total: 100, order_id: "O1", organization_id: "C1" },
      { part_number: "SKU001", total: 200, order_id: "O2", organization_id: "C2" },
      { part_id: "SKU002", total: 50, order_id: "O3", organization_id: "C3" },
    ];
    const result = calculateRevenueByProduct(data);
    expect(result).toHaveLength(2);
    const sku1 = result.find((r) => r.partNumber === "SKU001");
    expect(sku1.revenue).toBe(300);
  });
});

describe("getMinMaxOrderDates", () => {
  it("returns nulls for empty array", () => {
    expect(getMinMaxOrderDates([])).toEqual({ min: null, max: null });
    expect(getMinMaxOrderDates(null)).toEqual({ min: null, max: null });
    expect(getMinMaxOrderDates(undefined)).toEqual({ min: null, max: null });
  });

  it("finds min and max dates", () => {
    const rows = [
      { orderDate: new Date("2025-07-15") },
      { orderDate: new Date("2025-01-01") },
      { orderDate: new Date("2025-12-31") },
    ];
    const { min, max } = getMinMaxOrderDates(rows);
    expect(min?.toDateString()).toBe(new Date("2025-01-01").toDateString());
    expect(max?.toDateString()).toBe(new Date("2025-12-31").toDateString());
  });

  it("skips rows without orderDate", () => {
    const rows = [
      { orderDate: new Date("2025-03-10") },
      { total: 100 },
      { orderDate: new Date("2025-01-01") },
    ];
    const { min, max } = getMinMaxOrderDates(rows);
    expect(min?.toDateString()).toBe(new Date("2025-01-01").toDateString());
    expect(max?.toDateString()).toBe(new Date("2025-03-10").toDateString());
  });
});

describe("aggregateCustomerSalesByPeriod", () => {
  it("fills all months from earliest to latest order with zeros in between", () => {
    const rows = [
      { orderDate: new Date("2025-03-10"), total: 100, order_id: "A" },
      { orderDate: new Date("2025-05-10"), total: 50, order_id: "B" },
    ];
    const r = aggregateCustomerSalesByPeriod(rows, PERIOD_TYPES.MONTH);
    expect(r.map((x) => x.period)).toEqual(["2025-03", "2025-04", "2025-05"]);
    expect(r[1].revenue).toBe(0);
    expect(r[1].orders).toBe(0);
    expect(r[0].orders).toBe(1);
    expect(r[2].orders).toBe(1);
  });

  it("fills all quarters from min to max date inclusive", () => {
    const rows = [
      { orderDate: new Date("2025-11-01"), total: 1, order_id: "x" },
      { orderDate: new Date("2026-02-01"), total: 1, order_id: "y" },
    ];
    const r = aggregateCustomerSalesByPeriod(rows, PERIOD_TYPES.QUARTER);
    expect(r.map((x) => x.period)).toEqual(["2025-Q4", "2026-Q1"]);
  });

  it("fills all years from min to max inclusive", () => {
    const rows = [
      { orderDate: new Date("2024-06-01"), total: 1, order_id: "a" },
      { orderDate: new Date("2026-01-01"), total: 1, order_id: "b" },
    ];
    const r = aggregateCustomerSalesByPeriod(rows, PERIOD_TYPES.YEAR);
    expect(r.map((x) => x.period)).toEqual(["2024", "2025", "2026"]);
    expect(r[1].revenue).toBe(0);
    expect(r[1].orders).toBe(0);
  });

  it("returns empty when no valid order dates", () => {
    expect(aggregateCustomerSalesByPeriod([{ total: 1 }], PERIOD_TYPES.MONTH)).toEqual(
      [],
    );
  });

  it("uses companyMin/companyMax as anchor when provided (customer has gap)", () => {
    // Customer only has orders in 2025-03, but company spans 2025-01..2025-06
    const customerRows = [
      { orderDate: new Date("2025-03-10"), total: 100, order_id: "C1" },
    ];
    const r = aggregateCustomerSalesByPeriod(customerRows, PERIOD_TYPES.MONTH, {
      companyMin: new Date("2025-01-01"),
      companyMax: new Date("2025-06-30"),
    });
    expect(r.map((x) => x.period)).toEqual([
      "2025-01", "2025-02", "2025-03", "2025-04", "2025-05", "2025-06",
    ]);
    expect(r.find((x) => x.period === "2025-03")?.revenue).toBe(100);
    expect(r.find((x) => x.period === "2025-01")?.revenue).toBe(0);
  });

  it("falls back to customer-only range when company bounds not provided", () => {
    const rows = [
      { orderDate: new Date("2025-03-10"), total: 100, order_id: "A" },
      { orderDate: new Date("2025-05-10"), total: 50, order_id: "B" },
    ];
    const r = aggregateCustomerSalesByPeriod(rows, PERIOD_TYPES.MONTH);
    expect(r.map((x) => x.period)).toEqual(["2025-03", "2025-04", "2025-05"]);
  });
});

describe("getCustomerDetailMetrics", () => {
  it("returns zeros for empty rows", () => {
    const result = getCustomerDetailMetrics([]);
    expect(result).toMatchObject({ revenue: 0, orders: 0, skus: 0, avgPerOrder: 0 });
    expect(getCustomerDetailMetrics(null)).toMatchObject({ revenue: 0, orders: 0, skus: 0, avgPerOrder: 0 });
  });

  it("calculates metrics correctly", () => {
    const rows = [
      { total: 100, order_id: "O1", part_id: "P1" },
      { total: 200, order_id: "O1", part_id: "P2" }, // same order
      { total: 50, order_id: "O2", part_id: "P1" },
    ];
    const result = getCustomerDetailMetrics(rows);
    expect(result.revenue).toBe(350);
    expect(result.orders).toBe(2);
    expect(result.skus).toBe(2);
    expect(result.avgPerOrder).toBe(175);
  });
});
