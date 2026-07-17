// ---------------------------------------------------------------------------
// API execution planner (spec sections 8, 10.5, 11.4, 12).
// ---------------------------------------------------------------------------
// Given a set of selected sources (and optional per-source behaviour config),
// produces:
//   1. the ordered plan of APIs to call, including derived/chained calls
//      (PAN -> CIN, PAN -> GST, CIN -> PAN -> GST, CIN -> PAN -> CIN, ...)
//   2. the set of checks that can validly be generated for that source
//      combination (used to drive Extra's dynamic checks and Build Custom's
//      "Available" / "Unavailable" check preview).
//
// This module intentionally never hardcodes a short list of "supported
// pairs" — Extra and Build Custom both call the same capability-intersection
// logic used here for any 1-5 source combination.

import {
  ALL_SOURCES,
  SOURCE_CAPABILITIES,
  type Capability,
  type CheckDefinition,
  type CheckType,
  type FailureAction,
  type SourceBehaviorConfig,
  type VerificationLevel,
  type VerificationSource,
} from "./types";

// ---------------------------------------------------------------------------
// Capability helpers
// ---------------------------------------------------------------------------

/** Sources that produce their own canonical business-profile evidence directly (i.e. not PAN). */
export function profileSources(
  sources: VerificationSource[],
): Exclude<VerificationSource, "PAN">[] {
  return sources.filter((s): s is Exclude<VerificationSource, "PAN"> => s !== "PAN");
}

export function capabilitiesOf(source: VerificationSource): Capability[] {
  if (source === "PAN") return []; // discovery-only; capabilities come from whatever it derives.
  return SOURCE_CAPABILITIES[source];
}

/** Intersection of capabilities across two or more profile sources. */
export function intersectCapabilities(sources: VerificationSource[]): Capability[] {
  const profiles = profileSources(sources);
  if (profiles.length === 0) return [];
  let acc = new Set(capabilitiesOf(profiles[0]));
  for (const s of profiles.slice(1)) {
    const caps = new Set(capabilitiesOf(s));
    acc = new Set([...acc].filter((c) => caps.has(c)));
  }
  return [...acc];
}

/** Whether a direct-linkage exists between two selected sources (section 10.3 / 13). */
export function hasDirectLinkage(a: VerificationSource, b: VerificationSource): boolean {
  const set = new Set([a, b]);
  if (set.has("PAN") && set.has("CIN")) return true; // PAN -> CIN, and CIN Detailed -> PAN extraction
  if (set.has("PAN") && set.has("GST")) return true; // PAN -> GST
  return false;
}

// ---------------------------------------------------------------------------
// API execution plan
// ---------------------------------------------------------------------------

export interface PlannedApiCall {
  id: string;
  apiType:
    | "cin-advanced"
    | "pan-to-cin"
    | "gst-advanced-2"
    | "pan-gst-advanced-l2"
    | "epfo-detailed"
    | "udyam-registration-details-with-certificate-v2";
  source: VerificationSource;
  trigger: "USER_INPUT" | "DERIVED";
  dependsOn?: string; // id of the PlannedApiCall providing its input
  optional?: boolean;
}

/**
 * Builds the ordered API execution plan for a set of selected sources.
 * PAN defaults to running both discovery APIs unless sourceConfig narrows it
 * (spec section 8: "Recommended defaults — Basic PAN: run both").
 */
export function planApiExecutions(
  sources: VerificationSource[],
  sourceConfig: Partial<Record<VerificationSource, SourceBehaviorConfig>> = {},
): PlannedApiCall[] {
  const plan: PlannedApiCall[] = [];
  let seq = 0;
  const nextId = () => `call-${seq++}`;

  if (sources.includes("PAN")) {
    const cfg = sourceConfig.PAN;
    const runToCin = cfg?.runPanToCin !== false; // default true
    const runToGst = cfg?.runPanToGst !== false; // default true
    if (runToCin)
      plan.push({ id: nextId(), apiType: "pan-to-cin", source: "PAN", trigger: "USER_INPUT" });
    if (runToGst)
      plan.push({
        id: nextId(),
        apiType: "pan-gst-advanced-l2",
        source: "PAN",
        trigger: "USER_INPUT",
      });
  }

  if (sources.includes("CIN")) {
    plan.push({ id: nextId(), apiType: "cin-advanced", source: "CIN", trigger: "USER_INPUT" });
  }

  if (sources.includes("GST")) {
    plan.push({ id: nextId(), apiType: "gst-advanced-2", source: "GST", trigger: "USER_INPUT" });
  }

  if (sources.includes("EPFO")) {
    plan.push({ id: nextId(), apiType: "epfo-detailed", source: "EPFO", trigger: "USER_INPUT" });
  }

  if (sources.includes("UDYAM")) {
    plan.push({
      id: nextId(),
      apiType: "udyam-registration-details-with-certificate-v2",
      source: "UDYAM",
      trigger: "USER_INPUT",
    });
  }

  return plan;
}

// ---------------------------------------------------------------------------
// Dynamic check generation
// ---------------------------------------------------------------------------

const CAPABILITY_CHECK_TYPE: Partial<Record<Capability, CheckType>> = {
  address: "ADDRESS_PARITY",
  entity_type: "ENTITY_TYPE_PARITY",
  business_activity: "ACTIVITY_PARITY",
  incorporation_date: "DATE_PARITY",
  registration_date: "DATE_PARITY",
  filing_status: "FILING_STATUS",
  certificate: "CERTIFICATE_AVAILABLE",
};

function label(type: CheckType, sources: VerificationSource[]): string {
  const pair = sources.join(" vs ");
  switch (type) {
    case "NAME_PARITY":
      return sources.length === 1
        ? `User company name vs ${sources[0]} name`
        : `Company-name parity: ${pair}`;
    case "IDENTIFIER_MATCH":
      return `${sources[0]} identifier matches user-entered value`;
    case "LINKAGE":
      return `Direct linkage: ${pair}`;
    case "STATUS_VALID":
      return `${sources[0]} status is valid`;
    case "ADDRESS_PARITY":
      return `Address parity: ${pair}`;
    case "ENTITY_TYPE_PARITY":
      return `Entity-type parity: ${pair}`;
    case "ACTIVITY_PARITY":
      return `Business-activity parity: ${pair}`;
    case "DATE_PARITY":
      return `Date parity/chronology: ${pair}`;
    case "FILING_STATUS":
      return `${sources[0]} filing status is valid`;
    case "CERTIFICATE_AVAILABLE":
      return `${sources[0]} certificate is available`;
    case "SOURCE_AVAILABLE":
      return `${sources[0]} source returned successfully`;
    default:
      return type;
  }
}

function makeCheck(
  type: CheckType,
  sources: VerificationSource[],
  mandatory: boolean,
  weight: number,
  failureAction: FailureAction = "REDUCE_SCORE",
): CheckDefinition {
  return {
    id: `${type.toLowerCase()}-${sources.join("-").toLowerCase()}`,
    type,
    label: label(type, sources),
    sources,
    mandatory,
    weight,
    enabled: true,
    failureAction,
    unavailableAction: "SKIP_AND_REWEIGHT",
  };
}

/** Basic: exactly one source. Section 9.8 defaults. */
function generateBasicChecks(sources: VerificationSource[]): CheckDefinition[] {
  const source = sources[0];
  const checks: CheckDefinition[] = [
    makeCheck("SOURCE_AVAILABLE", [source], true, 0, "NOT_VERIFIED"),
    makeCheck("IDENTIFIER_MATCH", [source], true, 0, "NOT_VERIFIED"),
    makeCheck("NAME_PARITY", [source], true, 80, "NOT_VERIFIED"),
    makeCheck("STATUS_VALID", [source], true, 20, "NOT_VERIFIED"),
  ];
  return checks;
}

/** Extra: exactly two sources, dynamic checks generated from capability intersection. Section 10. */
function generateExtraChecks(sources: [VerificationSource, VerificationSource]): CheckDefinition[] {
  const [a, b] = sources;
  const checks: CheckDefinition[] = [];
  checks.push(makeCheck("SOURCE_AVAILABLE", [a], true, 0, "NOT_VERIFIED"));
  checks.push(makeCheck("SOURCE_AVAILABLE", [b], true, 0, "NOT_VERIFIED"));
  checks.push(makeCheck("NAME_PARITY", [a], true, 15, "NOT_VERIFIED"));
  checks.push(makeCheck("NAME_PARITY", [b], true, 15, "NOT_VERIFIED"));
  checks.push(makeCheck("NAME_PARITY", [a, b], true, 25, "NOT_VERIFIED"));
  checks.push(makeCheck("STATUS_VALID", [a], true, 7.5, "NOT_VERIFIED"));
  checks.push(makeCheck("STATUS_VALID", [b], true, 7.5, "NOT_VERIFIED"));

  const direct = hasDirectLinkage(a, b);
  if (direct) {
    checks.push(makeCheck("LINKAGE", [a, b], false, 20, "MANUAL_REVIEW"));
  }

  // Secondary parity: redistribute the linkage weight (or its own share) across
  // whichever capabilities the two sources actually share.
  const shared = intersectCapabilities([a, b]).filter((c) => c !== "name" && c !== "status");
  const secondaryTotal = direct ? 10 : 30;
  const perCheck = shared.length ? secondaryTotal / shared.length : 0;
  for (const cap of shared) {
    const type = CAPABILITY_CHECK_TYPE[cap];
    if (!type) continue;
    checks.push(makeCheck(type, [a, b], false, Math.round(perCheck * 10) / 10, "REDUCE_SCORE"));
  }

  return checks;
}

/** Build Custom: any 1-5 sources. Generates the full pairwise-available check set. */
function generateCustomChecks(sources: VerificationSource[]): CheckDefinition[] {
  const checks: CheckDefinition[] = [];
  for (const s of sources) {
    checks.push(makeCheck("SOURCE_AVAILABLE", [s], true, 0, "NOT_VERIFIED"));
    checks.push(makeCheck("NAME_PARITY", [s], true, 0, "NOT_VERIFIED"));
    checks.push(makeCheck("STATUS_VALID", [s], true, 0, "NOT_VERIFIED"));
  }

  const profiles = profileSources(sources);
  for (let i = 0; i < profiles.length; i++) {
    for (let j = i + 1; j < profiles.length; j++) {
      const a = profiles[i];
      const b = profiles[j];
      checks.push(makeCheck("NAME_PARITY", [a, b], false, 0, "REDUCE_SCORE"));
      const shared = intersectCapabilities([a, b]).filter((c) => c !== "name" && c !== "status");
      for (const cap of shared) {
        const type = CAPABILITY_CHECK_TYPE[cap];
        if (!type) continue;
        checks.push(makeCheck(type, [a, b], false, 0, "REDUCE_SCORE"));
      }
    }
  }

  if (sources.includes("PAN")) {
    if (sources.includes("CIN"))
      checks.push(makeCheck("LINKAGE", ["PAN", "CIN"], false, 0, "MANUAL_REVIEW"));
    if (sources.includes("GST"))
      checks.push(makeCheck("LINKAGE", ["PAN", "GST"], false, 0, "MANUAL_REVIEW"));
  }

  // De-duplicate by id (a check could otherwise appear twice for symmetric pairs).
  const seen = new Set<string>();
  return checks.filter((c) => (seen.has(c.id) ? false : (seen.add(c.id), true)));
}

export function generateChecksForSources(
  level: VerificationLevel,
  sources: VerificationSource[],
): CheckDefinition[] {
  if (level === "BASIC") {
    if (sources.length !== 1) throw new Error("Basic verification requires exactly one source.");
    return generateBasicChecks(sources);
  }
  if (level === "EXTRA") {
    if (sources.length !== 2) throw new Error("Extra verification requires exactly two sources.");
    return generateExtraChecks(sources as [VerificationSource, VerificationSource]);
  }
  if (sources.length < 1 || sources.length > 5)
    throw new Error("Build Custom requires one to five sources.");
  return generateCustomChecks(sources);
}

/**
 * Whether the given source selection satisfies the counting rule for a
 * level: Basic = exactly 1, Extra = exactly 2, Build Custom = 1 to 5.
 * Used by the corporate-creation wizard and re-verification screens to
 * enable/disable their "Continue" buttons.
 */
export function sourceSelectionValid(
  level: VerificationLevel,
  sources: VerificationSource[],
): boolean {
  if (level === "BASIC") return sources.length === 1;
  if (level === "EXTRA") return sources.length === 2;
  return sources.length >= 1 && sources.length <= 5;
}

/** All 31 non-empty subsets of the five sources (used by Build Custom + tests). */
export function allNonEmptySourceCombinations(): VerificationSource[][] {
  const combos: VerificationSource[][] = [];
  const n = ALL_SOURCES.length;
  for (let mask = 1; mask < 1 << n; mask++) {
    const combo: VerificationSource[] = [];
    for (let i = 0; i < n; i++) if (mask & (1 << i)) combo.push(ALL_SOURCES[i]);
    combos.push(combo);
  }
  return combos;
}

// ---------------------------------------------------------------------------
// Per-check enable/disable overrides (settings.verification-flows.tsx +
// verification-engine.ts). Overrides are keyed by a check's plain-language
// label, which is stable/deterministic for a given level+sources combo (and,
// by design, often reused across combos — e.g. "CIN status is valid" means
// the same thing everywhere CIN appears, so disabling it once applies
// uniformly). Absence of a key means "enabled" — this is what keeps existing
// behavior unchanged until an admin explicitly disables something.
// ---------------------------------------------------------------------------

export function isCheckEnabled(overrides: Record<string, boolean>, label: string): boolean {
  return overrides[label] !== false;
}

/** Filters a check list down to only the ones not explicitly disabled via overrides. */
export function filterEnabledChecks<T extends { label: string }>(
  checks: T[],
  overrides: Record<string, boolean>,
): T[] {
  return checks.filter((c) => isCheckEnabled(overrides, c.label));
}

/**
 * True when `label` is the last remaining enabled check among `checks` (given
 * the current overrides) — used by the settings UI to stop an admin from
 * disabling every check for a level+sources combo, which would leave nothing
 * to gate the verdict.
 */
export function wouldDisableLastCheck(
  checks: { label: string }[],
  overrides: Record<string, boolean>,
  label: string,
): boolean {
  const enabled = checks.filter((c) => isCheckEnabled(overrides, c.label));
  return enabled.length === 1 && enabled[0].label === label;
}
