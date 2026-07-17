import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { AppShell, Badge } from "@/components/AppShell";
import {
  CheckResultsList,
  LevelBadge,
  levelSourcesValid,
  PrototypeScenarioPicker,
  SourceEvidenceCards,
  VerdictBanner,
} from "@/components/VerificationWidgets";
import { useApp } from "@/lib/store";
import {
  VERTICALS,
  type Connection,
  type ConnectionStatus,
  type Corporate,
  type PrototypeScenario,
  type VerificationStatus,
  type Vertical,
} from "@/lib/types";
import { runVerification } from "@/lib/verification-engine";
import type { VerificationRun } from "@/lib/types";
import { Loader2, AlertTriangle } from "lucide-react";

export const Route = createFileRoute("/connections/new")({
  component: NewConnection,
});

type SetupMode = "Invite Corporate" | "Self Setup";
type CorporateMode = "existing" | "new";

interface FormState {
  setupMode: SetupMode;
  corporateMode: CorporateMode;
  existingCorporateId?: string;
  corporateName: string;
  corporateReferenceId: string;
  fullName: string;
  email: string;
  phone: string;
  sendInvite: boolean;
  vertical?: Vertical;
  pan?: string;
  cin?: string;
  gst?: string;
  epfo?: string;
  udyam?: string;
  scenario: PrototypeScenario;
}

function NewConnection() {
  const navigate = useNavigate();
  const corporates = useApp((s) => s.corporates);
  const verificationEnabled = useApp((s) => s.verificationEnabled);
  const verificationLevel = useApp((s) => s.verificationLevel);
  const verificationSources = useApp((s) => s.verificationSources);
  const checkOverrides = useApp((s) => s.checkOverrides);
  const addCorporate = useApp((s) => s.addCorporate);
  const addConnection = useApp((s) => s.addConnection);
  const addRun = useApp((s) => s.addRun);

  const configured = levelSourcesValid(verificationLevel, verificationSources);

  const [form, setForm] = useState<FormState>({
    setupMode: "Self Setup",
    corporateMode: "existing",
    corporateName: "",
    corporateReferenceId: "",
    fullName: "",
    email: "",
    phone: "",
    sendInvite: false,
    scenario: "pass",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [verifyStatus, setVerifyStatus] = useState<"idle" | "running" | "done">("idle");
  const [verifyRun, setVerifyRun] = useState<VerificationRun | null>(null);

  const update = <K extends keyof FormState>(k: K, v: FormState[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setVerifyStatus("idle");
    setVerifyRun(null);
  };

  // Only "Self Setup" ever collects identifiers/runs verification inline here —
  // an invited corporate provides those themselves later, through their own
  // invite flow (out of scope for this screen).
  const willVerify =
    form.corporateMode === "new" &&
    form.setupMode === "Self Setup" &&
    verificationEnabled &&
    configured;

  const validate = (requireVerificationFields: boolean) => {
    const e: Record<string, string> = {};
    if (form.corporateMode === "existing") {
      if (!form.existingCorporateId) e.existingCorporateId = "Please select a corporate";
    } else {
      if (!form.corporateName) e.corporateName = "Corporate name is required";
      if (!form.corporateReferenceId) e.corporateReferenceId = "Corporate Reference ID is required";
      if (form.setupMode === "Self Setup") {
        if (!form.vertical) e.vertical = "Please select a Company Vertical";
      }
    }
    if (
      form.setupMode === "Invite Corporate" ||
      (form.corporateMode === "new" && form.sendInvite)
    ) {
      if (!form.fullName) e.fullName = "Full name is required";
      if (!form.email) e.email = "Email is required";
    }
    if (requireVerificationFields && willVerify) {
      if (verificationSources.includes("PAN") && !form.pan) e.pan = "PAN is required";
      if (verificationSources.includes("CIN") && !form.cin) e.cin = "CIN is required";
      if (verificationSources.includes("GST") && !form.gst) e.gst = "GSTIN is required";
      if (verificationSources.includes("EPFO") && !form.epfo) e.epfo = "EPFO ID is required";
      if (verificationSources.includes("UDYAM") && !form.udyam)
        e.udyam = "UDYAM Number is required";
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const runVerificationNow = async () => {
    if (!validate(true) || !willVerify) return;
    setVerifyStatus("running");
    setVerifyRun(null);
    const run = await runVerification({
      level: verificationLevel,
      sources: verificationSources,
      inputs: {
        companyName: form.corporateName,
        pan: form.pan,
        cin: form.cin,
        gstin: form.gst,
        epfoId: form.epfo,
        udyamNumber: form.udyam,
      },
      scenario: form.scenario,
      checkOverrides,
    });
    setVerifyRun(run);
    setVerifyStatus("done");
  };

  const submit = () => {
    if (!validate(willVerify)) return;

    let corporateId: string;
    let corporateName: string;

    if (form.corporateMode === "existing") {
      const c = corporates.find((x) => x.id === form.existingCorporateId)!;
      corporateId = c.id;
      corporateName = c.companyName;
    } else {
      corporateId = crypto.randomUUID();
      corporateName = form.corporateName;

      // Invite Corporate: the invited corporate provides identifiers and
      // completes verification themselves later via their own invite flow
      // (not built in this prototype) or, once that happens, via the
      // existing re-verification screen. So this admin-side screen never
      // runs verification for an invited corporate — it just records
      // whether verification is globally pending or not required for them.
      let verificationStatus: VerificationStatus;
      if (form.setupMode === "Invite Corporate") {
        verificationStatus = verificationEnabled ? "Not Verified" : "Verification Not Required";
      } else {
        verificationStatus = !verificationEnabled
          ? "Verification Not Required"
          : verifyRun
            ? verifyRun.verdict === "VERIFIED"
              ? "Verified"
              : verifyRun.verdict === "PENDING_REVIEW"
                ? "Pending Review"
                : "Not Verified"
            : "Not Verified";
      }

      const corp: Corporate = {
        id: corporateId,
        companyName: form.corporateName,
        corporateReferenceId: form.corporateReferenceId,
        contactName: form.fullName || undefined,
        contactEmail: form.email || undefined,
        createdAt: new Date().toISOString(),
        vertical: form.setupMode === "Self Setup" ? form.vertical : undefined,
        level: willVerify ? verificationLevel : undefined,
        sources: willVerify ? verificationSources : undefined,
        verificationStatus,
        latestVerificationRunId: verifyRun?.id,
        score: verifyRun?.internalScore,
      };
      addCorporate(corp);
      if (verifyRun) addRun({ ...verifyRun, corporateId });
    }

    const status: ConnectionStatus = form.setupMode === "Invite Corporate" ? "Pending" : "Active";
    const connection: Connection = {
      id: crypto.randomUUID(),
      corporateId,
      corporateName,
      status,
      setupMode: form.setupMode,
      contactName: form.fullName || undefined,
      contactEmail: form.email || undefined,
      contactPhone: form.phone || undefined,
      lastSynced: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };
    addConnection(connection);
    navigate({ to: "/connections" });
  };

  return (
    <AppShell
      title="Add New Connection"
      subtitle="Create a connection and, optionally, a new corporate in one flow"
    >
      <div className="max-w-5xl">
        <div className="rounded-xl border bg-card p-6 space-y-6">
          <div className="inline-flex rounded-lg bg-muted p-1">
            {(["Invite Corporate", "Self Setup"] as SetupMode[]).map((m) => (
              <button
                key={m}
                onClick={() => update("setupMode", m)}
                className={
                  "px-4 py-2 rounded-md text-sm font-medium transition " +
                  (form.setupMode === m
                    ? "bg-card shadow-sm text-foreground"
                    : "text-muted-foreground hover:text-foreground")
                }
              >
                {m}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-6">
            <Radio
              label="Existing Corporate"
              checked={form.corporateMode === "existing"}
              onChange={() => update("corporateMode", "existing")}
            />
            <Radio
              label="Add New Corporate"
              checked={form.corporateMode === "new"}
              onChange={() => update("corporateMode", "new")}
            />
          </div>

          {form.corporateMode === "existing" ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <Field label="Corporate Name" required error={errors.existingCorporateId}>
                <Select
                  value={form.existingCorporateId || ""}
                  onChange={(v) => update("existingCorporateId", v || undefined)}
                  options={[
                    {
                      value: "",
                      label: corporates.length
                        ? "Select corporate"
                        : "No corporates yet — add a new one",
                    },
                    ...corporates.map((c) => ({ value: c.id, label: c.companyName })),
                  ]}
                  disabled={corporates.length === 0}
                />
              </Field>
              <Field label="Corporate Reference ID">
                <Input
                  value={
                    corporates.find((c) => c.id === form.existingCorporateId)
                      ?.corporateReferenceId || ""
                  }
                  onChange={() => {}}
                  placeholder="Auto-filled from selected corporate"
                  disabled
                />
              </Field>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <Field label="Corporate Name" required error={errors.corporateName}>
                <Input
                  value={form.corporateName}
                  onChange={(v) => update("corporateName", v)}
                  placeholder="Enter corporate name"
                />
              </Field>
              <Field label="Corporate Reference ID" required error={errors.corporateReferenceId}>
                <Input
                  value={form.corporateReferenceId}
                  onChange={(v) => update("corporateReferenceId", v)}
                  placeholder="Enter reference ID"
                />
              </Field>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <Field
              label="Full Name"
              required={form.setupMode === "Invite Corporate"}
              error={errors.fullName}
            >
              <Input
                value={form.fullName}
                onChange={(v) => update("fullName", v)}
                placeholder="Enter full name"
              />
            </Field>
            <Field
              label="Email Address"
              required={form.setupMode === "Invite Corporate"}
              error={errors.email}
            >
              <Input
                value={form.email}
                onChange={(v) => update("email", v)}
                placeholder="name@company.com"
              />
            </Field>
            <Field label="Phone Number">
              <Input
                value={form.phone}
                onChange={(v) => update("phone", v)}
                placeholder="+91 98765 43210"
              />
            </Field>
          </div>

          {form.corporateMode === "new" && form.setupMode === "Self Setup" && (
            <div className="flex items-center justify-between rounded-lg border p-4">
              <div className="text-sm font-medium">Send invite email to corporate</div>
              <Toggle checked={form.sendInvite} onChange={(v) => update("sendInvite", v)} />
            </div>
          )}

          {form.corporateMode === "new" && (
            <div className="rounded-xl border bg-surface/40 p-5 space-y-5">
              <div className="flex items-center gap-2 text-sm">
                <span className="font-medium text-muted-foreground">Verification:</span>
                {verificationEnabled ? (
                  <>
                    <Badge variant="success">Enabled</Badge>
                    <LevelBadge level={verificationLevel} />
                    <span className="text-muted-foreground">{verificationSources.join(" + ")}</span>
                  </>
                ) : (
                  <Badge variant="muted">Disabled</Badge>
                )}
                <span className="text-xs text-muted-foreground ml-1">
                  Controlled workspace-wide in{" "}
                  <Link
                    to="/settings/verification-flows"
                    className="text-primary font-medium hover:underline"
                  >
                    Settings
                  </Link>
                </span>
              </div>

              {form.setupMode === "Invite Corporate" ? (
                <p className="text-sm text-muted-foreground">
                  The invited corporate will provide GST, PAN, and any other verification
                  identifiers themselves when they complete onboarding through their own invite.
                  This corporate is created now; verification (if enabled) happens later.
                </p>
              ) : (
                <>
                  <Field label="Company Vertical" required error={errors.vertical}>
                    <Select
                      value={form.vertical || ""}
                      onChange={(v) => update("vertical", (v as Vertical) || undefined)}
                      options={[
                        { value: "", label: "Select Company Vertical" },
                        ...VERTICALS.map((v) => ({ value: v, label: v })),
                      ]}
                    />
                  </Field>

                  {!verificationEnabled && (
                    <div className="rounded-lg border bg-muted/40 p-3 text-xs text-muted-foreground">
                      Verification is currently turned off workspace-wide in{" "}
                      <Link
                        to="/settings/verification-flows"
                        className="text-primary font-medium hover:underline"
                      >
                        Settings
                      </Link>
                      . This corporate will be created without verification.
                    </div>
                  )}

                  {verificationEnabled && !configured && (
                    <div className="rounded-lg border bg-warning-soft/40 border-[oklch(0.85_0.12_75)]/50 p-3 flex items-start gap-2.5">
                      <AlertTriangle className="h-4 w-4 text-[oklch(0.53_0.15_74)] shrink-0 mt-0.5" />
                      <div className="text-xs text-muted-foreground">
                        Verification is turned on, but the active level and sources in{" "}
                        <Link
                          to="/settings/verification-flows"
                          className="text-primary font-medium hover:underline"
                        >
                          Settings
                        </Link>{" "}
                        aren't fully configured yet. Finish configuring it there, or this corporate
                        will be created without verification.
                      </div>
                    </div>
                  )}

                  {verificationEnabled && configured && (
                    <>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        {verificationSources.includes("PAN") && (
                          <Field label="PAN" required error={errors.pan}>
                            <Input
                              value={form.pan || ""}
                              onChange={(v) => update("pan", v.toUpperCase())}
                              placeholder="AABCU9603R"
                            />
                          </Field>
                        )}
                        {verificationSources.includes("CIN") && (
                          <Field label="CIN" required error={errors.cin}>
                            <Input
                              value={form.cin || ""}
                              onChange={(v) => update("cin", v.toUpperCase())}
                              placeholder="U72900KA2018PTC112233"
                            />
                          </Field>
                        )}
                        {verificationSources.includes("GST") && (
                          <Field label="GSTIN" required error={errors.gst}>
                            <Input
                              value={form.gst || ""}
                              onChange={(v) => update("gst", v.toUpperCase())}
                              placeholder="29AABCU9603R1Z2"
                            />
                          </Field>
                        )}
                        {verificationSources.includes("EPFO") && (
                          <Field label="EPFO Establishment ID" required error={errors.epfo}>
                            <Input
                              value={form.epfo || ""}
                              onChange={(v) => update("epfo", v.toUpperCase())}
                              placeholder="KDMAL1234567000"
                            />
                          </Field>
                        )}
                        {verificationSources.includes("UDYAM") && (
                          <Field label="UDYAM Number" required error={errors.udyam}>
                            <Input
                              value={form.udyam || ""}
                              onChange={(v) => update("udyam", v.toUpperCase())}
                              placeholder="UDYAM-KA-03-0012345"
                            />
                          </Field>
                        )}
                      </div>

                      <PrototypeScenarioPicker
                        value={form.scenario}
                        onChange={(v) => update("scenario", v)}
                      />

                      {verifyStatus !== "done" && (
                        <div className="flex items-center gap-3">
                          <button
                            onClick={runVerificationNow}
                            disabled={verifyStatus === "running"}
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-medium hover:bg-muted disabled:opacity-60"
                          >
                            {verifyStatus === "running" && (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            )}
                            {verifyStatus === "running" ? "Running…" : "Run Verification"}
                          </button>
                        </div>
                      )}
                      {verifyStatus === "done" && verifyRun && (
                        <div className="space-y-4">
                          <VerdictBanner verdict={verifyRun.verdict} />
                          <div className="rounded-xl border bg-card p-4">
                            <h4 className="font-semibold mb-3 text-sm">Match / Mismatch Checks</h4>
                            <CheckResultsList results={verifyRun.checkResults} />
                          </div>
                          <div className="rounded-xl border bg-card p-4">
                            <h4 className="font-semibold mb-3 text-sm">Retrieved Details</h4>
                            <SourceEvidenceCards executions={verifyRun.sourceExecutions} />
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between pt-6">
          <button
            onClick={() => navigate({ to: "/connections" })}
            className="px-5 py-2.5 rounded-lg border text-sm font-medium hover:bg-muted"
          >
            Back
          </button>
          <button
            onClick={submit}
            className="px-6 py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-semibold hover:opacity-90"
          >
            Save Connection
          </button>
        </div>
      </div>
    </AppShell>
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
  disabled,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  disabled?: boolean;
}) {
  return (
    <input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      disabled={disabled}
      className="w-full h-11 px-3 rounded-lg border bg-card text-sm focus:outline-none focus:ring-2 focus:ring-ring/30 disabled:opacity-60"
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
  options: { value: string; label: string; disabled?: boolean }[];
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
        <option key={o.value} value={o.value} disabled={o.disabled}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

function Radio({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onChange}
      className="flex items-center gap-2 text-sm font-medium"
    >
      <span
        className={
          "h-4 w-4 rounded-full border flex items-center justify-center " +
          (checked ? "border-primary" : "border-muted-foreground/40")
        }
      >
        {checked && <span className="h-2 w-2 rounded-full bg-primary" />}
      </span>
      {label}
    </button>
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
