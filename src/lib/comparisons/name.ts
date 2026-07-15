// ---------------------------------------------------------------------------
// Name normalization & comparison (spec section 15.1).
// ---------------------------------------------------------------------------

export type NameMatchResult = "STRONG_MATCH" | "PARTIAL_MATCH" | "MISMATCH" | "INSUFFICIENT_DATA";

const PREFIXES = ["M/S", "MESSRS", "M S"];

const SUFFIX_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\bPVT\.?\s*LTD\.?\b/g, "PRIVATE LIMITED"],
  [/\bPRIVATE LTD\.?\b/g, "PRIVATE LIMITED"],
  [/\bLTD\.?\b/g, "LIMITED"],
  [/\bLLP\b/g, "LLP"],
  [/\bLIMITED LIABILITY PARTNERSHIP\b/g, "LLP"],
];

/**
 * Normalizes a company name for comparison:
 * uppercase, trim, strip punctuation, collapse whitespace, drop M/S-style
 * prefixes, normalize legal suffixes (Pvt Ltd -> Private Limited, etc.),
 * and normalize `&` / `AND`.
 */
export function normalizeName(name: string): string {
  let v = name.toUpperCase().trim();
  v = v.replace(/&/g, " AND ");
  v = v.replace(/[.,'"()]/g, " ");
  v = v.replace(/\s+/g, " ").trim();
  for (const prefix of PREFIXES) {
    const re = new RegExp(`^${prefix}\\s+`, "i");
    v = v.replace(re, "");
  }
  for (const [pattern, replacement] of SUFFIX_REPLACEMENTS) {
    v = v.replace(pattern, replacement);
  }
  v = v.replace(/\s+/g, " ").trim();
  return v;
}

/** Strips the legal suffix entirely, for secondary/looser matching. */
export function stripLegalSuffix(normalized: string): string {
  return normalized
    .replace(/\b(PRIVATE LIMITED|PUBLIC LIMITED|LIMITED|LLP|PARTNERSHIP|PROPRIETORSHIP)\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Levenshtein-distance-based similarity, 0-100. */
export function nameSimilarity(a: string, b: string): number {
  if (a === b) return 100;
  if (!a.length || !b.length) return 0;
  const dist = levenshtein(a, b);
  const maxLen = Math.max(a.length, b.length);
  return Math.round((1 - dist / maxLen) * 100);
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

export interface NameComparison {
  result: NameMatchResult;
  similarity: number;
  normalizedLeft: string;
  normalizedRight: string;
}

/**
 * Compares two names using suggested result bands:
 * 95-100% Strong Match, 85-94% Partial Match, below 85% Mismatch.
 * Thresholds are parameters so Build Custom flows can override them.
 */
export function compareNames(
  left: string | null | undefined,
  right: string | null | undefined,
  thresholds: { strong: number; partial: number } = { strong: 95, partial: 85 },
): NameComparison {
  if (!left || !right) {
    return {
      result: "INSUFFICIENT_DATA",
      similarity: 0,
      normalizedLeft: left ? normalizeName(left) : "",
      normalizedRight: right ? normalizeName(right) : "",
    };
  }
  const normalizedLeft = normalizeName(left);
  const normalizedRight = normalizeName(right);
  let similarity = nameSimilarity(normalizedLeft, normalizedRight);
  // Secondary pass: if the suffix-stripped cores match exactly, treat as a strong match
  // even if suffix normalization differs slightly (e.g. "LLP" vs "PARTNERSHIP").
  if (similarity < thresholds.strong) {
    const coreLeft = stripLegalSuffix(normalizedLeft);
    const coreRight = stripLegalSuffix(normalizedRight);
    if (coreLeft && coreLeft === coreRight) similarity = Math.max(similarity, 96);
  }
  const result: NameMatchResult =
    similarity >= thresholds.strong
      ? "STRONG_MATCH"
      : similarity >= thresholds.partial
        ? "PARTIAL_MATCH"
        : "MISMATCH";
  return { result, similarity, normalizedLeft, normalizedRight };
}
