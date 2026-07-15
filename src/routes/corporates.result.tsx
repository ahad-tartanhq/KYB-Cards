import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import {
  CheckResultsList,
  LevelBadge,
  SourceEvidenceCards,
  VerdictBanner,
} from "@/components/VerificationWidgets";
import { useApp } from "@/lib/store";
import { ChevronDown, ChevronUp } from "lucide-react";

export const Route = createFileRoute("/corporates/result")({
  component: ResultPage,
});

function ResultPage() {
  const navigate = useNavigate();
  const draft = useApp((s) => s.draft);
  const run = useApp((s) => s.currentRun);
  const addCorporate = useApp((s) => s.addCorporate);
  const addRun = useApp((s) => s.addRun);
  const setDraft = useApp((s) => s.setDraft);
  const setCurrentRun = useApp((s) => s.setCurrentRun);
  const [showRaw, setShowRaw] = useState(false);

  useEffect(() => {
    if (!draft || !run) navigate({ to: "/corporates/new" });
  }, [draft, run, navigate]);

  if (!draft || !run) return null;

  const create = () => {
    const corporateId = crypto.randomUUID();
    addRun({ ...run, corporateId });
    addCorporate({
      id: corporateId,
      companyName: draft.companyName,
      referenceId: draft.referenceId,
      corporateReferenceId: draft.corporateReferenceId,
      contactName: draft.contactName,
      contactEmail: draft.contactEmail,
      contactPhone: draft.contactPhone,
      address: draft.address,
      vertical: draft.vertical,
      level: run.level,
      sources: run.sources,
      createdAt: new Date().toISOString(),
      verificationStatus:
        run.verdict === "VERIFIED"
          ? "Verified"
          : run.verdict === "PENDING_REVIEW"
            ? "Pending Review"
            : "Not Verified",
      latestVerificationRunId: run.id,
      score: run.internalScore,
      input: draft,
    });
    setDraft(null);
    setCurrentRun(null);
    navigate({ to: "/corporates" });
  };

  return (
    <AppShell
      title="Verification Result"
      subtitle={`${draft.companyName} • ${run.level} • ${run.sources.join(" + ")}`}
      right={
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate({ to: "/corporates/new" })}
            className="px-5 py-2.5 rounded-lg border text-sm font-medium hover:bg-muted"
          >
            Back
          </button>
          <button
            onClick={create}
            className="px-6 py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-semibold hover:opacity-90"
          >
            Create Corporate
          </button>
        </div>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 space-y-6">
          <VerdictBanner verdict={run.verdict} />

          <div className="rounded-xl border bg-card p-6">
            <h3 className="font-semibold mb-3">Match / Mismatch Checks</h3>
            <CheckResultsList results={run.checkResults} />
          </div>
        </div>

        <div className="lg:col-span-2 space-y-6">
          <div className="rounded-xl border bg-card p-6">
            <h3 className="font-semibold mb-4">User-Entered Details</h3>
            <DetailGrid
              rows={[
                ["Company Name", draft.companyName],
                ["Corporate Reference ID", draft.corporateReferenceId],
                ["Company Vertical", draft.vertical || "—"],
                ["Verification Level", run.level],
                ["Sources", run.sources.join(", ")],
                ...(draft.pan ? [["PAN", draft.pan] as [string, string]] : []),
                ...(draft.cin ? [["CIN", draft.cin] as [string, string]] : []),
                ...(draft.gst ? [["GSTIN", draft.gst] as [string, string]] : []),
                ...(draft.epfo ? [["EPFO Establishment ID", draft.epfo] as [string, string]] : []),
                ...(draft.udyam ? [["UDYAM Number", draft.udyam] as [string, string]] : []),
              ]}
            />
          </div>

          <div className="rounded-xl border bg-card p-6">
            <div className="flex items-center gap-2 mb-4">
              <h3 className="font-semibold">API-Fetched Details</h3>
              <LevelBadge level={run.level} />
            </div>
            <SourceEvidenceCards executions={run.sourceExecutions} />
          </div>

          <div className="rounded-xl border bg-card p-6">
            <button
              onClick={() => setShowRaw((v) => !v)}
              className="flex items-center gap-2 text-sm font-semibold w-full justify-between"
            >
              Developer — Raw Response Reference
              {showRaw ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
            {showRaw && (
              <pre className="mt-4 max-h-96 overflow-auto rounded-lg bg-surface p-4 text-xs">
                {JSON.stringify(
                  { executionStatus: run.executionStatus, sourceExecutions: run.sourceExecutions },
                  null,
                  2,
                )}
              </pre>
            )}
          </div>
        </div>
      </div>
    </AppShell>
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
