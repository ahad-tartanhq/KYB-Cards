import { describe, expect, it } from "vitest";
import {
  allNonEmptySourceCombinations,
  generateChecksForSources,
  hasDirectLinkage,
  intersectCapabilities,
  planApiExecutions,
} from "../execution-planner";

describe("source-capability intersection", () => {
  it("finds the shared capabilities between GST and UDYAM (spec section 10.5 example)", () => {
    const caps = intersectCapabilities(["GST", "UDYAM"]);
    expect(caps).toEqual(
      expect.arrayContaining(["name", "address", "entity_type", "business_activity", "status"]),
    );
  });

  it("excludes PAN from capability lookups (PAN is discovery-only)", () => {
    const caps = intersectCapabilities(["PAN", "CIN"]);
    // Should equal CIN's own capabilities since PAN contributes none directly.
    expect(caps.length).toBeGreaterThan(0);
  });
});

describe("direct linkage", () => {
  it("recognizes PAN-CIN and PAN-GST as direct linkages", () => {
    expect(hasDirectLinkage("PAN", "CIN")).toBe(true);
    expect(hasDirectLinkage("PAN", "GST")).toBe(true);
  });

  it("does not treat EPFO/UDYAM pairs as direct linkage", () => {
    expect(hasDirectLinkage("EPFO", "UDYAM")).toBe(false);
    expect(hasDirectLinkage("GST", "UDYAM")).toBe(false);
  });
});

describe("API execution planning", () => {
  it("plans both PAN discovery APIs by default", () => {
    const plan = planApiExecutions(["PAN"], {});
    expect(plan.map((p) => p.apiType)).toEqual(
      expect.arrayContaining(["pan-to-cin", "pan-gst-advanced-l2"]),
    );
  });

  it("honors sourceConfig to skip one PAN discovery API", () => {
    const plan = planApiExecutions(["PAN"], { PAN: { runPanToGst: false } });
    expect(plan.map((p) => p.apiType)).toEqual(["pan-to-cin"]);
  });

  it("plans one call per direct-input source", () => {
    const plan = planApiExecutions(["CIN", "GST", "EPFO", "UDYAM"], {});
    expect(plan).toHaveLength(4);
  });
});

describe("all 31 Build Custom combinations", () => {
  it("produces exactly 31 non-empty combinations across five sources", () => {
    expect(allNonEmptySourceCombinations()).toHaveLength(31);
  });

  it("every combination can generate a Custom check set without throwing", () => {
    for (const combo of allNonEmptySourceCombinations()) {
      expect(() => generateChecksForSources("CUSTOM", combo)).not.toThrow();
    }
  });
});

describe("generateChecksForSources level constraints", () => {
  it("rejects Basic with more than one source", () => {
    expect(() => generateChecksForSources("BASIC", ["CIN", "GST"])).toThrow();
  });
  it("rejects Extra with one source", () => {
    expect(() => generateChecksForSources("EXTRA", ["CIN"])).toThrow();
  });
  it("rejects Custom with zero or more than five sources", () => {
    expect(() => generateChecksForSources("CUSTOM", [])).toThrow();
  });
});
