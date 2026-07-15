// ---------------------------------------------------------------------------
// Address comparison (spec section 15.2). Never uses exact string equality.
// ---------------------------------------------------------------------------
import type { CanonicalAddress } from "../types";

export type AddressMatchResult =
  "EXACT_MATCH" | "STRONG_PARTIAL_MATCH" | "WEAK_MATCH" | "MISMATCH" | "INSUFFICIENT_DATA";

function tokenize(raw: string): Set<string> {
  return new Set(
    raw
      .toUpperCase()
      .replace(/[.,#/-]/g, " ")
      .split(/\s+/)
      .filter((t) => t.length > 2),
  );
}

function tokenOverlap(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let shared = 0;
  for (const t of a) if (b.has(t)) shared += 1;
  return shared / Math.min(a.size, b.size);
}

export interface AddressComparison {
  result: AddressMatchResult;
  details: {
    pincodeMatch: boolean | null;
    stateMatch: boolean | null;
    cityMatch: boolean | null;
    tokenOverlap: number;
  };
}

export function compareAddresses(
  left?: CanonicalAddress,
  right?: CanonicalAddress,
): AddressComparison {
  if (!left || !right || (!left.raw && !left.pincode) || (!right.raw && !right.pincode)) {
    return {
      result: "INSUFFICIENT_DATA",
      details: { pincodeMatch: null, stateMatch: null, cityMatch: null, tokenOverlap: 0 },
    };
  }
  const pincodeMatch = left.pincode && right.pincode ? left.pincode === right.pincode : null;
  const stateMatch =
    left.state && right.state
      ? left.state.trim().toUpperCase() === right.state.trim().toUpperCase()
      : null;
  const cityMatch =
    left.city && right.city
      ? left.city.trim().toUpperCase() === right.city.trim().toUpperCase()
      : null;
  const overlap = tokenOverlap(tokenize(left.raw || ""), tokenize(right.raw || ""));

  let result: AddressMatchResult;
  if (pincodeMatch === true && stateMatch !== false) {
    result = overlap >= 0.5 ? "EXACT_MATCH" : "STRONG_PARTIAL_MATCH";
  } else if (pincodeMatch === false) {
    result = overlap >= 0.5 ? "WEAK_MATCH" : "MISMATCH";
  } else if (stateMatch === true && cityMatch === true) {
    result = "STRONG_PARTIAL_MATCH";
  } else if (stateMatch === true || overlap >= 0.35) {
    result = "WEAK_MATCH";
  } else if (stateMatch === false && cityMatch === false) {
    result = "MISMATCH";
  } else {
    result = overlap > 0 ? "WEAK_MATCH" : "INSUFFICIENT_DATA";
  }

  return {
    result,
    details: { pincodeMatch, stateMatch, cityMatch, tokenOverlap: Math.round(overlap * 100) / 100 },
  };
}
