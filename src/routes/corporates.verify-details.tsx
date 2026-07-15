import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { LevelBadge, PrototypeScenarioPicker } from "@/components/VerificationWidgets";
import { useApp } from "@/lib/store";
import type { CorporateInput } from "@/lib/types";
import { ShieldCheck, Info } from "lucide-react";

export const Route = createFileRoute("/corporates/verify-details")({
  component: VerifyDetails,
});

function VerifyDetails() {
  const navigate = useNavigate();
  const draft = useApp((s) => s.draft);
  const setDraft = useApp((s) => s.setDraft);

  const [form, setForm] = useState<CorporateInput | null>(draft);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const level = draft?.level;
  const sources = draft?.sources || [];

  useEffect(() => {
    if (!draft || !level || sources.length === 0) navigate({ to: "/corporates/new" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, level]);

  if (!form || !level || sources.length === 0) return null;

  const update = <K extends keyof CorporateInput>(k: K, v: CorporateInput[K]) =>
    setForm((f) => (f ? { ...f, [k]: v } : f));

  const submit = () => {
    const e: Record<string, string> = {};
    if (sources.includes("PAN") && !form.pan) e.pan = "PAN is required";
    if (sources.includes("CIN") && !form.cin) e.cin = "CIN is required";
    if (sources.includes("GST") && !form.gst) e.gst = "GSTIN is required";
    if (sources.includes("EPFO") && !form.epfo) e.epfo = "EPFO Establishment ID is required";
    if (sources.includes("UDYAM") && !form.udyam) e.udyam = "UDYAM Number is required";
    setErrors(e);
    if (Object.keys(e).length > 0) return;
    setDraft(form);
    navigate({ to: "/corporates/verify" });
  };

  return (
    <AppShell
      title="Verification Details"
      subtitle={`Enter the required identifiers for "${form.companyName}"`}
    >
      <div className="max-w-4xl space-y-6">
        <div className="rounded-xl border bg-card p-5 flex items-start gap-3">
          <div className="h-10 w-10 rounded-full bg-primary-soft flex items-center justify-center shrink-0">
            <ShieldCheck className="h-5 w-5 text-primary" />
          </div>
          <div className="flex-1">
            <div className="font-semibold flex items-center gap-2">
              Verification <LevelBadge level={level} />
            </div>
            <div className="text-sm text-muted-foreground mt-0.5">
              {form.vertical} • Requires: {sources.join(", ")}
            </div>
          </div>
        </div>

        <Section
          title="Verification Fields"
          subtitle="These identifiers will be checked against HyperVerify's registries."
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {sources.includes("PAN") && (
              <Field
                label="PAN"
                required
                error={errors.pan}
                hint="PAN is a discovery identifier — HyperVerify will run PAN-linked business-name verification through PAN → CIN and/or PAN → GST."
              >
                <Input
                  value={form.pan || ""}
                  onChange={(v) => update("pan", v.toUpperCase())}
                  placeholder="AABCU9603R"
                />
              </Field>
            )}
            {sources.includes("CIN") && (
              <Field label="CIN" required error={errors.cin}>
                <Input
                  value={form.cin || ""}
                  onChange={(v) => update("cin", v.toUpperCase())}
                  placeholder="U72900KA2018PTC112233"
                />
              </Field>
            )}
            {sources.includes("GST") && (
              <Field label="GSTIN" required error={errors.gst}>
                <Input
                  value={form.gst || ""}
                  onChange={(v) => update("gst", v.toUpperCase())}
                  placeholder="29AABCU9603R1Z2"
                />
              </Field>
            )}
            {sources.includes("EPFO") && (
              <Field label="EPFO Establishment ID" required error={errors.epfo}>
                <Input
                  value={form.epfo || ""}
                  onChange={(v) => update("epfo", v.toUpperCase())}
                  placeholder="KDMAL1234567000"
                />
              </Field>
            )}
            {sources.includes("UDYAM") && (
              <Field label="UDYAM Number" required error={errors.udyam}>
                <Input
                  value={form.udyam || ""}
                  onChange={(v) => update("udyam", v.toUpperCase())}
                  placeholder="UDYAM-KA-03-0012345"
                />
              </Field>
            )}
          </div>

          <div className="mt-6 rounded-lg border bg-muted/40 p-3 flex gap-2.5">
            <Info className="h-4 w-4 text-primary shrink-0 mt-0.5" />
            <div className="text-xs text-muted-foreground leading-relaxed">
              <span className="font-medium text-foreground">How verification works:</span>{" "}
              HyperVerify runs the APIs required for{" "}
              {level === "BASIC" ? "this source" : "these sources"}, normalizes the response, and
              evaluates the resulting checks.
            </div>
          </div>
        </Section>

        <PrototypeScenarioPicker
          value={form.scenario || "pass"}
          onChange={(v) => update("scenario", v)}
        />

        <div className="flex items-center justify-between pt-2">
          <button
            onClick={() => navigate({ to: "/corporates/new" })}
            className="px-5 py-2.5 rounded-lg border text-sm font-medium hover:bg-muted"
          >
            Back
          </button>
          <button
            onClick={submit}
            className="px-6 py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-semibold hover:opacity-90"
          >
            Run Verification
          </button>
        </div>
      </div>
    </AppShell>
  );
}

function Section({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border bg-card p-6">
      <div className="mb-5">
        <h3 className="font-semibold">{title}</h3>
        {subtitle && <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}

function Field({
  label,
  required,
  error,
  hint,
  children,
}: {
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <div className="text-sm font-medium mb-1.5">
        {label} {required && <span className="text-destructive">*</span>}
      </div>
      {children}
      {hint && <div className="text-xs text-muted-foreground mt-1">{hint}</div>}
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
