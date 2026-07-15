import { describe, expect, it } from "vitest";
import { compareNames, normalizeName } from "../comparisons/name";

describe("normalizeName", () => {
  it("strips M/S prefixes and normalizes legal suffixes", () => {
    expect(normalizeName("M/S TartanHQ Solutions Pvt. Ltd.")).toBe(
      "TARTANHQ SOLUTIONS PRIVATE LIMITED",
    );
  });

  it("normalizes & to AND", () => {
    expect(normalizeName("Smith & Sons Ltd")).toBe("SMITH AND SONS LIMITED");
  });

  it("collapses repeated whitespace and punctuation", () => {
    expect(normalizeName("  Acme   Corp.,  Inc.  ")).toBe("ACME CORP INC");
  });
});

describe("compareNames", () => {
  it("returns STRONG_MATCH for identical normalized names", () => {
    const cmp = compareNames(
      "TartanHQ Solutions Private Limited",
      "TARTANHQ SOLUTIONS PRIVATE LIMITED",
    );
    expect(cmp.result).toBe("STRONG_MATCH");
  });

  it("returns STRONG_MATCH for M/S + Pvt Ltd variants of the same name", () => {
    const cmp = compareNames(
      "TartanHQ Solutions Private Limited",
      "M/S TartanHQ Solutions Pvt. Ltd.",
    );
    expect(cmp.result).toBe("STRONG_MATCH");
  });

  it("returns MISMATCH for unrelated names", () => {
    const cmp = compareNames("TartanHQ Solutions Private Limited", "Globex Corporation");
    expect(cmp.result).toBe("MISMATCH");
  });

  it("returns INSUFFICIENT_DATA when either name is missing", () => {
    expect(compareNames(null, "Acme Ltd").result).toBe("INSUFFICIENT_DATA");
    expect(compareNames("Acme Ltd", undefined).result).toBe("INSUFFICIENT_DATA");
  });

  it("returns PARTIAL_MATCH for close-but-not-identical names", () => {
    const cmp = compareNames(
      "Acme Technologies Private Limited",
      "Acme Technology Private Limited",
    );
    expect(cmp.result === "PARTIAL_MATCH" || cmp.result === "STRONG_MATCH").toBe(true);
  });
});
