import { describe, expect, it } from "vitest";
import { compareAddresses } from "../comparisons/address";
import type { CanonicalAddress } from "../types";

const base: CanonicalAddress = {
  type: "registered",
  raw: "12 Business Park, MG Road, Bengaluru",
  city: "Bengaluru",
  state: "Karnataka",
  pincode: "560001",
};

describe("compareAddresses", () => {
  it("returns INSUFFICIENT_DATA when either address is missing", () => {
    expect(compareAddresses(undefined, base).result).toBe("INSUFFICIENT_DATA");
    expect(compareAddresses(base, undefined).result).toBe("INSUFFICIENT_DATA");
  });

  it("returns EXACT_MATCH for identical pincode + high token overlap", () => {
    const cmp = compareAddresses(base, { ...base, raw: "12 Business Park, MG Road, Bengaluru" });
    expect(cmp.result).toBe("EXACT_MATCH");
  });

  it("returns MISMATCH for differing pincode and low token overlap", () => {
    const other: CanonicalAddress = {
      type: "principal",
      raw: "Flat 4, Andheri East, Mumbai",
      city: "Mumbai",
      state: "Maharashtra",
      pincode: "400069",
    };
    const cmp = compareAddresses(base, other);
    expect(cmp.result).toBe("MISMATCH");
  });

  it("never uses raw string equality alone — differing raw text with same pincode/state/city is still a match", () => {
    const other: CanonicalAddress = {
      type: "principal",
      raw: "12, Business Park bldg, near MG Road signal, Bengaluru",
      city: "Bengaluru",
      state: "Karnataka",
      pincode: "560001",
    };
    const cmp = compareAddresses(base, other);
    expect(["EXACT_MATCH", "STRONG_PARTIAL_MATCH"]).toContain(cmp.result);
  });
});
