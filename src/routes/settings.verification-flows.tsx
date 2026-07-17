import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/lib/store";
import {
  generateChecksForSources,
  wouldDisableLastCheck,
  isCheckEnabled,
} from "@/lib/execution-planner";
import { LevelSourceStep, levelSourcesValid } from "@/components/VerificationWidgets";
import { ShieldCheck, ShieldOff, RotateCcw } from "lucide-react";

export const Route = createFileRoute("/settings/verification-flows")({
  component: VerificationSettingsPage,
});

const ENABLED_COPY =
  "Every new corporate and connection is routed through the level and sources configured below before the record is created.";
const DISABLED_COPY =
  'New corporates are created immediately with status "Verification Not Required". No checks are run.';

function VerificationSettingsPage() {
  const verificationEnabled = useApp((s) => s.verificationEnabled);
  const setVerificationEnabled = useApp((s) => s.setVerificationEnabled);
  const verificationLevel = useApp((s) => s.verificationLevel);
  const setVerificationLevel = useApp((s) => s.setVerificationLevel);
  const verificationSources = useApp((s) => s.verificationSources);
  const setVerificationSources = useApp((s) => s.setVerificationSources);
  const checkOverrides = useApp((s) => s.checkOverrides);
  const setCheckEnabled = useApp((s) => s.setCheckEnabled);
  const resetPrototypeData = useApp((s) => s.resetPrototypeData);

  const isConfigured = levelSourcesValid(verificationLevel, verificationSources);

  // Recomputed on every level/source change so the list below never shows a
  // stale check set for the previously-selected combo.
  const checks = useMemo(() => {
    if (!isConfigured) return [];
    const generated = generateChecksForSources(verificationLevel, verificationSources);
    const seen = new Set<string>();
    return generated.filter((c) => (seen.has(c.label) ? false : (seen.add(c.label), true)));
  }, [verificationLevel, verificationSources, isConfigured]);

  return (
    <AppShell
      title="Verification Settings"
      subtitle="Control whether new corporates are verified, and which data points are checked"
      right={
        <button
          onClick={resetPrototypeData}
          className="inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium hover:bg-muted"
          title="Reset prototype data"
        >
          <RotateCcw className="h-4 w-4" /> Reset Demo Data
        </button>
      }
    >
      <div className="rounded-xl border bg-card p-5 flex items-start gap-3 max-w-3xl">
        <div
          className={
            "h-10 w-10 rounded-full flex items-center justify-center shrink-0 " +
            (verificationEnabled ? "bg-success-soft" : "bg-muted")
          }
        >
          {verificationEnabled ? (
            <ShieldCheck className="h-5 w-5 text-success" />
          ) : (
            <ShieldOff className="h-5 w-5 text-muted-foreground" />
          )}
        </div>
        <div className="flex-1">
          <div className="font-semibold">Verify upcoming corporates</div>
          <p className="text-sm text-muted-foreground mt-1">
            {verificationEnabled ? ENABLED_COPY : DISABLED_COPY}
          </p>
        </div>
        <Toggle checked={verificationEnabled} onChange={setVerificationEnabled} />
      </div>

      <div className="mt-8 max-w-3xl rounded-xl border bg-card p-6">
        <h3 className="font-semibold">Verification level &amp; sources</h3>
        <p className="text-sm text-muted-foreground mt-1 mb-5">
          This is the single, workspace-wide configuration used for every corporate creation,
          connection creation and re-verification. Company Vertical stays a descriptive field only —
          it has no effect on which sources are checked.
        </p>
        {!verificationEnabled ? (
          <div className="rounded-lg border bg-muted/40 p-4 text-sm text-muted-foreground">
            Turn on verification above to configure a level and sources.
          </div>
        ) : (
          <>
            <LevelSourceStep
              level={verificationLevel}
              sources={verificationSources}
              onLevelChange={setVerificationLevel}
              onSourcesChange={setVerificationSources}
            />
            {!isConfigured && (
              <div className="mt-4 rounded-lg border bg-warning-soft/40 border-[oklch(0.85_0.12_75)]/50 p-3 text-xs text-muted-foreground">
                Select{" "}
                {verificationLevel === "BASIC"
                  ? "exactly 1 source"
                  : verificationLevel === "EXTRA"
                    ? "exactly 2 sources"
                    : "1 to 5 sources"}{" "}
                to finish configuring verification.
              </div>
            )}
          </>
        )}
      </div>

      <div className="mt-8 max-w-3xl rounded-xl border bg-card p-6">
        <h3 className="font-semibold">Verification checks</h3>
        <p className="text-sm text-muted-foreground mt-1 mb-5">
          The data points HyperVerify can check for the level and sources configured above. Every
          check left on is mandatory — a corporate is Verified only when all enabled checks pass.
          Turning a check off excludes it entirely: it won't run, won't appear on the result screen,
          and can never block a Verified outcome.
        </p>
        {!verificationEnabled ? (
          <div className="rounded-lg border bg-muted/40 p-4 text-sm text-muted-foreground">
            Turn on verification above to configure checks.
          </div>
        ) : !isConfigured ? (
          <div className="rounded-lg border bg-muted/40 p-4 text-sm text-muted-foreground">
            Finish selecting a valid level and sources above to see the checks available for that
            combination.
          </div>
        ) : (
          <div className="rounded-xl border overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-4 py-3 font-medium">Check</th>
                  <th className="px-4 py-3 font-medium w-20 text-right">Enabled</th>
                </tr>
              </thead>
              <tbody>
                {checks.map((c) => {
                  const enabled = isCheckEnabled(checkOverrides, c.label);
                  const isLastEnabled =
                    enabled && wouldDisableLastCheck(checks, checkOverrides, c.label);
                  return (
                    <tr key={c.label} className="border-b last:border-0">
                      <td className="px-4 py-3">{c.label}</td>
                      <td className="px-4 py-3 text-right">
                        <div
                          className={isLastEnabled ? "inline-block opacity-50" : "inline-block"}
                          title={
                            isLastEnabled
                              ? "At least one check must stay enabled for this combination."
                              : undefined
                          }
                        >
                          <Toggle
                            checked={enabled}
                            onChange={(v) => {
                              if (!v && isLastEnabled) return;
                              setCheckEnabled(c.label, v);
                            }}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppShell>
  );
}

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={
        "relative h-6 w-11 rounded-full transition shrink-0 " +
        (checked ? "bg-primary" : "bg-muted")
      }
    >
      <span
        className={
          "absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition " +
          (checked ? "left-[22px]" : "left-0.5")
        }
      />
    </button>
  );
}
