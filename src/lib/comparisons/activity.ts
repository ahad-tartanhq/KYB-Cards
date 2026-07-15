// ---------------------------------------------------------------------------
// Business-activity comparison (spec section 15.5). Supporting evidence only
// — never treated as mandatory by default.
// ---------------------------------------------------------------------------

export type ActivityMatchResult = "MATCH" | "PARTIAL_MATCH" | "MISMATCH" | "INSUFFICIENT_DATA";

const STOPWORDS = new Set([
  "OF",
  "AND",
  "THE",
  "FOR",
  "OTHER",
  "SERVICES",
  "SERVICE",
  "ACTIVITIES",
  "ACTIVITY",
  "N.E.C",
  "NEC",
]);

function keywordSet(activities: string[]): Set<string> {
  const words = activities
    .flatMap((a) =>
      a
        .toUpperCase()
        .replace(/[^A-Z\s]/g, " ")
        .split(/\s+/),
    )
    .filter((w) => w.length > 2 && !STOPWORDS.has(w));
  return new Set(words);
}

export function compareActivities(
  left: string[],
  right: string[],
): { result: ActivityMatchResult; overlap: number } {
  if (!left?.length || !right?.length) return { result: "INSUFFICIENT_DATA", overlap: 0 };
  const a = keywordSet(left);
  const b = keywordSet(right);
  if (a.size === 0 || b.size === 0) return { result: "INSUFFICIENT_DATA", overlap: 0 };
  let shared = 0;
  for (const w of a) if (b.has(w)) shared += 1;
  const overlap = shared / Math.min(a.size, b.size);
  const result: ActivityMatchResult =
    overlap >= 0.5 ? "MATCH" : overlap > 0 ? "PARTIAL_MATCH" : "MISMATCH";
  return { result, overlap: Math.round(overlap * 100) / 100 };
}
