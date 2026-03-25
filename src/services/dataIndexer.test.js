/**
 * Unit Tests for IndexManager (dataIndexer.js)
 */
import { describe, it, expect, beforeEach } from "vitest";
import { IndexManager } from "./dataIndexer";

/** Fake row factory */
const row = (overrides = {}) => ({
  orderDate: new Date("2025-03-15"),
  organization_id: "ORG-001",
  order_id: "ORD-001",
  part_id: "PART-001",
  total: 1000,
  line: "M00",
  sale_person: "Alice",
  main_sale_name: "Alice",
  ...overrides,
});

describe("IndexManager", () => {
  let mgr;

  beforeEach(() => {
    mgr = new IndexManager();
  });

  describe("build()", () => {
    it("builds empty Maps for empty data (not null)", () => {
      mgr.build([]);
      const idx = mgr.getIndexes();
      expect(idx).not.toBeNull();
      expect(idx.dataByYear.size).toBe(0);
    });

    it("indexes rows by year, quarter, month, day", () => {
      mgr.build([
        row({ orderDate: new Date("2025-01-10") }),
        row({ orderDate: new Date("2025-03-20"), organization_id: "ORG-002" }),
        row({ orderDate: new Date("2024-12-05"), organization_id: "ORG-003" }),
      ]);

      const idx = mgr.getIndexes();
      expect(idx.dataByYear.size).toBe(2); // 2024, 2025
      expect(idx.dataByMonth.size).toBe(3); // 2024-12, 2025-01, 2025-03
      // Quarters: 2024-Q4 (1 row), 2025-Q1 (2 rows) — 2 unique quarter keys
      expect(idx.dataByQuarter.size).toBe(2);
      expect(idx.dataByDay.size).toBe(3);
    });

    it("indexes by organization, part, line, sale person", () => {
      mgr.build([
        row({ organization_id: "ORG-A", part_id: "P1", line: "M00", sale_person: "Bob" }),
        row({ organization_id: "ORG-A", part_id: "P2", line: "M1", sale_person: "Alice" }),
        row({ organization_id: "ORG-B", part_id: "P1", line: "M00", sale_person: "Bob" }),
      ]);

      const idx = mgr.getIndexes();
      expect(idx.dataByOrganization.get("ORG-A").length).toBe(2);
      expect(idx.dataByPart.get("P1").length).toBe(2);
      expect(idx.dataByLine.get("M00").length).toBe(2);
      expect(idx.dataBySalePerson.get("Bob").length).toBe(2);
    });
  });

  describe("getYears()", () => {
    it("returns sorted years (descending)", () => {
      mgr.build([
        row({ orderDate: new Date("2026-01-01") }),
        row({ orderDate: new Date("2025-01-01") }),
        row({ orderDate: new Date("2024-01-01") }),
      ]);
      expect(mgr.getYears()).toEqual([2026, 2025, 2024]);
    });

    it("returns empty array for no data", () => {
      mgr.build([]);
      expect(mgr.getYears()).toEqual([]);
    });
  });

  describe("getAllMonths()", () => {
    it("returns sorted month keys", () => {
      mgr.build([
        row({ orderDate: new Date("2025-12-01") }),
        row({ orderDate: new Date("2025-03-01") }),
        row({ orderDate: new Date("2025-01-01") }),
      ]);
      expect(mgr.getAllMonths()).toEqual(["2025-01", "2025-03", "2025-12"]);
    });
  });

  describe("getAllQuarters()", () => {
    it("returns sorted quarter keys", () => {
      mgr.build([
        row({ orderDate: new Date("2025-03-01") }),  // Q1
        row({ orderDate: new Date("2025-06-15") }),  // Q2
        row({ orderDate: new Date("2024-12-01") }),  // Q4
      ]);
      expect(mgr.getAllQuarters()).toEqual(["2024-Q4", "2025-Q1", "2025-Q2"]);
    });
  });

  describe("getAllDays()", () => {
    it("returns sorted day keys", () => {
      mgr.build([
        row({ orderDate: new Date("2025-03-20") }),
        row({ orderDate: new Date("2025-03-01") }),
        row({ orderDate: new Date("2025-03-15") }),
      ]);
      expect(mgr.getAllDays()).toEqual([
        "2025-03-01",
        "2025-03-15",
        "2025-03-20",
      ]);
    });
  });

  describe("getMonthsForYear()", () => {
    it("returns only months for the specified year", () => {
      mgr.build([
        row({ orderDate: new Date("2025-06-01") }),
        row({ orderDate: new Date("2025-12-01") }),
        row({ orderDate: new Date("2024-01-01") }),
      ]);
      expect(mgr.getMonthsForYear(2025)).toEqual(["2025-06", "2025-12"]);
      expect(mgr.getMonthsForYear(2024)).toEqual(["2024-01"]);
    });
  });

  describe("getQuartersForYear()", () => {
    it("returns only quarters for the specified year", () => {
      mgr.build([
        row({ orderDate: new Date("2025-02-01") }), // Q1
        row({ orderDate: new Date("2025-08-01") }), // Q3
        row({ orderDate: new Date("2024-11-01") }), // Q4
      ]);
      expect(mgr.getQuartersForYear(2025)).toEqual(["2025-Q1", "2025-Q3"]);
      expect(mgr.getQuartersForYear(2024)).toEqual(["2024-Q4"]);
    });
  });

  describe("getDataForPeriod()", () => {
    beforeEach(() => {
      mgr.build([
        row({ orderDate: new Date("2025-03-10"), organization_id: "A", total: 100 }),
        row({ orderDate: new Date("2025-03-15"), organization_id: "B", total: 200 }),
        row({ orderDate: new Date("2025-01-05"), organization_id: "C", total: 300 }),
        row({ orderDate: new Date("2024-12-01"), organization_id: "D", total: 400 }),
      ]);
    });

    it("returns rows for month", () => {
      const data = mgr.getDataForPeriod("month", "2025-03");
      expect(data.length).toBe(2);
    });

    it("returns all rows for the quarter's months (not per-month)", () => {
      // 2025-Q1 = Jan + Feb + Mar. Data has rows for Jan (1) and Mar (2) → all 3 rows
      const data = mgr.getDataForPeriod("quarter", "2025-Q1");
      expect(data.length).toBe(3);
    });

    it("returns rows for year", () => {
      const data = mgr.getDataForPeriod("year", 2025);
      expect(data.length).toBe(3);
    });

    it("returns rows for day", () => {
      const data = mgr.getDataForPeriod("day", "2025-03-10");
      expect(data.length).toBe(1);
    });

    it("returns empty array for unknown period", () => {
      expect(mgr.getDataForPeriod("month", "2099-01")).toEqual([]);
    });
  });

  describe("getUniqueValues()", () => {
    beforeEach(() => {
      mgr.build([
        row({ line: "M00" }),
        row({ line: "M1" }),
        row({ line: "M00" }),
        row({ sale_person: "Alice" }),
        row({ sale_person: "Bob" }),
        row({ sale_person: "Alice" }),
      ]);
    });

    it("returns deduplicated values", () => {
      expect(mgr.getUniqueValues("line").sort()).toEqual(["M00", "M1"]);
      expect(mgr.getUniqueValues("salePerson").sort()).toEqual(["Alice", "Bob"]);
    });

    it("returns empty array for unknown field", () => {
      expect(mgr.getUniqueValues("nonexistent")).toEqual([]);
    });
  });
});
