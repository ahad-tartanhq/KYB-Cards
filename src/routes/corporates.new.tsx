import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { AppShell } from "@/components/AppShell";
import { LevelBadge, levelSourcesValid } from "@/components/VerificationWidgets";
import { useApp } from "@/lib/store";
import { VERTICALS, type Vertical } from "@/lib/types";
import { ShieldOff, CheckCircle2, AlertTriangle } from "lucide-react";

export const Route = createFileRoute("/corporates/new")({
  component: AddCorporate,
});

interface Step1Form {
  companyName: string;
  corporateReferenceId: string;
  referenceId: string;
  vertical: Vertical | "";
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
}

const EMPTY_STEP1: Step1Form = {
  companyName: "",
  corporateReferenceId: "",
  referenceId: "",
  vertical: "",
  contactName: "",
  contactEmail: "",
  contactPhone: "",
  address: "",
};

function AddCorporate() {
  const navigate = useNavigate();
  const verificationEnabled = useApp((s) => s.verificationEnabled);
  const verificationLevel = useApp((s) => s.verificationLevel);
  const verificationSources = useApp((s) => s.verificationSources);
  const setDraft = useApp((s) => s.setDraft);
  const addCorporate = useApp((s) => s.addCorporate);

  const [step, setStep] = useState<1 | 2>(1);
  const [form, setForm] = useState<Step1Form>(EMPTY_STEP1);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const configured = levelSourcesValid(verificationLevel, verificationSources);

  const update = <K extends keyof Step1Form>(k: K, v: Step1Form[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  const goToStep2 = () => {
    const e: Record<string, string> = {};
    if (!form.companyName) e.companyName = "Company name is required";
    if (!form.corporateReferenceId) e.corporateReferenceId = "Corporate Reference ID is required";
    if (!form.vertical) e.vertical = "Please select Company Vertical";
    setErrors(e);
    if (Object.keys(e).length > 0) return;
    setStep(2);
  };

  const createWithoutVerification = () => {
    addCorporate({
      id: crypto.randomUUID(),
      companyName: form.companyName,
      referenceId: form.referenceId || undefined,
      corporateReferenceId: form.corporateReferenceId,
      contactName: form.contactName || undefined,
      contactEmail: form.contactEmail || undefined,
      contactPhone: form.contactPhone || undefined,
      address: form.address || undefined,
      createdAt: new Date().toISOString(),
      vertical: form.vertical || undefined,
      verificationStatus: "Verification Not Required",
    });
    navigate({ to: "/corporates" });
  };

  const continueToVerification = () => {
    if (!configured) return;
    setDraft({
      companyName: form.companyName,
      corporateReferenceId: form.corporateReferenceId,
      referenceId: form.referenceId || undefined,
      contactName: form.contactName || undefined,
      contactEmail: form.contactEmail || undefined,
      contactPhone: form.contactPhone || undefined,
      address: form.address || undefined,
      verify: true,
      vertical: form.vertical || undefined,
      level: verificationLevel,
      sources: verificationSources,
      scenario: "pass",
    });
    navigate({ to: "/corporates/verify-details" });
  };

  return (
    <AppShell title="Add New Corporate" subtitle="Create a corporate entity">
      <div className="max-w-4xl space-y-6">
        <StepHeader step={step} />

        {step === 1 && (
          <>
            <Section title="Corporate Information">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <Field label="Company Name" required error={errors.companyName}>
                  <Input
                    value={form.companyName}
                    onChange={(v) => update("companyName", v)}
                    placeholder="Enter company name"
                  />
                </Field>
                <Field label="Corporate Reference ID" required error={errors.corporateReferenceId}>
                  <Input
                    value={form.corporateReferenceId}
                    onChange={(v) => update("corporateReferenceId", v)}
                    placeholder="ABCDE123"
                  />
                </Field>
                <Field label="Reference ID">
                  <Input
                    value={form.referenceId}
                    onChange={(v) => update("referenceId", v)}
                    placeholder="Optional external reference"
                  />
                </Field>
                <Field label="Company Vertical" required error={errors.vertical}>
                  <Select
                    value={form.vertical}
                    onChange={(v) => update("vertical", v as Vertical | "")}
                    options={[
                      { value: "", label: "Select Company Vertical" },
                      ...VERTICALS.map((v) => ({ value: v, label: v })),
                    ]}
                  />
                </Field>
              </div>
            </Section>

            <Section title="Contact Details" subtitle="Optional">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <Field label="Contact Name">
                  <Input
                    value={form.contactName}
                    onChange={(v) => update("contactName", v)}
                    placeholder="Enter contact name"
                  />
                </Field>
                <Field label="Contact Email">
                  <Input
                    value={form.contactEmail}
                    onChange={(v) => update("contactEmail", v)}
                    placeholder="name@example.com"
                  />
                </Field>
                <Field label="Contact Phone">
                  <Input
                    value={form.contactPhone}
                    onChange={(v) => update("contactPhone", v)}
                    placeholder="+91 98765 43210"
                  />
                </Field>
              </div>
            </Section>

            <Section title="Address" subtitle="Optional">
              <Field label="Address">
                <Input
                  value={form.address}
                  onChange={(v) => update("address", v)}
                  placeholder="Street, City, State"
                />
              </Field>
            </Section>

            <div className="flex items-center justify-between pt-2">
              <button
                onClick={() => navigate({ to: "/corporates" })}
                className="px-5 py-2.5 rounded-lg border text-sm font-medium hover:bg-muted"
              >
                Back
              </button>
              <button
                onClick={goToStep2}
                className="px-6 py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-semibold hover:opacity-90"
              >
                Continue
              </button>
            </div>
          </>
        )}

        {step === 2 && !verificationEnabled && (
          <>
            <div className="rounded-xl border bg-card p-6 flex items-start gap-3">
              <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center shrink-0">
                <ShieldOff className="h-5 w-5 text-muted-foreground" />
              </div>
              <div className="flex-1">
                <div className="font-semibold">Verification Not Required</div>
                <p className="text-sm text-muted-foreground mt-1">
                  Verification is currently turned off workspace-wide in Settings, so this corporate
                  will be created without verification.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-between pt-2">
              <button
                onClick={() => setStep(1)}
                className="px-5 py-2.5 rounded-lg border text-sm font-medium hover:bg-muted"
              >
                Back
              </button>
              <button
                onClick={createWithoutVerification}
                className="px-6 py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-semibold hover:opacity-90"
              >
                Create Corporate
              </button>
            </div>
          </>
        )}

        {step === 2 && verificationEnabled && configured && (
          <>
            <Section title="Verification">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-sm font-medium">Active configuration:</span>
                <LevelBadge level={verificationLevel} />
                <span className="text-sm text-muted-foreground">
                  {verificationSources.join(" + ")}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                This level and these sources are configured workspace-wide in{" "}
                <Link
                  to="/settings/verification-flows"
                  className="text-primary font-medium hover:underline"
                >
                  Settings
                </Link>
                . You'll enter the identifier values for these sources next.
              </p>
            </Section>

            <div className="flex items-center justify-between pt-2">
              <button
                onClick={() => setStep(1)}
                className="px-5 py-2.5 rounded-lg border text-sm font-medium hover:bg-muted"
              >
                Back
              </button>
              <button
                onClick={continueToVerification}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-semibold hover:opacity-90"
              >
                <CheckCircle2 className="h-4 w-4" /> Continue to Verification
              </button>
            </div>
          </>
        )}

        {step === 2 && verificationEnabled && !configured && (
          <>
            <div className="rounded-xl border bg-card p-6 flex items-start gap-3">
              <div className="h-10 w-10 rounded-full bg-warning-soft flex items-center justify-center shrink-0">
                <AlertTriangle className="h-5 w-5 text-[oklch(0.53_0.15_74)]" />
              </div>
              <div className="flex-1">
                <div className="font-semibold">Verification not yet configured</div>
                <p className="text-sm text-muted-foreground mt-1">
                  Verification is turned on workspace-wide, but the active level and sources in{" "}
                  <Link
                    to="/settings/verification-flows"
                    className="text-primary font-medium hover:underline"
                  >
                    Settings
                  </Link>{" "}
                  don't satisfy that level's source-count rule yet. Finish configuring it there, or
                  create this corporate now without verification.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-between pt-2">
              <button
                onClick={() => setStep(1)}
                className="px-5 py-2.5 rounded-lg border text-sm font-medium hover:bg-muted"
              >
                Back
              </button>
              <button
                onClick={createWithoutVerification}
                className="px-6 py-2.5 rounded-lg border text-sm font-medium hover:bg-muted"
              >
                Create Without Verification
              </button>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}

function StepHeader({ step }: { step: 1 | 2 }) {
  const steps: { n: 1 | 2; label: string }[] = [
    { n: 1, label: "Corporate Details" },
    { n: 2, label: "Verification" },
  ];
  return (
    <div className="flex items-center gap-3 text-sm">
      {steps.map((s, i) => (
        <div key={s.n} className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span
              className={
                "h-7 w-7 rounded-full flex items-center justify-center text-xs font-semibold " +
                (step === s.n
                  ? "bg-primary text-primary-foreground"
                  : step > s.n
                    ? "bg-success-soft text-success"
                    : "bg-muted text-muted-foreground")
              }
            >
              {s.n}
            </span>
            <span className={step === s.n ? "font-medium" : "text-muted-foreground"}>
              {s.label}
            </span>
          </div>
          {i < steps.length - 1 && <span className="w-8 h-px bg-border" />}
        </div>
      ))}
      <span className="ml-auto text-xs text-muted-foreground">Step {step} of 2</span>
    </div>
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

function Select({
  value,
  onChange,
  options,
  disabled,
}: {
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  disabled?: boolean;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled}
      className="w-full h-11 px-3 rounded-lg border bg-card text-sm focus:outline-none focus:ring-2 focus:ring-ring/30 disabled:opacity-60"
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
