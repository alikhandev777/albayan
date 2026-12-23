import * as React from "react";
import { AlertCircle, CheckCircle2, Info, TriangleAlert } from "lucide-react";
import { cn } from "./cn";

const tones = {
  info: { box: "border-teal/30 bg-mint text-navy", Icon: Info },
  success: { box: "border-success/30 bg-success-soft text-success", Icon: CheckCircle2 },
  warning: { box: "border-warning/30 bg-warning-soft text-warning", Icon: TriangleAlert },
  danger: { box: "border-danger/30 bg-danger-soft text-danger", Icon: AlertCircle },
} as const;

export function Alert({ tone = "info", title, children, className, role }: { tone?: keyof typeof tones; title?: React.ReactNode; children?: React.ReactNode; className?: string; role?: "alert" | "status" }) {
  const { box, Icon } = tones[tone];
  return (
    <div role={role ?? (tone === "danger" ? "alert" : "status")} className={cn("flex gap-3 rounded-md border p-4", box, className)}>
      <Icon className="mt-0.5 size-5 shrink-0" aria-hidden />
      <div className="min-w-0 space-y-1 text-sm">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? <div className="leading-relaxed">{children}</div> : null}
      </div>
    </div>
  );
}

export function Badge({ children, tone = "neutral", className }: { children: React.ReactNode; tone?: "neutral" | "teal" | "navy" | "success" | "warning" | "danger"; className?: string }) {
  const map = {
    neutral: "bg-surface-alt text-muted ring-line",
    teal: "bg-mint text-teal-dark ring-teal/20",
    navy: "bg-navy text-white ring-navy",
    success: "bg-success-soft text-success ring-success/20",
    warning: "bg-warning-soft text-warning ring-warning/25",
    danger: "bg-danger-soft text-danger ring-danger/20",
  } as const;
  return <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset", map[tone], className)}>{children}</span>;
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-pulse rounded-md bg-mint-deep/60", className)} />;
}

export function EmptyState({ icon, title, children, action, className }: { icon?: React.ReactNode; title: React.ReactNode; children?: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center gap-3 rounded-lg border border-dashed border-navy/25 bg-surface-alt px-6 py-12 text-center", className)}>
      {icon ? <div className="text-teal" aria-hidden>{icon}</div> : null}
      <h2 className="text-xl font-semibold text-navy">{title}</h2>
      {children ? <div className="max-w-prose text-muted">{children}</div> : null}
      {action ? <div className="mt-2 flex flex-wrap items-center justify-center gap-3">{action}</div> : null}
    </div>
  );
}
