import { Link, useLocation } from "@tanstack/react-router";
import type { ReactNode } from "react";
import {
  Bell,
  Building2,
  ChevronRight,
  CircleHelp,
  LayoutDashboard,
  Menu,
  Plug,
  Settings,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

interface AppShellProps {
  title: string;
  subtitle?: string;
  right?: ReactNode;
  children: ReactNode;
}

const navItems = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, match: (p: string) => p === "/" },
  {
    to: "/connections",
    label: "Connections",
    icon: Plug,
    match: (p: string) => p.startsWith("/connections"),
  },
  {
    to: "/corporates",
    label: "Corporates",
    icon: Building2,
    match: (p: string) => p.startsWith("/corporates"),
  },
  {
    to: "/settings/verification-flows",
    label: "Settings",
    icon: Settings,
    match: (p: string) => p.startsWith("/settings"),
  },
] as const;

const supportItems = [
  { label: "Trust Center", icon: ShieldCheck },
  { label: "Help & Support", icon: CircleHelp },
] as const;

export function AppShell({ title, subtitle, right, children }: AppShellProps) {
  const { pathname } = useLocation();
  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <aside className="hidden w-[270px] shrink-0 border-r border-border bg-sidebar px-6 py-8 md:flex md:flex-col">
        <div className="flex items-start gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-lg bg-primary text-primary-foreground">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xl font-bold leading-[1.1] tracking-[-0.02em]">HyperSync</div>
            <div className="mt-1 text-sm text-muted-foreground">
              Corporate verification workspace
            </div>
          </div>
        </div>

        <div className="mt-8 rounded-lg border border-border bg-card p-4">
          <div className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            Organization
          </div>
          <div className="mt-3 flex items-center justify-between gap-3">
            <div>
              <div className="text-base font-semibold tracking-[-0.01em]">MakeMyTrip</div>
              <div className="text-sm text-muted-foreground">Private Limited</div>
            </div>
            <div className="grid h-9 w-9 place-items-center rounded-md border border-border bg-muted text-muted-foreground">
              <ChevronRight className="h-4 w-4" />
            </div>
          </div>
        </div>

        <nav className="mt-8 flex flex-col gap-1">
          {navItems.map((item) => {
            const active = item.match(pathname);
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={
                  "group flex items-center gap-3 rounded-md px-3 py-2.5 text-[15px] font-medium transition " +
                  (active
                    ? "bg-sidebar-active text-sidebar-active-foreground"
                    : "text-sidebar-foreground hover:bg-muted hover:text-foreground")
                }
              >
                <span
                  className={
                    "grid h-8 w-8 place-items-center rounded-md transition " +
                    (active
                      ? "bg-card text-primary"
                      : "bg-muted text-muted-foreground group-hover:bg-card")
                  }
                >
                  <Icon className="h-4 w-4" />
                </span>
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto space-y-3">
          {supportItems.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="flex items-center gap-3 rounded-md px-3 py-2 text-[15px] font-medium text-sidebar-foreground"
              >
                <span className="grid h-8 w-8 place-items-center rounded-md bg-muted text-muted-foreground">
                  <Icon className="h-4 w-4" />
                </span>
                {item.label}
              </div>
            );
          })}

          <div className="rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground">
            <div className="font-semibold text-foreground">Prototype workspace</div>
            <div className="mt-1">Local demo data with a refreshed dashboard theme.</div>
          </div>
        </div>
      </aside>

      <main className="flex-1 min-w-0">
        <header className="px-5 pt-5 md:px-8 md:pt-8">
          <div className="rounded-lg border border-border bg-card px-5 py-5 md:px-8">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
              <div className="flex items-start gap-3 md:hidden">
                <div className="grid h-10 w-10 place-items-center rounded-md bg-primary-soft text-primary">
                  <Menu className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-lg font-semibold tracking-[-0.01em]">HyperSync</div>
                  <div className="text-sm text-muted-foreground">
                    Corporate verification workspace
                  </div>
                </div>
              </div>

              <div>
                <h1 className="text-2xl font-semibold tracking-[-0.02em] text-foreground">
                  {title}
                </h1>
                {subtitle && (
                  <p className="mt-1 text-[15px] text-muted-foreground md:text-base">{subtitle}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 lg:justify-end">
                <div className="hidden items-center gap-3 rounded-md border border-border bg-muted px-4 py-2.5 md:flex">
                  <div className="text-right">
                    <div className="text-sm font-semibold text-foreground">
                      gurnawaz+hyperprod028cd8
                    </div>
                    <div className="text-xs text-muted-foreground">Workspace owner</div>
                  </div>
                  <div className="grid h-9 w-9 place-items-center rounded-md bg-primary text-primary-foreground font-semibold">
                    G
                  </div>
                </div>

                <button className="relative grid h-10 w-10 place-items-center rounded-md border border-border bg-card text-muted-foreground transition hover:text-foreground">
                  <Bell className="h-5 w-5" />
                  <span className="absolute right-1.5 top-1.5 min-w-4 rounded-full bg-destructive px-1 text-center text-[10px] font-semibold leading-4 text-destructive-foreground">
                    42
                  </span>
                </button>

                {right}
              </div>
            </div>
          </div>
        </header>
        <div className="px-5 py-5 md:px-8 md:py-8">
          <div className="mx-auto max-w-[1500px]">{children}</div>
        </div>
      </main>
    </div>
  );
}

export function Badge({
  variant = "default",
  children,
}: {
  variant?: "default" | "success" | "danger" | "warning" | "muted";
  children: ReactNode;
}) {
  const cls: Record<string, string> = {
    default: "bg-primary-soft text-primary",
    success: "bg-success-soft text-success",
    danger: "bg-destructive-soft text-destructive",
    warning: "bg-warning-soft text-[oklch(0.53_0.15_74)]",
    muted: "bg-muted text-muted-foreground",
  };
  return (
    <span
      className={
        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold " +
        cls[variant]
      }
    >
      {children}
    </span>
  );
}
