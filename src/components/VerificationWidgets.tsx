import { Badge } from "@/components/AppShell";
import {
  ALL_SOURCES,
  API_NAMES,
  PROTOTYPE_SCENARIOS,
  type CheckResult,
  type PrototypeScenario,
  type SourceExecution,
  type VerificationLevel,
  type VerificationSource,
} from "@/lib/types";
import { sourceSelectionValid } from "@/lib/execution-planner";
import {
  Check,
  X,
  Loader2,
  Clock,
  AlertTriangle,
  ShieldCheck,
  ShieldAlert,
  ShieldQuestion,
  Download,
  FlaskConical,
} from "lucide-react";

export function LevelBadge({ level }: { level: VerificationLevel }) {
  const label = level === "BASIC" ? "Basic" : level === "EXTRA" ? "Extra" : "Build Custom";
  return (
    <Badge variant={level === "CUSTOM" ? "default" : level === "EXTRA" ? "warning" : "muted"}>
      {label}
    </Badge>
  );
}

// ---------------------------------------------------------------------------
// Level (Basic / Extra / Build Custom) + source picker — the "real
// decision-making" surface for a verification run. There is no persisted,
// named flow behind this: selecting a level + sources is all a run needs.
// ---------------------------------------------------------------------------

export const LEVEL_INFO: Record<VerificationLevel, { title: string; description: string }> = {
  BASIC: { title: "Basic", description: "Verify against exactly one source." },
  EXTRA: { title: "Extra", description: "Cross-verify exactly two sources." },
  CUSTOM: {
    title: "Build Custom",
    description: "Configure one to five sources for full control.",
  },
};

export function LevelCards({
  value,
  onChange,
}: {
  value: VerificationLevel | null;
  onChange: (level: VerificationLevel) => void;
}) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {(Object.keys(LEVEL_INFO) as VerificationLevel[]).map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => onChange(l)}
          className={
            "text-left rounded-xl border p-5 transition bg-card " +
            (value === l ? "ring-2 ring-primary border-primary" : "hover:bg-muted")
          }
        >
          <div className="mb-2">
            <LevelBadge level={l} />
          </div>
          <div className="font-semibold mb-1 break-words">{LEVEL_INFO[l].title}</div>
          <div className="text-sm text-muted-foreground">{LEVEL_INFO[l].description}</div>
        </button>
      ))}
    </div>
  );
}

function sourcePickerHelperText(level: VerificationLevel): string {
  if (level === "BASIC") return "Select exactly 1 source";
  if (level === "EXTRA") return "Select exactly 2 sources";
  return "Select 1 to 5 sources";
}

export function SourcePicker({
  level,
  value,
  onChange,
}: {
  level: VerificationLevel;
  value: VerificationSource[];
  onChange: (sources: VerificationSource[]) => void;
}) {
  const toggle = (s: VerificationSource) => {
    if (level === "BASIC") {
      onChange([s]);
      return;
    }
    if (level === "EXTRA") {
      if (value.includes(s)) {
        onChange(value.filter((x) => x !== s));
        return;
      }
      if (value.length >= 2) {
        // Keep it simple: replace the oldest selection so exactly 2 stay selected.
        onChange([value[1], s]);
        return;
      }
      onChange([...value, s]);
      return;
    }
    // CUSTOM: 1-5 sources, plain checkboxes.
    if (value.includes(s)) {
      onChange(value.filter((x) => x !== s));
      return;
    }
    if (value.length >= 5) return;
    onChange([...value, s]);
  };

  return (
    <div>
      <div className="text-xs text-muted-foreground mb-2">
        {sourcePickerHelperText(level)} — Selected: {value.length}
      </div>
      <div className="flex flex-wrap gap-2">
        {ALL_SOURCES.map((s) => {
          const on = value.includes(s);
          return (
            <button
              key={s}
              type="button"
              onClick={() => toggle(s)}
              className={
                "px-3 py-1.5 rounded-full text-sm border transition " +
                (on ? "bg-accent text-accent-foreground border-accent" : "bg-card hover:bg-muted")
              }
            >
              {on && <Check className="inline h-3 w-3 mr-1" />}
              {s}
            </button>
          );
        })}
      </div>
      {value.includes("PAN") && (
        <div className="mt-3 rounded-lg border bg-muted/40 p-3 text-xs text-muted-foreground">
          PAN is a discovery identifier — HyperVerify will run PAN → CIN and PAN → GST to derive a
          comparable business identity.
        </div>
      )}
    </div>
  );
}

/** Combined level + source picker, used by the corporate-creation wizard, the
 * re-verification screen and the connections inline flow. Reveals the source
 * picker once a level card is selected, matching the spec's "no separate
 * step/page" requirement. */
export function LevelSourceStep({
  level,
  sources,
  onLevelChange,
  onSourcesChange,
}: {
  level: VerificationLevel | null;
  sources: VerificationSource[];
  onLevelChange: (level: VerificationLevel) => void;
  onSourcesChange: (sources: VerificationSource[]) => void;
}) {
  return (
    <div className="space-y-5">
      <LevelCards
        value={level}
        onChange={(l) => {
          onLevelChange(l);
          onSourcesChange([]);
        }}
      />
      {level && (
        <div className="rounded-xl border bg-surface/40 p-5">
          <SourcePicker level={level} value={sources} onChange={onSourcesChange} />
        </div>
      )}
    </div>
  );
}

export function levelSourcesValid(level: VerificationLevel | null, sources: VerificationSource[]) {
  return level !== null && sourceSelectionValid(level, sources);
}

/**
 * Non-production control that lets a tester force a specific HyperVerify
 * outcome (pass, mismatch, API failure modes, edge cases, ...). Clearly
 * labeled so it is never mistaken for a real product surface.
 */
export function PrototypeScenarioPicker({
  value,
  onChange,
}: {
  value: PrototypeScenario;
  onChange: (v: PrototypeScenario) => void;
}) {
  return (
    <div className="rounded-xl border border-dashed border-amber-400/60 bg-amber-50/60 p-4">
      <div className="flex items-center gap-2 text-sm font-semibold text-amber-700">
        <FlaskConical className="h-4 w-4" /> Prototype Scenario (test only — not shown to real
        users)
      </div>
      <p className="mt-1 text-xs text-amber-700/80">
        Force a specific HyperVerify outcome to exercise this flow's behaviour, without needing a
        live backend.
      </p>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as PrototypeScenario)}
        className="mt-3 h-10 w-full max-w-md rounded-lg border border-amber-300 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-amber-300"
      >
        {PROTOTYPE_SCENARIOS.map((s) => (
          <option key={s.value} value={s.value}>
            {s.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function SourceExecutionList({ executions }: { executions: SourceExecution[] }) {
  return (
    <ul className="space-y-2">
      {executions.map((e) => (
        <li
          key={e.id}
          className={
            "flex items-center gap-3 rounded-lg border p-3 transition " + statusTone(e.status)
          }
        >
          <div className="h-6 w-6 rounded-full flex items-center justify-center bg-card border shrink-0">
            {statusIcon(e.status)}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium">{API_NAMES[e.apiType]}</div>
            <div className="text-xs text-muted-foreground">
              {e.source}
              {e.trigger === "DERIVED" ? " • derived" : ""}
            </div>
          </div>
          <span className="text-xs font-medium text-muted-foreground shrink-0">
            {statusLabel(e.status)}
          </span>
        </li>
      ))}
    </ul>
  );
}

function statusTone(status: SourceExecution["status"]): string {
  switch (status) {
    case "passed":
      return "bg-success-soft/40 border-success/30";
    case "failed":
      return "bg-destructive-soft/40 border-destructive/30";
    case "no_record_found":
      return "bg-warning-soft/40 border-[oklch(0.85_0.12_75)]/50";
    case "retrying":
      return "bg-primary-soft/40 border-primary/30";
    case "running":
      return "bg-primary-soft/40 border-primary/30";
    default:
      return "bg-surface";
  }
}
function statusIcon(status: SourceExecution["status"]) {
  switch (status) {
    case "passed":
      return <Check className="h-3.5 w-3.5 text-success" />;
    case "failed":
      return <X className="h-3.5 w-3.5 text-destructive" />;
    case "no_record_found":
      return <AlertTriangle className="h-3.5 w-3.5 text-[oklch(0.53_0.15_74)]" />;
    case "retrying":
      return <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />;
    case "running":
      return <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />;
    default:
      return <Clock className="h-3.5 w-3.5 text-muted-foreground" />;
  }
}
function statusLabel(status: SourceExecution["status"]): string {
  switch (status) {
    case "passed":
      return "Passed";
    case "failed":
      return "Failed";
    case "no_record_found":
      return "No Record Found";
    case "retrying":
      return "Retrying…";
    case "running":
      return "Running…";
    default:
      return "Queued";
  }
}

export function CheckResultsList({ results }: { results: CheckResult[] }) {
  if (results.length === 0)
    return <div className="text-sm text-muted-foreground">No checks were evaluated.</div>;
  return (
    <ul className="space-y-2">
      {results.map((c) => (
        <li key={c.id} className="flex items-start gap-2.5 text-sm">
          {c.status === "PASS" && <Check className="h-4 w-4 text-success mt-0.5 shrink-0" />}
          {c.status === "FAIL" && <X className="h-4 w-4 text-destructive mt-0.5 shrink-0" />}
          {c.status === "UNAVAILABLE" && (
            <Clock className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
          )}
          <div>
            <div className="font-medium flex items-center gap-1.5">
              {c.displayMessage}
              {c.mandatory && <Badge variant="muted">Mandatory</Badge>}
            </div>
            {c.status === "UNAVAILABLE" && (
              <div className="text-xs text-muted-foreground">
                Unavailable — not counted toward the verdict.
              </div>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

export function VerdictBanner({
  verdict,
}: {
  verdict: "VERIFIED" | "NOT_VERIFIED" | "PENDING_REVIEW" | "Verification Not Required";
}) {
  if (verdict === "VERIFIED") {
    return (
      <div className="rounded-xl border p-6 bg-success-soft border-success/30">
        <div className="flex items-center gap-3">
          <ShieldCheck className="h-6 w-6 text-success" />
          <div>
            <div className="text-xs uppercase tracking-wide text-muted-foreground">
              Final Verdict
            </div>
            <div className="text-lg font-bold">Verified</div>
          </div>
        </div>
      </div>
    );
  }
  if (verdict === "PENDING_REVIEW") {
    return (
      <div className="rounded-xl border p-6 bg-warning-soft border-[oklch(0.85_0.12_75)]/50">
        <div className="flex items-center gap-3">
          <ShieldQuestion className="h-6 w-6 text-[oklch(0.53_0.15_74)]" />
          <div>
            <div className="text-xs uppercase tracking-wide text-muted-foreground">
              Final Verdict
            </div>
            <div className="text-lg font-bold">Pending Review</div>
          </div>
        </div>
      </div>
    );
  }
  if (verdict === "Verification Not Required") {
    return (
      <div className="rounded-xl border p-6 bg-muted/40">
        <div className="flex items-center gap-3">
          <ShieldQuestion className="h-6 w-6 text-muted-foreground" />
          <div>
            <div className="text-xs uppercase tracking-wide text-muted-foreground">
              Final Verdict
            </div>
            <div className="text-lg font-bold">Verification Not Required</div>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="rounded-xl border p-6 bg-destructive-soft border-destructive/30">
      <div className="flex items-center gap-3">
        <ShieldAlert className="h-6 w-6 text-destructive" />
        <div>
          <div className="text-xs uppercase tracking-wide text-muted-foreground">Final Verdict</div>
          <div className="text-lg font-bold">Not Verified</div>
        </div>
      </div>
    </div>
  );
}

export function SourceEvidenceCards({ executions }: { executions: SourceExecution[] }) {
  return (
    <div className="space-y-4">
      {executions.map((e) => (
        <div key={e.id} className="rounded-lg border bg-surface p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="font-medium text-sm">
              {API_NAMES[e.apiType]}{" "}
              <span className="text-muted-foreground font-normal">({e.source})</span>
            </div>
            <Badge
              variant={
                e.status === "passed"
                  ? "success"
                  : e.status === "failed"
                    ? "danger"
                    : e.status === "no_record_found"
                      ? "warning"
                      : "muted"
              }
            >
              {statusLabel(e.status)}
            </Badge>
          </div>
          {e.error && (
            <div className="text-xs text-destructive mb-2">
              {e.error.type}: {e.error.message}
            </div>
          )}
          {e.linkedCandidates && e.linkedCandidates.length > 0 && (
            <div className="text-sm space-y-1 mb-2">
              <div className="text-xs uppercase text-muted-foreground tracking-wide">
                Linked records
              </div>
              {e.linkedCandidates.map((c) => (
                <div
                  key={c.identifier}
                  className="flex justify-between gap-3 py-1 border-b border-border/50 last:border-0"
                >
                  <span className="text-muted-foreground">{c.identifier}</span>
                  <span className="font-medium text-right">
                    {c.entityName}
                    {c.status ? ` — ${c.status}` : ""}
                  </span>
                </div>
              ))}
            </div>
          )}
          {e.evidence && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2 text-sm">
              <Row label="Legal Name" value={e.evidence.names.legalName} />
              <Row label="Trade Name" value={e.evidence.names.tradeName} />
              <Row label="Address" value={e.evidence.addresses[0]?.raw} />
              <Row label="Entity Type" value={e.evidence.rawEntityType} />
              <Row label="Status" value={e.evidence.statuses.rawSourceStatus} />
              <Row label="Filing Status" value={e.evidence.statuses.filingStatus} />
              <Row label="Incorporation Date" value={e.evidence.dates.incorporation} />
              <Row label="Registration Date" value={e.evidence.dates.registration} />
              <Row label="Business Activity" value={e.evidence.activities.join(", ")} />
              {e.evidence.evidence.certificateUrl !== undefined && (
                <div className="flex justify-between gap-3 py-1 border-b border-border/50 last:border-0">
                  <span className="text-muted-foreground">Certificate</span>
                  {e.evidence.evidence.certificateUrl ? (
                    <a
                      href={e.evidence.evidence.certificateUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-primary text-xs font-medium hover:underline"
                    >
                      <Download className="h-3 w-3" /> Download
                    </a>
                  ) : (
                    <span className="text-xs text-muted-foreground">Not available</span>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function Row({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <div className="flex justify-between gap-3 py-1 border-b border-border/50 last:border-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium text-right">{value}</span>
    </div>
  );
}
