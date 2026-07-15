// ---------------------------------------------------------------------------
// Internal decisioning & scoring (spec section 16).
// ---------------------------------------------------------------------------
// Score and threshold are computed here and stored on the VerificationRun,
// but per the spec they must never be surfaced on end-user screens — only
// the Build Custom admin config screen may show them.

import type { CheckResult, SourceExecution, Verdict, VerdictModel } from "./types";

// ---------------------------------------------------------------------------
// Defaults used when a verification run is constructed from level + sources
// alone (no persisted, admin-authored flow object). These are internal —
// never surfaced in any UI — and match what the former seeded flows used.
// ---------------------------------------------------------------------------
export const DEFAULT_THRESHOLD = 80;
export const DEFAULT_VERDICT_MODEL: VerdictModel = "MANDATORY_PLUS_THRESHOLD";

/**
 * Re-normalizes weights so that only checks with a PASS/FAIL status (i.e.
 * checks that were actually evaluable) count toward the total, and the
 * applicable weights always sum to 100. UNAVAILABLE checks contribute 0 and
 * their configured weight is redistributed proportionally across the
 * remaining applicable checks (section 16.2).
 */
export function normalizeCheckWeights(results: CheckResult[]): CheckResult[] {
  const applicable = results.filter((r) => r.status !== "UNAVAILABLE");
  const totalConfigured = applicable.reduce((sum, r) => sum + r.weight, 0);
  if (totalConfigured <= 0) {
    // Nothing to weigh — split evenly across applicable checks so a score is still computable.
    const even = applicable.length ? 100 / applicable.length : 0;
    return results.map((r) =>
      r.status === "UNAVAILABLE" ? { ...r, weight: 0 } : { ...r, weight: even },
    );
  }
  return results.map((r) =>
    r.status === "UNAVAILABLE"
      ? { ...r, weight: 0 }
      : { ...r, weight: (r.weight / totalConfigured) * 100 },
  );
}

export function computeScore(results: CheckResult[]): number {
  const total = results.reduce((sum, r) => (r.status === "PASS" ? sum + r.weight : sum), 0);
  return Math.round(total * 10) / 10;
}

export function hasMandatoryFailure(results: CheckResult[]): boolean {
  return results.some((r) => r.mandatory && r.status === "FAIL");
}

export interface VerdictInput {
  checkResults: CheckResult[];
  sourceExecutions: SourceExecution[];
  threshold: number;
  verdictModel: VerdictModel;
}

export interface VerdictOutput {
  verdict: Verdict;
  score: number;
}

export function computeVerdict({
  checkResults,
  sourceExecutions,
  threshold,
  verdictModel,
}: VerdictInput): VerdictOutput {
  const normalized = normalizeCheckWeights(checkResults);
  const score = computeScore(normalized);
  const mandatoryFailed = hasMandatoryFailure(normalized);
  const successfulSources = sourceExecutions.filter((s) => s.status === "passed").length;
  const anySourceNeedsReview = sourceExecutions.some(
    (s) => s.status === "retrying" || s.status === "no_record_found",
  );

  switch (verdictModel) {
    case "THRESHOLD_ONLY": {
      return { verdict: score >= threshold ? "VERIFIED" : "NOT_VERIFIED", score };
    }
    case "RAG": {
      if (mandatoryFailed) return { verdict: "NOT_VERIFIED", score };
      if (score >= threshold) return { verdict: "VERIFIED", score };
      if (score >= Math.max(0, threshold - 15)) return { verdict: "PENDING_REVIEW", score };
      return { verdict: "NOT_VERIFIED", score };
    }
    case "SOURCE_MINIMUM": {
      if (mandatoryFailed) return { verdict: "NOT_VERIFIED", score };
      return { verdict: successfulSources >= 2 ? "VERIFIED" : "NOT_VERIFIED", score };
    }
    case "MANDATORY_PLUS_THRESHOLD":
    default: {
      if (mandatoryFailed) return { verdict: "NOT_VERIFIED", score };
      if (anySourceNeedsReview) return { verdict: "PENDING_REVIEW", score };
      return { verdict: score >= threshold ? "VERIFIED" : "NOT_VERIFIED", score };
    }
  }
}
