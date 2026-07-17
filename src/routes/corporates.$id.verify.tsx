import { createFileRoute, Link, useNavigate, useParams } from "@tanstack/react-router";
import { useState } from "react";
import { AppShell, Badge } from "@/components/AppShell";
import {
  CheckResultsList,
  LevelBadge,
  levelSourcesValid,
  PrototypeScenarioPicker,
  SourceEvidenceCards,
  SourceExecutionList,
  VerdictBanner,
} from "@/components/VerificationWidgets";
import { useApp } from "@/lib/store";
import { runVerification } from "@/lib/verification-engine";
import type { PrototypeScenario, SourceExecution, VerificationRun } from "@/lib/types";
import { ShieldCheck, ShieldOff, Info, Loader2, AlertTriangle } from "lucide-react";

export const Route = createFileRoute("/corporates/$id/verify")({
  component: VerifyExisting,
});

function VerifyExisting() {
  const { id } = useParams({ from: "/corporates/$id/verify" });
  const navigate = useNavigate();
  const corporate = useApp((s) => s.corporates.find((c) => c.id === id));
  const verificationEnabled = useApp((s) => s.verificationEnabled);
  const verificationLevel = useApp((s) => s.verificationLevel);
  const verificationSources = useApp((s) => s.verificationSources);
  const checkOverrides = useApp((s) => s.checkOverrides);
  const updateCorporate = useApp((s) => s.updateCorporate);
  const addRun = useApp((s) => s.addRun);

  const configured = levelSourcesValid(verificationLevel, verificationSources);
  const level = configured ? verificationLevel : null;
  const sources = configured ? verificationSources : [];
  const [pan, setPan] = useState("");
  const [cin, setCin] = useState("");
  const [gst, setGst] = useState("");
  const [epfo, setEpfo] = useState("");
  const [udyam, setUdyam] = useState("");
  const [scenario, setScenario] = useState<PrototypeScenario>("pass");
  const [status, setStatus] = useState<"idle" | "running" | "done">("idle");
  const [executions, setExecutions] = useState<SourceExecution[]>([]);
  const [result, setResult] = useState<VerificationRun | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [overrideDisabled, setOverrideDisabled] = useState(false);

  if (!corporate) {
    return (
      <AppShell title="Corporate not found">
        <button onClick={() => navigate({ to: "/corporates" })} className="text-primary text-sm">
          Back to corporates
        </button>
      </AppShell>
    );
  }

  // Verification is gated by the global Settings toggle. If verification is
  // currently disabled workspace-wide, we explain that and offer an explicit
  // manual override rather than silently blocking re-verification.
  const canVerify = verificationEnabled || overrideDisabled;

  const validate = () => {
    const e: Record<string, string> = {};
    if (!level || !levelSourcesValid(level, sources)) e.level = "Select a level and sources";
    if (level) {
      if (sources.includes("PAN") && !pan) e.pan = "PAN is required";
      if (sources.includes("CIN") && !cin) e.cin = "CIN is required";
      if (sources.includes("GST") && !gst) e.gst = "GSTIN is required";
      if (sources.includes("EPFO") && !epfo) e.epfo = "EPFO ID is required";
      if (sources.includes("UDYAM") && !udyam) e.udyam = "UDYAM is required";
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const run = async () => {
    if (!validate() || !level) return;
    setStatus("running");
    setResult(null);
    setExecutions([]);
    const r = await runVerification({
      level,
      sources,
      inputs: {
        companyName: corporate.companyName,
        pan,
        cin,
        gstin: gst,
        epfoId: epfo,
        udyamNumber: udyam,
      },
      scenario,
      checkOverrides,
      onProgress: (execs) => setExecutions(execs),
    });
    setResult(r);
    setStatus("done");
  };

  const save = () => {
    if (!result || !level) return;
    addRun({ ...result, corporateId: corporate.id });
    updateCorporate(corporate.id, {
      level,
      sources,
      verificationStatus:
        result.verdict === "VERIFIED"
          ? "Verified"
          : result.verdict === "PENDING_REVIEW"
            ? "Pending Review"
            : "Not Verified",
      latestVerificationRunId: result.id,
      score: result.internalScore,
    });
    navigate({ to: "/corporates" });
  };

  return (
    <AppShell
      title={`Verify — ${corporate.companyName}`}
      subtitle={`Reference ID: ${corporate.corporateReferenceId}`}
    >
      <div className="max-w-5xl space-y-6">
        <div className="rounded-xl border bg-card p-5 flex items-center gap-3">
          <div className="h-10 w-10 rounded-full bg-primary-soft flex items-center justify-center shrink-0">
            <ShieldCheck className="h-5 w-5 text-primary" />
          </div>
          <div className="flex-1">
            <div className="font-semibold">Current status</div>
            <div className="text-sm text-muted-foreground mt-0.5">
              {corporate.verificationStatus}
              {corporate.vertical && (
                <>
                  {" "}
                  • Company Vertical:{" "}
                  <span className="font-medium text-foreground">{corporate.vertical}</span>
                </>
              )}
            </div>
          </div>
        </div>

        {!canVerify && (
          <div className="rounded-xl border bg-card p-6 flex items-start gap-3">
            <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center shrink-0">
              <ShieldOff className="h-5 w-5 text-muted-foreground" />
            </div>
            <div className="flex-1">
              <div className="font-semibold">Verification is disabled workspace-wide</div>
              <p className="text-sm text-muted-foreground mt-1">
                Verification is currently turned off for all new and existing corporates in{" "}
                <Link
                  to="/settings/verification-flows"
                  className="text-primary font-medium hover:underline"
                >
                  Settings
                </Link>
                . You can still verify this corporate manually if needed.
              </p>
              <button
                onClick={() => setOverrideDisabled(true)}
                className="mt-3 inline-flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-medium hover:bg-muted"
              >
                Verify Anyway
              </button>
            </div>
          </div>
        )}

        {canVerify && !configured && (
          <div className="rounded-xl border bg-card p-6 flex items-start gap-3">
            <div className="h-10 w-10 rounded-full bg-warning-soft flex items-center justify-center shrink-0">
              <AlertTriangle className="h-5 w-5 text-[oklch(0.53_0.15_74)]" />
            </div>
            <div className="flex-1">
              <div className="font-semibold">Verification not yet configured</div>
              <p className="text-sm text-muted-foreground mt-1">
                The active level and sources in{" "}
                <Link
                  to="/settings/verification-flows"
                  className="text-primary font-medium hover:underline"
                >
                  Settings
                </Link>{" "}
                don't satisfy that level's source-count rule yet. Finish configuring it there before
                re-verifying this corporate.
              </p>
            </div>
          </div>
        )}

        {canVerify && level && levelSourcesValid(level, sources) && (
          <Section title={`Requires: ${sources.join(", ")}`}>
            <div className="flex items-center gap-2 mb-4">
              <LevelBadge level={level} />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {sources.includes("PAN") && (
                <Field label="PAN" required error={errors.pan}>
                  <Input
                    value={pan}
                    onChange={(v) => setPan(v.toUpperCase())}
                    placeholder="AABCU9603R"
                  />
                </Field>
              )}
              {sources.includes("CIN") && (
                <Field label="CIN" required error={errors.cin}>
                  <Input
                    value={cin}
                    onChange={(v) => setCin(v.toUpperCase())}
                    placeholder="U72900KA2018PTC112233"
                  />
                </Field>
              )}
              {sources.includes("GST") && (
                <Field label="GSTIN" required error={errors.gst}>
                  <Input
                    value={gst}
                    onChange={(v) => setGst(v.toUpperCase())}
                    placeholder="29AABCU9603R1Z2"
                  />
                </Field>
              )}
              {sources.includes("EPFO") && (
                <Field label="EPFO Establishment ID" required error={errors.epfo}>
                  <Input
                    value={epfo}
                    onChange={(v) => setEpfo(v.toUpperCase())}
                    placeholder="KDMAL1234567000"
                  />
                </Field>
              )}
              {sources.includes("UDYAM") && (
                <Field label="UDYAM Number" required error={errors.udyam}>
                  <Input
                    value={udyam}
                    onChange={(v) => setUdyam(v.toUpperCase())}
                    placeholder="UDYAM-KA-03-0012345"
                  />
                </Field>
              )}
            </div>

            <div className="mt-6 rounded-lg border bg-muted/40 p-3 flex gap-2.5">
              <Info className="h-4 w-4 text-primary shrink-0 mt-0.5" />
              <div className="text-xs text-muted-foreground leading-relaxed">
                <span className="font-medium text-foreground">How verification works:</span>{" "}
                HyperVerify runs parity checks across the submitted identifiers, cross-referencing
                them against government/registry sources to confirm the corporate's identity,
                linkage and active status.
              </div>
            </div>

            <div className="mt-4">
              <PrototypeScenarioPicker value={scenario} onChange={setScenario} />
            </div>

            {status !== "done" && (
              <div className="mt-5 flex items-center gap-3">
                <button
                  onClick={run}
                  disabled={status === "running"}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-medium hover:bg-muted disabled:opacity-60"
                >
                  {status === "running" && <Loader2 className="h-4 w-4 animate-spin" />}
                  {status === "running" ? "Running…" : "Run Verification"}
                </button>
              </div>
            )}
            {status === "running" && executions.length > 0 && (
              <div className="mt-4">
                <SourceExecutionList executions={executions} />
              </div>
            )}
          </Section>
        )}

        {status === "done" && result && level && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-1 space-y-6">
              <VerdictBanner verdict={result.verdict} />
              <div className="rounded-xl border bg-card p-6">
                <h3 className="font-semibold mb-3">Match / Mismatch Checks</h3>
                <CheckResultsList results={result.checkResults} />
              </div>
            </div>

            <div className="lg:col-span-2 space-y-6">
              <div className="rounded-xl border bg-card p-6">
                <h3 className="font-semibold mb-4">User-Entered Details</h3>
                <DetailGrid
                  rows={[
                    ["Company Name", corporate.companyName],
                    ["Corporate Reference ID", corporate.corporateReferenceId],
                    ["Company Vertical", corporate.vertical || "—"],
                    ["Verification Level", level],
                    ...(pan ? [["PAN", pan] as [string, string]] : []),
                    ...(cin ? [["CIN", cin] as [string, string]] : []),
                    ...(gst ? [["GSTIN", gst] as [string, string]] : []),
                    ...(epfo ? [["EPFO", epfo] as [string, string]] : []),
                    ...(udyam ? [["UDYAM", udyam] as [string, string]] : []),
                  ]}
                />
              </div>

              <div className="rounded-xl border bg-card p-6">
                <div className="flex items-center gap-2 mb-4">
                  <h3 className="font-semibold">API-Fetched Details</h3>
                  <Badge variant="muted">
                    {sources.length} source{sources.length === 1 ? "" : "s"}
                  </Badge>
                </div>
                <SourceEvidenceCards executions={result.sourceExecutions} />
              </div>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between pt-2">
          <button
            onClick={() => navigate({ to: "/corporates" })}
            className="px-5 py-2.5 rounded-lg border text-sm font-medium hover:bg-muted"
          >
            Back
          </button>
          <button
            onClick={save}
            disabled={status !== "done"}
            className="px-6 py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-semibold hover:opacity-90 disabled:opacity-50"
          >
            Save Verification Result
          </button>
        </div>
      </div>
    </AppShell>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border bg-card p-6">
      <h3 className="font-semibold mb-5">{title}</h3>
      {children}
    </div>
  );
}

function Field({
  label,
  required,
  error,
  children,
}: {
  label: string;
  required?: boolean;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <div className="text-sm font-medium mb-1.5">
        {label} {required && <span className="text-destructive">*</span>}
      </div>
      {children}
      {error && <div className="text-xs text-destructive mt-1">{error}</div>}
    </label>
  );
}

function Input({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full h-11 px-3 rounded-lg border bg-card text-sm focus:outline-none focus:ring-2 focus:ring-ring/30"
    />
  );
}

function DetailGrid({ rows }: { rows: [string, string][] }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-3">
      {rows.map(([k, v]) => (
        <div key={k}>
          <div className="text-xs text-muted-foreground">{k}</div>
          <div className="text-sm font-medium mt-0.5">{v}</div>
        </div>
      ))}
    </div>
  );
}
