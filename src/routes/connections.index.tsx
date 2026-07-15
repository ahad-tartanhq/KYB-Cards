import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell, Badge } from "@/components/AppShell";
import { useApp } from "@/lib/store";
import { Plus, Search, Copy, Download, Plug, Clock, XCircle } from "lucide-react";
import type { ConnectionStatus } from "@/lib/types";

export const Route = createFileRoute("/connections/")({
  component: ConnectionsList,
});

function ConnectionsList() {
  const connections = useApp((s) => s.connections);
  const counts: Record<ConnectionStatus, number> = {
    Active: connections.filter((c) => c.status === "Active").length,
    Pending: connections.filter((c) => c.status === "Pending").length,
    Terminated: connections.filter((c) => c.status === "Terminated").length,
  };

  return (
    <AppShell
      title="Connections"
      subtitle="HyperSync console enables effortless, real-time standardized client data retrieval"
    >
      {/* Stat cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <StatCard
          tone="primary"
          icon={<Plug className="h-5 w-5" />}
          label="Active"
          value={counts.Active}
        />
        <StatCard
          tone="warning"
          icon={<Clock className="h-5 w-5" />}
          label="Pending"
          value={counts.Pending}
        />
        <StatCard
          tone="danger"
          icon={<XCircle className="h-5 w-5" />}
          label="Terminated"
          value={counts.Terminated}
        />
      </div>

      {/* Toolbar */}
      <div className="flex items-center gap-3 mb-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            placeholder="Search corporate..."
            className="w-full h-11 pl-10 pr-3 rounded-lg border bg-card text-sm focus:outline-none focus:ring-2 focus:ring-ring/30"
          />
        </div>
        <div className="ml-auto flex items-center gap-3">
          <button className="inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium hover:bg-muted">
            <Download className="h-4 w-4" /> Download CSV
          </button>
          <Link
            to="/connections/new"
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90"
          >
            <Plus className="h-4 w-4" /> Add New Connection
          </Link>
        </div>
      </div>

      <div className="text-sm text-muted-foreground mb-3">
        <span className="font-semibold text-foreground">{connections.length}</span> connections
        found
      </div>

      <div className="rounded-xl border bg-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-surface text-muted-foreground">
              <tr className="text-left">
                <Th>Connection ID</Th>
                <Th>Corporate</Th>
                <Th>Status</Th>
                <Th>Last Synced</Th>
              </tr>
            </thead>
            <tbody>
              {connections.map((c) => (
                <tr key={c.id} className="border-t hover:bg-surface/60">
                  <Td>
                    <div className="inline-flex items-center gap-1.5 font-mono text-xs">
                      {c.id.slice(0, 8)}…
                      <button
                        title="Copy"
                        onClick={() => navigator.clipboard.writeText(c.id)}
                        className="text-muted-foreground hover:text-foreground"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </Td>
                  <Td>{c.corporateName}</Td>
                  <Td>
                    {c.status === "Active" && <Badge variant="success">Active</Badge>}
                    {c.status === "Pending" && <Badge variant="warning">Pending</Badge>}
                    {c.status === "Terminated" && <Badge variant="danger">Terminated</Badge>}
                  </Td>
                  <Td className="whitespace-nowrap text-muted-foreground">
                    {new Date(c.lastSynced).toLocaleString(undefined, {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </Td>
                </tr>
              ))}
              {connections.length === 0 && (
                <tr>
                  <td colSpan={4} className="text-center py-16 text-muted-foreground text-sm">
                    No connections yet. Click "Add New Connection" to create one.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}

function StatCard({
  tone,
  icon,
  label,
  value,
}: {
  tone: "primary" | "warning" | "danger";
  icon: React.ReactNode;
  label: string;
  value: number;
}) {
  const toneCls = {
    primary: "border-primary/30 bg-primary-soft/40",
    warning: "border-[oklch(0.85_0.12_75)]/50 bg-warning-soft/40",
    danger: "border-destructive/30 bg-destructive-soft/40",
  }[tone];
  const iconCls = {
    primary: "bg-card text-primary",
    warning: "bg-card text-[oklch(0.45_0.14_75)]",
    danger: "bg-card text-destructive",
  }[tone];
  return (
    <div className={"rounded-xl border p-5 flex items-center gap-4 " + toneCls}>
      <div className={"h-11 w-11 rounded-lg flex items-center justify-center " + iconCls}>
        {icon}
      </div>
      <div className="flex-1 flex items-center justify-between">
        <div className="text-sm font-medium">{label}</div>
        <div className="text-2xl font-semibold">{value}</div>
      </div>
    </div>
  );
}

function Th({ children }: { children: React.ReactNode }) {
  return <th className="px-4 py-3 font-medium text-xs uppercase tracking-wide">{children}</th>;
}
function Td({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <td className={"px-4 py-4 " + className}>{children}</td>;
}
