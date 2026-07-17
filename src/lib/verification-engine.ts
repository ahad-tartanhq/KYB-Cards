// ---------------------------------------------------------------------------
// Verification engine — orchestrates a full verification run.
// ---------------------------------------------------------------------------
// Given a flow (Basic / Extra / Custom) and the identifiers the user
// entered, this module:
//   1. Executes the planned APIs (sequentially, respecting PAN's
//      discover-then-detail dependency) via verificationService.
//   2. Normalizes each response into CanonicalEvidence.
//   3. Evaluates the flow's CheckDefinitions using the comparison engine.
//   4. Computes the internal score/verdict via decisioning.ts.
//
// It intentionally keeps orchestration (this file) separate from the pure
// comparison functions (src/lib/comparisons/*) so the latter stay
// unit-testable without mocking async API calls.

import {
  type CanonicalEvidence,
  type CheckDefinition,
  type CheckResult,
  type CheckStatus,
  type LinkedCandidate,
  type PrototypeScenario,
  type RunExecutionStatus,
  type SourceBehaviorConfig,
  type SourceExecution,
  type VerdictModel,
  type VerificationLevel,
  type VerificationRun,
  type VerificationSource,
} from "./types";
import { ApiFailureError, verificationService } from "./verification-service";
import { evidenceFromCin, evidenceFromEpfo, evidenceFromGst, evidenceFromUdyam } from "./evidence";
import { compareNames } from "./comparisons/name";
import { compareAddresses } from "./comparisons/address";
import { compareEntityTypes } from "./comparisons/entity-type";
import { compareActivities } from "./comparisons/activity";
import { compareChronology, compareExactDates } from "./comparisons/date";
import { computeVerdict, DEFAULT_THRESHOLD, DEFAULT_VERDICT_MODEL } from "./decisioning";
import { filterEnabledChecks, generateChecksForSources } from "./execution-planner";

export interface VerificationEngineInputs {
  companyName: string;
  pan?: string;
  cin?: string;
  gstin?: string;
  epfoId?: string;
  udyamNumber?: string;
}

interface PanDiscovery {
  linkedCins: LinkedCandidate[];
  linkedGstins: LinkedCandidate[];
  bestName: string | null;
}

function rankCandidates(
  candidates: LinkedCandidate[],
  enteredIdentifier: string | undefined,
  companyName: string,
): LinkedCandidate | undefined {
  if (!candidates.length) return undefined;
  if (enteredIdentifier) {
    const match = candidates.find(
      (c) => c.identifier.toUpperCase() === enteredIdentifier.toUpperCase(),
    );
    if (match) return match;
  }
  // No identifier entered (or it didn't match): prefer active status, then best name match.
  const active = candidates.filter((c) => (c.status || "").toUpperCase() === "ACTIVE");
  const pool = active.length ? active : candidates;
  return pool
    .map((c) => ({ c, sim: compareNames(companyName, c.entityName).similarity }))
    .sort((a, b) => b.sim - a.sim)[0]?.c;
}

export interface RunVerificationParams {
  /** Basic / Extra / Build Custom — determines how checks are generated (see execution-planner.ts). */
  level: VerificationLevel;
  /** The sources selected for this run (1 for Basic, 2 for Extra, 1-5 for Build Custom). */
  sources: VerificationSource[];
  /** Optional per-source behaviour overrides (e.g. which PAN discovery APIs to run). Rarely used — sane defaults apply. */
  sourceConfig?: Partial<Record<VerificationSource, SourceBehaviorConfig>>;
  /** Internal-only overrides for tests; production callers never set these — sane defaults are used. */
  threshold?: number;
  verdictModel?: VerdictModel;
  /** Settings → per-check enable/disable overrides (see store.ts). Checks whose
   * label is explicitly disabled are filtered out before execution/evaluation —
   * they never appear in the run's results and can never affect the verdict.
   * Every check that survives the filter is treated as mandatory: the run is
   * only VERIFIED if every enabled check passes. Defaults to "everything
   * enabled" when omitted. */
  checkOverrides?: Record<string, boolean>;
  inputs: VerificationEngineInputs;
  scenario: PrototypeScenario;
  onProgress?: (executions: SourceExecution[]) => void;
}

/**
 * Runs the whole verification pipeline for a given level + set of sources.
 * Checks, weights and the internal threshold/verdict model are computed
 * fresh on every call by the execution planner + decisioning defaults —
 * there is no persisted, named "Verification Flow" object involved.
 */
export async function runVerification(params: RunVerificationParams): Promise<VerificationRun> {
  const {
    level,
    sources,
    sourceConfig = {},
    threshold = DEFAULT_THRESHOLD,
    verdictModel = DEFAULT_VERDICT_MODEL,
    checkOverrides = {},
    inputs,
    scenario,
  } = params;
  // Disabled checks (per Settings → Verification Checks) are dropped before
  // anything else runs: they must not be executed, evaluated, shown in the
  // result screen, or factored into the verdict in any way.
  const checks = filterEnabledChecks(generateChecksForSources(level, sources), checkOverrides);
  const executions: SourceExecution[] = [];
  const evidenceMap: Partial<Record<VerificationSource, CanonicalEvidence>> = {};
  let panDiscovery: PanDiscovery | undefined;

  const emit = () => params.onProgress?.(executions.map((e) => ({ ...e })));

  const pushExec = (exec: SourceExecution) => {
    executions.push(exec);
    emit();
  };

  // --- PAN discovery (runs first: CIN/GST detail calls may depend on it) ---
  if (sources.includes("PAN")) {
    const cfg = sourceConfig.PAN;
    const runToCin = cfg?.runPanToCin !== false;
    const runToGst = cfg?.runPanToGst !== false;
    const linkedCins: LinkedCandidate[] = [];
    const linkedGstins: LinkedCandidate[] = [];
    const names: string[] = [];

    if (runToCin) {
      const exec: SourceExecution = {
        id: `panToCin`,
        source: "PAN",
        apiType: "pan-to-cin",
        trigger: "USER_INPUT",
        inputIdentifier: inputs.pan,
        status: "running",
        startedAt: new Date().toISOString(),
      };
      pushExec(exec);
      try {
        const res = await verificationService.runPANToCIN(
          { companyName: inputs.companyName, pan: inputs.pan, cin: inputs.cin },
          scenario,
        );
        const candidates: LinkedCandidate[] = res.response.cin_details.map((d) => ({
          identifier: d.cin,
          entityName: d.entity_name,
        }));
        exec.linkedCandidates = candidates;
        linkedCins.push(...candidates);
        candidates.forEach((c) => names.push(c.entityName));
        exec.status = candidates.length ? "passed" : "no_record_found";
      } catch (e) {
        applyFailure(exec, e);
      }
      exec.completedAt = new Date().toISOString();
      emit();
    }

    if (runToGst) {
      const exec: SourceExecution = {
        id: `panToGst`,
        source: "PAN",
        apiType: "pan-gst-advanced-l2",
        trigger: "USER_INPUT",
        inputIdentifier: inputs.pan,
        status: "running",
        startedAt: new Date().toISOString(),
      };
      pushExec(exec);
      try {
        const res = await verificationService.runPANToGST(
          { companyName: inputs.companyName, pan: inputs.pan, gstin: inputs.gstin },
          scenario,
        );
        const candidates: LinkedCandidate[] = res.response.gstListAdvanced.map((d) => ({
          identifier: d.gstin,
          entityName: d.legalNameOfBusiness,
          status: d.sts,
        }));
        exec.linkedCandidates = candidates;
        linkedGstins.push(...candidates);
        candidates.forEach((c) => names.push(c.entityName));
        exec.status = candidates.length ? "passed" : "no_record_found";
      } catch (e) {
        applyFailure(exec, e);
      }
      exec.completedAt = new Date().toISOString();
      emit();
    }

    const bestName =
      rankCandidates(
        [...linkedCins, ...linkedGstins],
        inputs.cin || inputs.gstin,
        inputs.companyName,
      )?.entityName ||
      names[0] ||
      null;
    panDiscovery = { linkedCins, linkedGstins, bestName };
  }

  // --- Direct-input sources ---
  if (sources.includes("CIN")) {
    const exec: SourceExecution = {
      id: "cin",
      source: "CIN",
      apiType: "cin-advanced",
      trigger: "USER_INPUT",
      inputIdentifier: inputs.cin,
      status: "running",
      startedAt: new Date().toISOString(),
    };
    pushExec(exec);
    try {
      const res = await verificationService.runCIN(
        { companyName: inputs.companyName, cin: inputs.cin, pan: inputs.pan },
        scenario,
      );
      exec.evidence = evidenceFromCin(res, inputs.cin || "", exec.id);
      evidenceMap.CIN = exec.evidence;
      exec.status = "passed";
    } catch (e) {
      applyFailure(exec, e);
    }
    exec.completedAt = new Date().toISOString();
    emit();
  }

  if (sources.includes("GST")) {
    const exec: SourceExecution = {
      id: "gst",
      source: "GST",
      apiType: "gst-advanced-2",
      trigger: "USER_INPUT",
      inputIdentifier: inputs.gstin,
      status: "running",
      startedAt: new Date().toISOString(),
    };
    pushExec(exec);
    try {
      const res = await verificationService.runGST(
        { companyName: inputs.companyName, gstin: inputs.gstin },
        scenario,
      );
      exec.evidence = evidenceFromGst(res, inputs.gstin || "", exec.id);
      evidenceMap.GST = exec.evidence;
      exec.status = "passed";
    } catch (e) {
      applyFailure(exec, e);
    }
    exec.completedAt = new Date().toISOString();
    emit();
  }

  if (sources.includes("EPFO")) {
    const exec: SourceExecution = {
      id: "epfo",
      source: "EPFO",
      apiType: "epfo-detailed",
      trigger: "USER_INPUT",
      inputIdentifier: inputs.epfoId,
      status: "running",
      startedAt: new Date().toISOString(),
    };
    pushExec(exec);
    try {
      const res = await verificationService.runEPFO(
        { companyName: inputs.companyName, epfoId: inputs.epfoId },
        scenario,
      );
      exec.evidence = evidenceFromEpfo(res, inputs.epfoId || "", exec.id);
      evidenceMap.EPFO = exec.evidence;
      exec.status = "passed";
    } catch (e) {
      applyFailure(exec, e);
    }
    exec.completedAt = new Date().toISOString();
    emit();
  }

  if (sources.includes("UDYAM")) {
    const exec: SourceExecution = {
      id: "udyam",
      source: "UDYAM",
      apiType: "udyam-registration-details-with-certificate-v2",
      trigger: "USER_INPUT",
      inputIdentifier: inputs.udyamNumber,
      status: "running",
      startedAt: new Date().toISOString(),
    };
    pushExec(exec);
    try {
      const res = await verificationService.runUDYAM(
        { companyName: inputs.companyName, udyamNumber: inputs.udyamNumber },
        scenario,
      );
      exec.evidence = evidenceFromUdyam(res, inputs.udyamNumber || "", exec.id);
      evidenceMap.UDYAM = exec.evidence;
      exec.status = "passed";
    } catch (e) {
      applyFailure(exec, e);
    }
    exec.completedAt = new Date().toISOString();
    emit();
  }

  const checkResults = checks
    .filter((c) => c.enabled)
    .map((def) => evaluateCheck(def, { inputs, evidenceMap, panDiscovery, executions }));

  const { verdict: baseVerdict, score } = computeVerdict({
    checkResults,
    sourceExecutions: executions,
    threshold,
    verdictModel,
  });

  // Every check that made it past the checkOverrides filter above is
  // mandatory in this model — there is no "enabled but optional" state. The
  // internal score/threshold machinery above is left in place (never shown to
  // the user), but the observable verdict reduces to: VERIFIED iff every
  // enabled check passed, layered on top of whatever source-failure/PENDING
  // handling computeVerdict already applies.
  const anyEnabledCheckFailed = checkResults.some((r) => r.status === "FAIL");
  const verdict =
    baseVerdict === "VERIFIED" && anyEnabledCheckFailed ? "NOT_VERIFIED" : baseVerdict;

  const anyFailed = executions.some((e) => e.status === "failed" || e.status === "no_record_found");
  const allPassed = executions.every((e) => e.status === "passed");
  const executionStatus: RunExecutionStatus = allPassed
    ? "COMPLETED"
    : anyFailed && executions.some((e) => e.status === "passed")
      ? "PARTIALLY_COMPLETED"
      : anyFailed
        ? "FAILED"
        : "PENDING";

  return {
    id: crypto.randomUUID(),
    level,
    sources,
    inputs: {
      companyName: inputs.companyName,
      pan: inputs.pan,
      cin: inputs.cin,
      gstin: inputs.gstin,
      epfoId: inputs.epfoId,
      udyamNumber: inputs.udyamNumber,
    },
    sourceExecutions: executions,
    checkResults,
    internalScore: score,
    internalThreshold: threshold,
    verdict,
    executionStatus,
    scenario,
    createdAt: new Date().toISOString(),
  };
}

function applyFailure(exec: SourceExecution, e: unknown): void {
  if (e instanceof ApiFailureError) {
    exec.error = { type: e.type, message: e.message };
    exec.status = e.type === "NOT_FOUND" ? "no_record_found" : "failed";
  } else {
    exec.error = { type: "HTTP_5XX", message: e instanceof Error ? e.message : "Unknown error" };
    exec.status = "failed";
  }
}

// ---------------------------------------------------------------------------
// Check evaluation
// ---------------------------------------------------------------------------

interface CheckContext {
  inputs: VerificationEngineInputs;
  evidenceMap: Partial<Record<VerificationSource, CanonicalEvidence>>;
  panDiscovery?: PanDiscovery;
  executions: SourceExecution[];
}

function pass(
  def: CheckDefinition,
  message: string,
  details?: Record<string, unknown>,
): CheckResult {
  return {
    id: def.id,
    type: def.type,
    sources: def.sources,
    mandatory: def.mandatory,
    weight: def.weight,
    status: "PASS",
    displayMessage: message,
    internalDetails: details,
  };
}
function fail(
  def: CheckDefinition,
  message: string,
  details?: Record<string, unknown>,
): CheckResult {
  return {
    id: def.id,
    type: def.type,
    sources: def.sources,
    mandatory: def.mandatory,
    weight: def.weight,
    status: "FAIL",
    displayMessage: message,
    internalDetails: details,
  };
}
function unavailable(def: CheckDefinition, message: string): CheckResult {
  return {
    id: def.id,
    type: def.type,
    sources: def.sources,
    mandatory: def.mandatory,
    weight: def.weight,
    status: "UNAVAILABLE",
    displayMessage: message,
  };
}

function nameForSource(source: VerificationSource, ctx: CheckContext): string | null {
  if (source === "PAN") return ctx.panDiscovery?.bestName ?? null;
  return (
    ctx.evidenceMap[source]?.names.legalName ?? ctx.evidenceMap[source]?.names.tradeName ?? null
  );
}

function statusFor(source: VerificationSource, ctx: CheckContext): CheckStatus | "REVIEW" | null {
  if (source === "PAN") {
    const found =
      (ctx.panDiscovery?.linkedCins.length || 0) + (ctx.panDiscovery?.linkedGstins.length || 0) > 0;
    return found ? "PASS" : "FAIL";
  }
  const ev = ctx.evidenceMap[source];
  if (!ev) return null;
  if (ev.statuses.sourceStatus === "VALID") return "PASS";
  if (ev.statuses.sourceStatus === "INVALID") return "FAIL";
  return "REVIEW";
}

function evaluateCheck(def: CheckDefinition, ctx: CheckContext): CheckResult {
  const [a, b] = def.sources;

  switch (def.type) {
    case "SOURCE_AVAILABLE": {
      const exec = ctx.executions.filter((e) => e.source === a);
      const ok =
        a === "PAN"
          ? (ctx.panDiscovery?.linkedCins.length || 0) +
              (ctx.panDiscovery?.linkedGstins.length || 0) >
            0
          : exec.some((e) => e.status === "passed");
      return ok
        ? pass(def, `${a} source returned a valid record.`)
        : fail(def, `${a} source failed to return a record.`);
    }

    case "IDENTIFIER_MATCH": {
      if (a === "PAN") return pass(def, "PAN discovery does not require identifier equality.");
      const ev = ctx.evidenceMap[a];
      if (!ev) return fail(def, `${a} record unavailable.`);
      const returned =
        a === "CIN"
          ? ev.returnedIdentifiers.cin
          : a === "GST"
            ? ev.returnedIdentifiers.gstin
            : a === "EPFO"
              ? ev.returnedIdentifiers.epfoId
              : ev.returnedIdentifiers.udyamNumber;
      const entered =
        a === "CIN"
          ? ctx.inputs.cin
          : a === "GST"
            ? ctx.inputs.gstin
            : a === "EPFO"
              ? ctx.inputs.epfoId
              : ctx.inputs.udyamNumber;
      if (!entered) return unavailable(def, `No ${a} identifier entered.`);
      const ok = (returned || "").toUpperCase() === entered.toUpperCase();
      return ok
        ? pass(def, `${a} identifier matches user input.`)
        : fail(def, `${a} identifier returned by the source differs from the entered value.`);
    }

    case "NAME_PARITY": {
      if (def.sources.length === 1) {
        const name = nameForSource(a, ctx);
        const cmp = compareNames(ctx.inputs.companyName, name);
        if (cmp.result === "INSUFFICIENT_DATA")
          return unavailable(def, `${a} did not return a comparable name.`);
        const ok = cmp.result !== "MISMATCH";
        return ok
          ? pass(
              def,
              `User company name matches ${a} name (${cmp.result === "STRONG_MATCH" ? "strong match" : "partial match"}).`,
              { ...cmp },
            )
          : fail(def, `User company name does not match ${a} name.`, { ...cmp });
      }
      const nameA = nameForSource(a, ctx);
      const nameB = nameForSource(b, ctx);
      const cmp = compareNames(nameA, nameB);
      if (cmp.result === "INSUFFICIENT_DATA")
        return unavailable(def, `${a} or ${b} did not return a comparable name.`);
      return cmp.result !== "MISMATCH"
        ? pass(
            def,
            `${a} name matches ${b} name (${cmp.result === "STRONG_MATCH" ? "strong match" : "partial match"}).`,
            { ...cmp },
          )
        : fail(def, `${a} name differs from ${b} name.`, { ...cmp });
    }

    case "STATUS_VALID": {
      const st = statusFor(a, ctx);
      if (st === null || st === "REVIEW")
        return unavailable(def, `${a} status could not be determined.`);
      return st === "PASS"
        ? pass(def, `${a} status is valid/active.`)
        : fail(def, `${a} status is not active.`);
    }

    case "LINKAGE": {
      const sourcesSet = new Set(def.sources);
      if (sourcesSet.has("PAN") && sourcesSet.has("CIN")) {
        const entered = ctx.inputs.cin;
        const candidates = ctx.panDiscovery?.linkedCins || [];
        if (!candidates.length) return unavailable(def, "PAN to CIN returned no linked records.");
        if (!entered) return pass(def, "PAN returned at least one linked CIN.", { candidates });
        const ok = candidates.some((c) => c.identifier.toUpperCase() === entered.toUpperCase());
        return ok
          ? pass(def, "Entered CIN exists in PAN-linked CIN list.")
          : fail(def, "Entered CIN was not found in the PAN-linked CIN list.");
      }
      if (sourcesSet.has("PAN") && sourcesSet.has("GST")) {
        const entered = ctx.inputs.gstin;
        const candidates = ctx.panDiscovery?.linkedGstins || [];
        if (!candidates.length) return unavailable(def, "PAN to GST returned no linked records.");
        if (!entered) return pass(def, "PAN returned at least one linked GSTIN.", { candidates });
        const ok = candidates.some((c) => c.identifier.toUpperCase() === entered.toUpperCase());
        return ok
          ? pass(def, "Entered GSTIN exists in PAN-linked GST list.")
          : fail(def, "Entered GSTIN was not found in the PAN-linked GST list.");
      }
      return unavailable(def, "Linkage not supported for this source pair.");
    }

    case "ADDRESS_PARITY": {
      const addrA = ctx.evidenceMap[a]?.addresses[0];
      const addrB = ctx.evidenceMap[b]?.addresses[0];
      const cmp = compareAddresses(addrA, addrB);
      if (cmp.result === "INSUFFICIENT_DATA")
        return unavailable(def, `Address unavailable for ${a} and/or ${b}.`);
      const ok =
        cmp.result === "EXACT_MATCH" ||
        cmp.result === "STRONG_PARTIAL_MATCH" ||
        cmp.result === "WEAK_MATCH";
      return ok
        ? pass(
            def,
            `${a} address is consistent with ${b} address (${cmp.result.replace(/_/g, " ").toLowerCase()}).`,
            cmp.details,
          )
        : fail(def, `${a} address differs from ${b} address.`, cmp.details);
    }

    case "ENTITY_TYPE_PARITY": {
      const typeA = ctx.evidenceMap[a]?.entityType;
      const typeB = ctx.evidenceMap[b]?.entityType;
      const cmp = compareEntityTypes(typeA, typeB);
      if (cmp.result === "INSUFFICIENT_DATA")
        return unavailable(def, `Entity type unavailable for ${a} and/or ${b}.`);
      return cmp.result === "MATCH"
        ? pass(def, `${a} entity type matches ${b} entity type.`)
        : fail(def, `${a} entity type differs from ${b} entity type.`);
    }

    case "ACTIVITY_PARITY": {
      const actA = ctx.evidenceMap[a]?.activities || [];
      const actB = ctx.evidenceMap[b]?.activities || [];
      const cmp = compareActivities(actA, actB);
      if (cmp.result === "INSUFFICIENT_DATA")
        return unavailable(def, `Business activity unavailable for ${a} and/or ${b}.`);
      return cmp.result !== "MISMATCH"
        ? pass(def, `${a} business activity is consistent with ${b}.`, { overlap: cmp.overlap })
        : fail(def, `${a} business activity differs from ${b}.`, { overlap: cmp.overlap });
    }

    case "DATE_PARITY": {
      const evA = ctx.evidenceMap[a];
      const evB = ctx.evidenceMap[b];
      const incA = evA?.dates.incorporation;
      const incB = evB?.dates.incorporation;
      if (incA && incB) {
        const cmp = compareExactDates(incA, incB);
        if (cmp === "INSUFFICIENT_DATA") return unavailable(def, "Incorporation date unavailable.");
        return cmp === "MATCH"
          ? pass(def, `${a} incorporation date matches ${b}.`)
          : fail(def, `${a} incorporation date differs from ${b}.`);
      }
      const regDate = evB?.dates.registration || evB?.dates.setup || evB?.dates.registration;
      if (incA && regDate) {
        const cmp = compareChronology(incA, regDate);
        if (cmp === "INSUFFICIENT_DATA")
          return unavailable(def, "Dates unavailable for chronology check.");
        return cmp === "CHRONOLOGY_OK"
          ? pass(def, `${b} date follows ${a} incorporation date.`)
          : fail(def, `${b} date precedes ${a} incorporation date.`);
      }
      return unavailable(def, `Dates unavailable for ${a}/${b}.`);
    }

    case "FILING_STATUS": {
      const ev = ctx.evidenceMap[a];
      if (!ev?.statuses.filingStatus) return unavailable(def, `${a} filing status unavailable.`);
      const ok = ev.statuses.filingStatus.toUpperCase() === "FILED";
      return ok
        ? pass(def, `${a} filings are up to date.`)
        : fail(def, `${a} has outstanding/unfiled returns.`);
    }

    case "CERTIFICATE_AVAILABLE": {
      const ev = ctx.evidenceMap[a];
      const url = ev?.evidence.certificateUrl;
      return url
        ? pass(def, `${a} certificate is available for download.`)
        : fail(def, `${a} certificate is not available.`);
    }

    default:
      return unavailable(def, "Unsupported check type.");
  }
}
