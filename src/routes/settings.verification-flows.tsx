import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/lib/store";
import {
  allNonEmptySourceCombinations,
  generateChecksForSources,
  planApiExecutions,
} from "@/lib/execution-planner";
import { API_NAMES, type VerificationSource } from "@/lib/types";
import { ShieldCheck, ShieldOff, RotateCcw } from "lucide-react";

export const Route = createFileRoute("/settings/verification-flows")({
  component: VerificationSettingsPage,
});

const ENABLED_COPY =
  "Every new corporate is routed through Basic, Extra or Build Custom verification — whichever level and sources you pick during creation — before the corporate record is created.";
const DISABLED_COPY =
  'New corporates are created immediately with status "Verification Not Required". No checks are run.';

interface ReferenceRow {
  sources: VerificationSource[];
  apisExecuted: string;
  checksPerformed: string;
}

/** Builds the plain-language reference table straight from the execution
 * planner, for every one of the 31 non-empty source combinations, so it can
 * never drift from the app's actual behaviour. Sorted by source count, then
 * alphabetically by source name within each count. */
function buildReferenceRows(): ReferenceRow[] {
  const combos = allNonEmptySourceCombinations()
    .map((combo) => [...combo].sort((a, b) => a.localeCompare(b)))
    .sort((a, b) => {
      if (a.length !== b.length) return a.length - b.length;
      return a.join(",").localeCompare(b.join(","));
    });

  return combos.map((sources) => {
    const plan = planApiExecutions(sources);
    const apisExecuted = plan
      .map((call) => `${call.source} → ${API_NAMES[call.apiType]}`)
      .join(", ");

    const checks = generateChecksForSources("CUSTOM", sources);
    // Only the checks that are actually meaningful to a reader: dedupe by label.
    const seen = new Set<string>();
    const checksPerformed = checks
      .map((c) => c.label)
      .filter((l) => (seen.has(l) ? false : (seen.add(l), true)))
      .join(", ");

    return { sources, apisExecuted, checksPerformed };
  });
}

function VerificationSettingsPage() {
  const verificationEnabled = useApp((s) => s.verificationEnabled);
  const setVerificationEnabled = useApp((s) => s.setVerificationEnabled);
  const resetPrototypeData = useApp((s) => s.resetPrototypeData);

  const referenceRows = useMemo(() => buildReferenceRows(), []);

  return (
    <AppShell
      title="Verification Settings"
      subtitle="Control whether new corporates are verified, and see exactly what each identifier combination checks"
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

      <div className="mt-8 max-w-5xl">
        <h3 className="font-semibold">Verification reference</h3>
        <p className="text-sm text-muted-foreground mt-1 mb-4">
          What gets checked for every identifier combination a corporate can be verified against.
          This is generated directly from the verification engine, so it always matches actual
          behaviour.
        </p>
        <div className="rounded-xl border bg-card overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="px-4 py-3 font-medium whitespace-nowrap">Sources</th>
                <th className="px-4 py-3 font-medium">APIs Executed</th>
                <th className="px-4 py-3 font-medium">Checks Performed</th>
              </tr>
            </thead>
            <tbody>
              {referenceRows.map((row) => (
                <tr key={row.sources.join("-")} className="border-b last:border-0 align-top">
                  <td className="px-4 py-3 font-medium whitespace-nowrap">
                    {row.sources.join(" + ")}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{row.apisExecuted}</td>
                  <td className="px-4 py-3 text-muted-foreground">{row.checksPerformed}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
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
