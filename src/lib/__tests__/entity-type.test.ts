import { describe, expect, it } from "vitest";
import { compareEntityTypes, normalizeEntityType } from "../comparisons/entity-type";

describe("normalizeEntityType", () => {
  it("maps raw registry values to canonical types", () => {
    expect(normalizeEntityType("Private Limited Company")).toBe("PRIVATE_LIMITED");
    expect(normalizeEntityType("PVT LTD")).toBe("PRIVATE_LIMITED");
    expect(normalizeEntityType("Public Limited Company")).toBe("PUBLIC_LIMITED");
    expect(normalizeEntityType("Sole Proprietorship")).toBe("PROPRIETORSHIP");
    expect(normalizeEntityType("Partnership Firm")).toBe("PARTNERSHIP");
    expect(normalizeEntityType("Limited Liability Partnership")).toBe("LLP");
  });

  it("returns null for empty input", () => {
    expect(normalizeEntityType(null)).toBeNull();
    expect(normalizeEntityType("")).toBeNull();
  });
});

describe("compareEntityTypes", () => {
  it("matches equivalent canonical types from different raw strings", () => {
    const cmp = compareEntityTypes("Private Limited Company", "PVT LTD");
    expect(cmp.result).toBe("MATCH");
  });

  it("flags mismatched entity types", () => {
    const cmp = compareEntityTypes("Private Limited Company", "Partnership Firm");
    expect(cmp.result).toBe("MISMATCH");
  });

  it("returns INSUFFICIENT_DATA when a type is unknown or missing", () => {
    expect(compareEntityTypes(null, "Private Limited Company").result).toBe("INSUFFICIENT_DATA");
    expect(compareEntityTypes("Some Unrecognized Type", "Private Limited Company").result).toBe(
      "INSUFFICIENT_DATA",
    );
  });
});
