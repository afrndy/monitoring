import { describe, it, expect } from "vitest";

function calculateSla(totalSeconds: number, downSeconds: number, excludedSeconds: number = 0): { availability: number; adjustedDownSeconds: number } {
  const adjustedDown = Math.max(0, downSeconds - excludedSeconds);
  if (totalSeconds <= 0) return { availability: 100, adjustedDownSeconds: 0 };
  const upSeconds = Math.max(0, totalSeconds - adjustedDown);
  const availability = Number(((upSeconds / totalSeconds) * 100).toFixed(2));
  return { availability, adjustedDownSeconds: adjustedDown };
}

describe("SLA Calculation Unit Tests", () => {
  it("should calculate 100% SLA when 0 downtime", () => {
    const monthSeconds = 30 * 24 * 3600;
    const result = calculateSla(monthSeconds, 0, 0);
    expect(result.availability).toBe(100);
    expect(result.adjustedDownSeconds).toBe(0);
  });

  it("should reduce SLA percentage proportionally with downtime", () => {
    const monthSeconds = 100000;
    const downSeconds = 1000;
    const result = calculateSla(monthSeconds, downSeconds, 0);
    expect(result.availability).toBe(99.00);
  });

  it("should properly deduct approved maintenance exclusions from downtime", () => {
    const monthSeconds = 100000;
    const downSeconds = 1000;
    const excludedSeconds = 500; // 500s of approved maintenance
    const result = calculateSla(monthSeconds, downSeconds, excludedSeconds);
    expect(result.adjustedDownSeconds).toBe(500);
    expect(result.availability).toBe(99.50);
  });
});
