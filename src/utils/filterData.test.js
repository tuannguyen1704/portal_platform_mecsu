/**
 * Unit Tests for filterData utility
 */
import { describe, it, expect } from "vitest";
import { filterData, firstOrderMatchesNewInPeriod } from "./filterData";

const fakeIndexes = () => ({
  dataByYear: new Map([
    [2025, [{ id: 1, line: "M00", sale_person: "Alice" }]],
    [2024, [{ id: 2, line: "M1", sale_person: "Bob" }]],
  ]),
  dataByMonth: new Map([
    ["2025-03", [{ id: 3, line: "MB", sale_person: "Alice" }]],
    ["2025-06", [{ id: 4, line: "M00", sale_person: "Bob" }]],
  ]),
  dataByQuarter: new Map([
    ["2025-Q1", [{ id: 5, line: "M6", sale_person: "Alice" }]],
    ["2025-Q3", [{ id: 6, line: "M00", sale_person: "Bob" }]],
  ]),
  dataByDay: new Map([
    ["2025-03-15", [{ id: 7, line: "MM", sale_person: "Alice" }]],
  ]),
});

describe("firstOrderMatchesNewInPeriod", () => {
  it("matches month by YYYY-MM prefix", () => {
    expect(firstOrderMatchesNewInPeriod("2025-03-15", "month", "2025-03", 2025)).toBe(true);
    expect(firstOrderMatchesNewInPeriod("2025-02-28", "month", "2025-03", 2025)).toBe(false);
  });

  it("matches quarter 2025-Q3 for Jul–Sep first orders", () => {
    expect(firstOrderMatchesNewInPeriod("2025-07-01", "quarter", "2025-Q3", 2025)).toBe(true);
    expect(firstOrderMatchesNewInPeriod("2025-09-30", "quarter", "2025-Q3", 2025)).toBe(true);
    expect(firstOrderMatchesNewInPeriod("2025-06-30", "quarter", "2025-Q3", 2025)).toBe(false);
    expect(firstOrderMatchesNewInPeriod("2025-10-01", "quarter", "2025-Q3", 2025)).toBe(false);
  });

  it("matches calendar year", () => {
    expect(firstOrderMatchesNewInPeriod("2025-12-31", "year", null, 2025)).toBe(true);
    expect(firstOrderMatchesNewInPeriod("2024-12-31", "year", null, 2025)).toBe(false);
  });

  it("matches exact day", () => {
    expect(
      firstOrderMatchesNewInPeriod("2025-03-15", "day", "2025-03-15", 2025),
    ).toBe(true);
    expect(
      firstOrderMatchesNewInPeriod("2025-03-14", "day", "2025-03-15", 2025),
    ).toBe(false);
  });
});

describe("filterData", () => {
  it("returns empty array when indexes are null", () => {
    expect(filterData(null, { periodType: "month" })).toEqual([]);
    expect(filterData(undefined, { periodType: "month" })).toEqual([]);
  });

  describe("by periodType", () => {
    it("filters by year", () => {
      const result = filterData(fakeIndexes(), {
        periodType: "year",
        year: 2025,
      });
      expect(result).toEqual([{ id: 1, line: "M00", sale_person: "Alice" }]);
    });

    it("filters by month", () => {
      const result = filterData(fakeIndexes(), {
        periodType: "month",
        periodValue: "2025-03",
      });
      expect(result).toEqual([{ id: 3, line: "MB", sale_person: "Alice" }]);
    });

    it("filters by quarter", () => {
      const result = filterData(fakeIndexes(), {
        periodType: "quarter",
        periodValue: "2025-Q1",
      });
      expect(result).toEqual([{ id: 5, line: "M6", sale_person: "Alice" }]);
    });

    it("filters by day", () => {
      const result = filterData(fakeIndexes(), {
        periodType: "day",
        periodValue: "2025-03-15",
      });
      expect(result).toEqual([{ id: 7, line: "MM", sale_person: "Alice" }]);
    });

    it("falls back to year data when periodValue is missing", () => {
      const result = filterData(fakeIndexes(), {
        periodType: "month",
        periodValue: null,
        year: 2024,
      });
      // Falls back to dataByYear
      expect(result).toEqual([{ id: 2, line: "M1", sale_person: "Bob" }]);
    });
  });

  describe("line filter", () => {
    it("filters by line when set", () => {
      const result = filterData(fakeIndexes(), {
        periodType: "year",
        year: 2025,
        line: "M00",
      });
      expect(result).toEqual([{ id: 1, line: "M00", sale_person: "Alice" }]);
    });

    it("skips line filter when 'all'", () => {
      const result = filterData(fakeIndexes(), {
        periodType: "year",
        year: 2025,
        line: "all",
      });
      expect(result).toEqual([{ id: 1, line: "M00", sale_person: "Alice" }]);
    });

    it("skips line filter when ignoreLine=true", () => {
      const result = filterData(fakeIndexes(), {
        periodType: "month",
        periodValue: "2025-06",
        line: "M00",
      }, { ignoreLine: true });
      expect(result).toEqual([{ id: 4, line: "M00", sale_person: "Bob" }]);
    });
  });

  describe("salePerson filter", () => {
    it("filters by sale_person", () => {
      const result = filterData(fakeIndexes(), {
        periodType: "quarter",
        periodValue: "2025-Q3",
        salePerson: "Bob",
      });
      expect(result).toEqual([{ id: 6, line: "M00", sale_person: "Bob" }]);
    });

    it("filters by main_sale_name", () => {
      const indexes = {
        ...fakeIndexes(),
        dataByQuarter: new Map([[
          "2025-Q3",
          [{ id: 99, line: "M00", main_sale_name: "Charlie" }],
        ]]),
      };
      const result = filterData(indexes, {
        periodType: "quarter",
        periodValue: "2025-Q3",
        salePerson: "Charlie",
      });
      expect(result).toEqual([{ id: 99, line: "M00", main_sale_name: "Charlie" }]);
    });

    it("skips salePerson filter when 'all'", () => {
      const result = filterData(fakeIndexes(), {
        periodType: "year",
        year: 2025,
        salePerson: "all",
      });
      expect(result).toEqual([{ id: 1, line: "M00", sale_person: "Alice" }]);
    });
  });

  describe("customerType new", () => {
    it("filters quarter to orgs whose first order is in that quarter", () => {
      const indexes = {
        dataByYear: new Map(),
        dataByMonth: new Map(),
        dataByQuarter: new Map([
          [
            "2025-Q3",
            [
              { id: 1, organization_id: "OLD", sale_person: "Alice" },
              { id: 2, organization_id: "NEW", sale_person: "Bob" },
            ],
          ],
        ]),
        dataByDay: new Map(),
        firstAppearanceDay: new Map([
          ["OLD", "2025-01-10"],
          ["NEW", "2025-08-20"],
        ]),
      };
      const result = filterData(indexes, {
        periodType: "quarter",
        periodValue: "2025-Q3",
        customerType: "new",
      });
      expect(result).toEqual([
        { id: 2, organization_id: "NEW", sale_person: "Bob" },
      ]);
    });
  });

  describe("combined filters", () => {
    it("applies both line and salePerson filters", () => {
      const indexes = {
        dataByMonth: new Map([[
          "2025-03",
          [
            { id: 1, line: "M00", sale_person: "Alice" },
            { id: 2, line: "M00", sale_person: "Bob" },
            { id: 3, line: "M1", sale_person: "Alice" },
          ],
        ]]),
      };
      const result = filterData(indexes, {
        periodType: "month",
        periodValue: "2025-03",
        line: "M00",
        salePerson: "Bob",
      });
      expect(result).toEqual([{ id: 2, line: "M00", sale_person: "Bob" }]);
    });
  });
});
