import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell, Badge } from "@/components/AppShell";
import { useApp } from "@/lib/store";
import { LEVEL_INFO, levelSourcesValid } from "@/components/VerificationWidgets";
import {
  ArrowRight,
  Building2,
  ChartPie,
  CircleOff,
  Clock3,
  Plus,
  PlugZap,
  RadioTower,
  ShieldCheck,
  ShieldOff,
  Users,
} from "lucide-react";

export const Route = createFileRoute("/")({
  component: Dashboard,
});

function Dashboard() {
  const corporates = useApp((s) => s.corporates);
  const verificationEnabled = useApp((s) => s.verificationEnabled);
  const verificationLevel = useApp((s) => s.verificationLevel);
  const verificationSources = useApp((s) => s.verificationSources);
  const connections = useApp((s) => s.connections);
  const configured = levelSourcesValid(verificationLevel, verificationSources);
  const verificationSummary = verificationEnabled
    ? configured
      ? `Enabled · ${LEVEL_INFO[verificationLevel].title}`
      : "Enabled · Not configured"
    : "Disabled";
  const verified = corporates.filter((c) => c.verificationStatus === "Verified").length;
  const notVerified = corporates.filter((c) => c.verificationStatus === "Not Verified").length;
  const activeConnections = connections.filter((c) => c.status === "Active").length;
  const pendingConnections = connections.filter((c) => c.status === "Pending").length;
  const terminatedConnections = connections.filter((c) => c.status === "Terminated").length;

  return (
    <AppShell
      title="Dashboard"
      subtitle="Quick actions, analytics and more"
      right={
        <Link
          to="/corporates/new"
          className="inline-flex items-center gap-2 rounded-md bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
        >
          <Plus className="h-4 w-4" /> Add New Corporate
        </Link>
      }
    >
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(320px,0.83fr)]">
        <section className="rounded-lg border border-border bg-card p-6 md:p-8">
          <h2 className="text-2xl font-semibold tracking-[-0.02em] text-foreground">
            Quick actions to get started!
          </h2>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <QuickAction
              to="/connections/new"
              icon={<PlugZap className="h-6 w-6" />}
              label="Add New Connection"
            />
            <QuickAction
              to="/corporates/new"
              icon={<Building2 className="h-6 w-6" />}
              label="Add New Corporate"
            />
            <QuickAction
              to="/settings/verification-flows"
              icon={<ChartPie className="h-6 w-6" />}
              label="Create New Report"
            />
            <QuickAction
              to="/connections"
              icon={<RadioTower className="h-6 w-6" />}
              label="Configure Webhook"
            />
          </div>
        </section>

        <section className="rounded-lg border border-border bg-card p-6 md:p-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold tracking-[-0.01em] text-foreground">
                Reporting
              </h2>
              <p className="mt-3 max-w-sm text-sm leading-6 text-muted-foreground">
                Check out our new reporting section for easy tracking and real-time insights!
              </p>
            </div>
            <Badge variant="warning">New Feature</Badge>
          </div>

          <Link
            to="/connections"
            className="mt-10 inline-flex w-full items-center justify-center gap-3 rounded-md bg-primary px-5 py-4 text-base font-semibold text-primary-foreground transition hover:opacity-90"
          >
            Check Reporting
            <ArrowRight className="h-5 w-5" />
          </Link>
        </section>
      </div>

      <section className="mt-10">
        <h2 className="text-xl font-semibold tracking-[-0.01em] text-foreground">
          Connection Analytics
        </h2>
        <div className="mt-6 grid gap-4 lg:grid-cols-3">
          <AnalyticsCard
            icon={<PlugZap className="h-5 w-5" />}
            label="Active"
            value={activeConnections}
          />
          <AnalyticsCard
            icon={<Clock3 className="h-5 w-5" />}
            label="Pending"
            value={pendingConnections}
          />
          <AnalyticsCard
            icon={<CircleOff className="h-5 w-5" />}
            label="Terminated"
            value={terminatedConnections}
          />
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-semibold tracking-[-0.01em] text-foreground">User Analytics</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <AnalyticsCard
            icon={<Users className="h-5 w-5" />}
            label="Total Users"
            value={corporates.length}
          />
          <AnalyticsCard
            icon={<ShieldCheck className="h-5 w-5" />}
            label="Active Users"
            value={verified}
          />
          <AnalyticsCard
            icon={<Clock3 className="h-5 w-5" />}
            label="Pending Users"
            value={notVerified}
          />
          <AnalyticsCard
            icon={
              verificationEnabled ? (
                <ShieldCheck className="h-5 w-5" />
              ) : (
                <ShieldOff className="h-5 w-5" />
              )
            }
            label="Verification"
            value={verificationSummary}
          />
        </div>
      </section>

      <div className="mt-10 grid gap-6 lg:grid-cols-2">
        <div className="rounded-lg border border-border bg-card p-6 md:p-8">
          <div className="mb-5 flex items-center justify-between">
            <h3 className="text-lg font-semibold tracking-[-0.01em] text-foreground">
              Recent corporates
            </h3>
            <Link to="/corporates" className="text-sm font-semibold text-primary hover:underline">
              View all
            </Link>
          </div>
          <div className="space-y-3">
            {corporates.slice(0, 5).map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between rounded-md bg-surface px-4 py-4"
              >
                <div>
                  <div className="text-sm font-semibold text-foreground">{c.companyName}</div>
                  <div className="mt-1 text-xs text-muted-foreground">{c.corporateReferenceId}</div>
                </div>
                <StatusBadge status={c.verificationStatus} />
              </div>
            ))}
            {corporates.length === 0 && (
              <div className="text-sm text-muted-foreground text-center py-8">
                No corporates yet. Add one to get started.
              </div>
            )}
          </div>
        </div>

        <div className="rounded-lg border border-border bg-card p-6 md:p-8">
          <div className="mb-5 flex items-center justify-between">
            <h3 className="text-lg font-semibold tracking-[-0.01em] text-foreground">
              Verification status
            </h3>
            <Link
              to="/settings/verification-flows"
              className="text-sm font-semibold text-primary hover:underline"
            >
              Manage
            </Link>
          </div>
          <div className="rounded-md bg-surface p-5 flex items-start gap-4">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-md bg-muted text-muted-foreground">
              {verificationEnabled ? (
                <ShieldCheck className="h-5 w-5" />
              ) : (
                <ShieldOff className="h-5 w-5" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <div className="text-sm font-semibold text-foreground">
                  Verify upcoming corporates
                </div>
                <Badge variant={verificationEnabled ? "success" : "muted"}>
                  {verificationSummary}
                </Badge>
              </div>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                {!verificationEnabled
                  ? "New corporates are created immediately, without running verification."
                  : configured
                    ? `Every new corporate and connection is verified against ${LEVEL_INFO[verificationLevel].title} · ${verificationSources.join(" + ")} before its record is created.`
                    : "Verification is enabled but not fully configured yet — finish choosing a level and sources above."}
              </p>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

function QuickAction({ to, icon, label }: { to: string; icon: React.ReactNode; label: string }) {
  return (
    <Link
      to={to}
      className="group flex flex-col items-center rounded-lg border border-border px-4 py-5 text-center transition hover:bg-muted"
    >
      <div className="grid h-14 w-14 place-items-center rounded-md bg-primary-soft text-primary transition">
        {icon}
      </div>
      <div className="mt-4 max-w-[11rem] text-sm font-semibold tracking-[-0.01em] text-foreground">
        {label}
      </div>
    </Link>
  );
}

function AnalyticsCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: number | string;
}) {
  return (
    <div className="rounded-lg border border-border bg-card p-5">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="grid h-11 w-11 place-items-center rounded-md bg-muted text-muted-foreground">
            {icon}
          </div>
          <div className="text-[15px] font-medium text-muted-foreground">{label}</div>
        </div>
        <div
          className={
            "font-semibold tracking-[-0.02em] text-foreground shrink-0 " +
            (typeof value === "string" ? "text-xl" : "text-3xl")
          }
        >
          {value}
        </div>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  if (status === "Verified") return <Badge variant="success">Verified</Badge>;
  if (status === "Not Verified") return <Badge variant="danger">Not Verified</Badge>;
  if (status === "Pending Review") return <Badge variant="warning">Pending Review</Badge>;
  return <Badge variant="muted">Not Required</Badge>;
}
