/**
 * Unit Tests for batchData module
 */
import { describe, it, expect } from "vitest";
import {
  getDataForPeriods,
  getAllRowsForPeriods,
  countUniqueAcrossPeriods,
} from "./batchData";

/** Fake indexes: dataByMonth with 2 months */
const makeIndexes = (dataByMonth) => ({
  dataByMonth,
  dataByQuarter: new Map(),
  dataByYear: new Map(),
  dataByDay: new Map(),
});

describe("getDataForPeriods", () => {
  it("returns empty Map for null/empty inputs", () => {
    expect(getDataForPeriods(null, "month", ["2025-01"]).size).toBe(0);
    expect(getDataForPeriods({}, "month", []).size).toBe(0);
  });

  it("fetches multiple period keys in one batch", () => {
    const indexes = makeIndexes(
      new Map([
        ["2025-01", [{ id: 1 }, { id: 2 }]],
        ["2025-02", [{ id: 3 }]],
        ["2025-03", [{ id: 4 }]],
      ]),
    );
    const result = getDataForPeriods(indexes, "month", [
      "2025-01",
      "2025-02",
      "2025-99",
    ]);
    expect(result.get("2025-01")).toEqual([{ id: 1 }, { id: 2 }]);
    expect(result.get("2025-02")).toEqual([{ id: 3 }]);
    expect(result.get("2025-99")).toEqual([]);
  });

  it("returns empty array for missing keys", () => {
    const indexes = makeIndexes(new Map([["2025-01", [{ id: 1 }]]]));
    const result = getDataForPeriods(indexes, "month", ["2025-99"]);
    expect(result.get("2025-99")).toEqual([]);
  });
});

describe("getAllRowsForPeriods", () => {
  it("combines rows from all periods into single array", () => {
    const indexes = makeIndexes(
      new Map([
        ["2025-01", [{ id: 1 }, { id: 2 }]],
        ["2025-02", [{ id: 3 }]],
      ]),
    );
    const result = getAllRowsForPeriods(indexes, "month", [
      "2025-01",
      "2025-02",
    ]);
    expect(result).toEqual([{ id: 1 }, { id: 2 }, { id: 3 }]);
  });

  it("skips missing periods", () => {
    const indexes = makeIndexes(
      new Map([["2025-01", [{ id: 1 }]]]),
    );
    const result = getAllRowsForPeriods(indexes, "month", [
      "2025-01",
      "2025-99",
    ]);
    expect(result).toEqual([{ id: 1 }]);
  });
});

describe("countUniqueAcrossPeriods", () => {
  it("counts unique field values across periods (no n+1)", () => {
    const indexes = makeIndexes(
      new Map([
        ["2025-01", [{ org: "A" }, { org: "B" }]],
        ["2025-02", [{ org: "B" }, { org: "C" }]],
        ["2025-03", [{ org: "C" }, { org: "D" }]],
      ]),
    );
    const result = countUniqueAcrossPeriods(indexes, "month", [
      "2025-01",
      "2025-02",
      "2025-03",
    ], "org");
    expect(result).toBe(4); // A, B, C, D — deduplicated across all 3 months
  });

  it("returns 0 for empty inputs", () => {
    expect(countUniqueAcrossPeriods(null, "month", [], "org")).toBe(0);
  });
});
