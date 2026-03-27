import { describe, expect, it } from "vitest";
import { addMonths, monthKeyToQuarterKey } from "./retentionCohort";

describe("retentionCohort", () => {
  it("addMonths crosses year boundary", () => {
    expect(addMonths("2025-11", 2)).toBe("2026-01");
    expect(addMonths("2025-01", -1)).toBe("2024-12");
  });

  it("monthKeyToQuarterKey", () => {
    expect(monthKeyToQuarterKey("2025-01")).toBe("2025-Q1");
    expect(monthKeyToQuarterKey("2025-04")).toBe("2025-Q2");
  });
});
