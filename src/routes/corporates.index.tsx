import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { AppShell, Badge } from "@/components/AppShell";
import { LevelBadge } from "@/components/VerificationWidgets";
import { useApp } from "@/lib/store";
import { Plus, Search, MoreHorizontal, ShieldCheck, Eye, Ban, Plug } from "lucide-react";
import type { Corporate } from "@/lib/types";

export const Route = createFileRoute("/corporates/")({
  component: CorporatesList,
});

function CorporatesList() {
  const corporates = useApp((s) => s.corporates);
  const updateCorporate = useApp((s) => s.updateCorporate);
  const navigate = useNavigate();
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <AppShell
      title="Corporates"
      subtitle="Manage all corporate entities and their verification status"
      right={
        <Link
          to="/corporates/new"
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          <Plus className="h-4 w-4" /> Add New Corporate
        </Link>
      }
    >
      <div className="flex items-center gap-3 mb-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            placeholder="Search corporates..."
            className="w-full h-11 pl-10 pr-3 rounded-lg border bg-card text-sm focus:outline-none focus:ring-2 focus:ring-ring/30"
          />
        </div>
        <div className="text-sm text-muted-foreground">
          <span className="font-semibold text-foreground">{corporates.length}</span> corporates
        </div>
      </div>

      <div className="rounded-xl border bg-card overflow-visible">
        <div className="overflow-x-auto overflow-y-visible">
          <table className="w-full text-sm">
            <thead className="bg-surface text-muted-foreground">
              <tr className="text-left">
                <Th>Company Name</Th>
                <Th>Corporate Ref ID</Th>
                <Th>Company Vertical</Th>
                <Th>Verification</Th>
                <Th>Status</Th>
                <Th>Created</Th>
                <Th> </Th>
              </tr>
            </thead>
            <tbody>
              {corporates.map((c) => (
                <tr key={c.id} className="border-t hover:bg-surface/60">
                  <Td>
                    <span className="font-medium text-primary">{c.companyName}</span>
                  </Td>
                  <Td>{c.corporateReferenceId}</Td>
                  <Td>{c.vertical || <span className="text-muted-foreground">—</span>}</Td>
                  <Td>
                    {c.level ? (
                      <span className="inline-flex items-center gap-2">
                        <LevelBadge level={c.level} />
                        {c.sources && c.sources.length > 0 && (
                          <span className="text-muted-foreground">{c.sources.join(" + ")}</span>
                        )}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </Td>
                  <Td>
                    {c.verificationStatus === "Verified" && (
                      <Badge variant="success">Verified</Badge>
                    )}
                    {c.verificationStatus === "Not Verified" && (
                      <Badge variant="danger">Not Verified</Badge>
                    )}
                    {c.verificationStatus === "Pending Review" && (
                      <Badge variant="warning">Pending Review</Badge>
                    )}
                    {c.verificationStatus === "Verification Not Required" && (
                      <Badge variant="muted">Not Required</Badge>
                    )}
                  </Td>
                  <Td className="whitespace-nowrap text-muted-foreground">
                    {new Date(c.createdAt).toLocaleDateString()}
                  </Td>
                  <Td className="relative text-right">
                    <RowMenu
                      corporate={c}
                      open={openId === c.id}
                      onToggle={() => setOpenId(openId === c.id ? null : c.id)}
                      onClose={() => setOpenId(null)}
                      onVerify={() =>
                        navigate({ to: "/corporates/$id/verify", params: { id: c.id } })
                      }
                      onAddConnection={() => navigate({ to: "/connections/new" })}
                      onDeactivate={() => {
                        updateCorporate(c.id, { verificationStatus: "Verification Not Required" });
                        setOpenId(null);
                      }}
                    />
                  </Td>
                </tr>
              ))}
              {corporates.length === 0 && (
                <tr>
                  <td colSpan={7} className="text-center py-16 text-muted-foreground text-sm">
                    No corporates yet. Click "Add New Corporate" to create one.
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

function RowMenu({
  corporate,
  open,
  onToggle,
  onClose,
  onVerify,
  onAddConnection,
  onDeactivate,
}: {
  corporate: Corporate;
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  onVerify: () => void;
  onAddConnection: () => void;
  onDeactivate: () => void;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [open, onClose]);

  const canVerify = corporate.verificationStatus !== "Verified";

  return (
    <div ref={ref} className="relative inline-block">
      <button
        onClick={onToggle}
        className="h-8 w-8 rounded-md border bg-card inline-flex items-center justify-center hover:bg-muted"
        aria-label="Actions"
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>
      {open && (
        <div className="absolute right-0 mt-1 z-20 w-56 rounded-lg border bg-card shadow-lg py-1 text-left">
          {canVerify && (
            <MenuItem icon={<ShieldCheck className="h-4 w-4 text-primary" />} onClick={onVerify}>
              Verify Corporate
            </MenuItem>
          )}
          <MenuItem icon={<Plug className="h-4 w-4" />} onClick={onAddConnection}>
            Add New Connection
          </MenuItem>
          <MenuItem icon={<Eye className="h-4 w-4" />} onClick={onClose}>
            View / Edit details
          </MenuItem>
          <MenuItem
            icon={<Ban className="h-4 w-4 text-destructive" />}
            onClick={onDeactivate}
            danger
          >
            Deactivate
          </MenuItem>
        </div>
      )}
    </div>
  );
}

function MenuItem({
  icon,
  children,
  onClick,
  danger,
}: {
  icon: React.ReactNode;
  children: React.ReactNode;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={
        "w-full flex items-center gap-2.5 px-3 py-2 text-sm hover:bg-muted " +
        (danger ? "text-destructive" : "")
      }
    >
      {icon}
      {children}
    </button>
  );
}

function Th({ children }: { children: React.ReactNode }) {
  return <th className="px-4 py-3 font-medium text-xs uppercase tracking-wide">{children}</th>;
}
function Td({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <td className={"px-4 py-4 " + className}>{children}</td>;
}
