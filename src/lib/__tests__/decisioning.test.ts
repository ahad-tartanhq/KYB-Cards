import { describe, expect, it } from "vitest";
import {
  computeScore,
  computeVerdict,
  hasMandatoryFailure,
  normalizeCheckWeights,
} from "../decisioning";
import type { CheckResult, SourceExecution } from "../types";

function check(partial: Partial<CheckResult>): CheckResult {
  return {
    id: "c",
    type: "NAME_PARITY",
    sources: ["CIN"],
    mandatory: false,
    weight: 0,
    status: "PASS",
    displayMessage: "",
    ...partial,
  };
}

describe("normalizeCheckWeights", () => {
  it("redistributes weight away from UNAVAILABLE checks so applicable weights sum to 100", () => {
    const results = [
      check({ weight: 50, status: "PASS" }),
      check({ weight: 50, status: "UNAVAILABLE" }),
    ];
    const normalized = normalizeCheckWeights(results);
    const total = normalized
      .filter((r) => r.status !== "UNAVAILABLE")
      .reduce((s, r) => s + r.weight, 0);
    expect(Math.round(total)).toBe(100);
    expect(normalized.find((r) => r.status === "UNAVAILABLE")!.weight).toBe(0);
  });

  it("splits evenly when no weights were configured", () => {
    const results = [check({ weight: 0, status: "PASS" }), check({ weight: 0, status: "FAIL" })];
    const normalized = normalizeCheckWeights(results);
    expect(normalized[0].weight).toBe(50);
    expect(normalized[1].weight).toBe(50);
  });
});

describe("computeScore", () => {
  it("sums the weight of PASS checks only", () => {
    const results = [check({ weight: 60, status: "PASS" }), check({ weight: 40, status: "FAIL" })];
    expect(computeScore(results)).toBe(60);
  });
});

describe("hasMandatoryFailure", () => {
  it("detects a failed mandatory check", () => {
    expect(hasMandatoryFailure([check({ mandatory: true, status: "FAIL" })])).toBe(true);
    expect(hasMandatoryFailure([check({ mandatory: false, status: "FAIL" })])).toBe(false);
    expect(hasMandatoryFailure([check({ mandatory: true, status: "PASS" })])).toBe(false);
  });
});

const passingExecutions: SourceExecution[] = [
  { id: "1", source: "GST", apiType: "gst-advanced-2", trigger: "USER_INPUT", status: "passed" },
];

describe("computeVerdict", () => {
  it("returns NOT_VERIFIED when a mandatory check fails even with a high score (spec 16.3 example)", () => {
    const results = [
      check({ id: "name", weight: 80, mandatory: true, status: "PASS" }),
      check({ id: "gst-active", weight: 20, mandatory: true, status: "FAIL" }),
    ];
    const { verdict } = computeVerdict({
      checkResults: results,
      sourceExecutions: passingExecutions,
      threshold: 80,
      verdictModel: "MANDATORY_PLUS_THRESHOLD",
    });
    expect(verdict).toBe("NOT_VERIFIED");
  });

  it("returns VERIFIED when all mandatory checks pass and score meets threshold", () => {
    const results = [check({ id: "name", weight: 100, mandatory: true, status: "PASS" })];
    const { verdict, score } = computeVerdict({
      checkResults: results,
      sourceExecutions: passingExecutions,
      threshold: 80,
      verdictModel: "MANDATORY_PLUS_THRESHOLD",
    });
    expect(verdict).toBe("VERIFIED");
    expect(score).toBe(100);
  });

  it("returns NOT_VERIFIED under THRESHOLD_ONLY when score is below threshold", () => {
    const results = [check({ id: "name", weight: 100, mandatory: false, status: "FAIL" })];
    const { verdict } = computeVerdict({
      checkResults: results,
      sourceExecutions: passingExecutions,
      threshold: 50,
      verdictModel: "THRESHOLD_ONLY",
    });
    expect(verdict).toBe("NOT_VERIFIED");
  });

  it("SOURCE_MINIMUM requires at least two successful sources", () => {
    const results = [check({ id: "name", weight: 100, mandatory: false, status: "PASS" })];
    const oneSource: SourceExecution[] = [
      {
        id: "1",
        source: "GST",
        apiType: "gst-advanced-2",
        trigger: "USER_INPUT",
        status: "passed",
      },
    ];
    const twoSources: SourceExecution[] = [
      {
        id: "1",
        source: "GST",
        apiType: "gst-advanced-2",
        trigger: "USER_INPUT",
        status: "passed",
      },
      { id: "2", source: "CIN", apiType: "cin-advanced", trigger: "USER_INPUT", status: "passed" },
    ];
    expect(
      computeVerdict({
        checkResults: results,
        sourceExecutions: oneSource,
        threshold: 80,
        verdictModel: "SOURCE_MINIMUM",
      }).verdict,
    ).toBe("NOT_VERIFIED");
    expect(
      computeVerdict({
        checkResults: results,
        sourceExecutions: twoSources,
        threshold: 80,
        verdictModel: "SOURCE_MINIMUM",
      }).verdict,
    ).toBe("VERIFIED");
  });
});
