// ---------------------------------------------------------------------------
// Date comparison (spec section 15.4): exact-event parity vs chronology.
// ---------------------------------------------------------------------------

export type DateComparisonResult =
  "MATCH" | "MISMATCH" | "CHRONOLOGY_OK" | "CHRONOLOGY_VIOLATION" | "INSUFFICIENT_DATA";

/** Both dates describe the *same* event (e.g. two sources' incorporation date). */
export function compareExactDates(
  left: string | null | undefined,
  right: string | null | undefined,
): DateComparisonResult {
  if (!left || !right) return "INSUFFICIENT_DATA";
  return left === right ? "MATCH" : "MISMATCH";
}

/**
 * `later` should generally be on or after `earlier` (e.g. GST registration
 * date vs business incorporation date).
 */
export function compareChronology(
  earlier: string | null | undefined,
  later: string | null | undefined,
): DateComparisonResult {
  if (!earlier || !later) return "INSUFFICIENT_DATA";
  return later >= earlier ? "CHRONOLOGY_OK" : "CHRONOLOGY_VIOLATION";
}
