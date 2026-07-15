// ---------------------------------------------------------------------------
// Entity-type normalization & comparison (spec section 15.3).
// ---------------------------------------------------------------------------
import { normalizeEntityType } from "../evidence";
import type { CanonicalEntityType } from "../types";

export type EntityTypeMatchResult = "MATCH" | "MISMATCH" | "INSUFFICIENT_DATA";

export { normalizeEntityType };

export function compareEntityTypes(
  left: CanonicalEntityType | string | null | undefined,
  right: CanonicalEntityType | string | null | undefined,
): {
  result: EntityTypeMatchResult;
  left: CanonicalEntityType | null;
  right: CanonicalEntityType | null;
} {
  const l = left
    ? [
        "PRIVATE_LIMITED",
        "PUBLIC_LIMITED",
        "PROPRIETORSHIP",
        "PARTNERSHIP",
        "LLP",
        "UNKNOWN",
      ].includes(left)
      ? (left as CanonicalEntityType)
      : normalizeEntityType(left)
    : null;
  const r = right
    ? [
        "PRIVATE_LIMITED",
        "PUBLIC_LIMITED",
        "PROPRIETORSHIP",
        "PARTNERSHIP",
        "LLP",
        "UNKNOWN",
      ].includes(right)
      ? (right as CanonicalEntityType)
      : normalizeEntityType(right)
    : null;
  if (!l || !r || l === "UNKNOWN" || r === "UNKNOWN")
    return { result: "INSUFFICIENT_DATA", left: l, right: r };
  return { result: l === r ? "MATCH" : "MISMATCH", left: l, right: r };
}
