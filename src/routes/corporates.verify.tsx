import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { SourceExecutionList } from "@/components/VerificationWidgets";
import { useApp } from "@/lib/store";
import { runVerification } from "@/lib/verification-engine";
import type { SourceExecution } from "@/lib/types";
import { Loader2 } from "lucide-react";

export const Route = createFileRoute("/corporates/verify")({
  component: VerifyPage,
});

function VerifyPage() {
  const navigate = useNavigate();
  const draft = useApp((s) => s.draft);
  const setCurrentRun = useApp((s) => s.setCurrentRun);
  const checkOverrides = useApp((s) => s.checkOverrides);

  const level = draft?.level;
  const sources = draft?.sources;
  const [executions, setExecutions] = useState<SourceExecution[]>([]);
  const started = useRef(false);

  useEffect(() => {
    if (!draft || !level || !sources || sources.length === 0) {
      navigate({ to: "/corporates/new" });
      return;
    }
    if (started.current) return;
    started.current = true;

    runVerification({
      level,
      sources,
      inputs: {
        companyName: draft.companyName,
        pan: draft.pan,
        cin: draft.cin,
        gstin: draft.gst,
        epfoId: draft.epfo,
        udyamNumber: draft.udyam,
      },
      scenario: draft.scenario || "pass",
      checkOverrides,
      onProgress: (execs) => setExecutions(execs),
    }).then((run) => {
      setCurrentRun(run);
      setTimeout(() => navigate({ to: "/corporates/result" }), 400);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, level]);

  if (!draft || !level || !sources || sources.length === 0) return null;

  const completed = executions.filter(
    (e) => e.status !== "queued" && e.status !== "running",
  ).length;
  const total = Math.max(executions.length, 1);

  return (
    <AppShell
      title="Verification In Progress"
      subtitle="Running verification checks against configured sources"
    >
      <div className="max-w-2xl">
        <div className="rounded-xl border bg-card p-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="h-10 w-10 rounded-full bg-primary-soft flex items-center justify-center">
              <Loader2 className="h-5 w-5 text-primary animate-spin" />
            </div>
            <div>
              <div className="font-semibold">Running verification checks</div>
              <div className="text-sm text-muted-foreground">
                {completed} of {total} sources checked
              </div>
            </div>
          </div>

          <div className="h-2 rounded-full bg-muted overflow-hidden mb-6">
            <div
              className="h-full bg-primary transition-all duration-500"
              style={{ width: `${(completed / total) * 100}%` }}
            />
          </div>

          <SourceExecutionList executions={executions} />
          {executions.length === 0 && (
            <div className="text-sm text-muted-foreground text-center py-6">
              Preparing execution plan…
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
