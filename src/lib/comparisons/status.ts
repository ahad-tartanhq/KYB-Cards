// ---------------------------------------------------------------------------
// Status normalization (spec section 15.6). Re-exported from evidence.ts
// where the per-source raw -> canonical mapping lives, so both the
// normalization layer and the comparison engine share one implementation.
// ---------------------------------------------------------------------------
export { normalizeStatus } from "../evidence";
export type { CanonicalSourceStatus } from "../types";
