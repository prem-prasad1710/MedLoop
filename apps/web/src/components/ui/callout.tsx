import type { ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from "lucide-react";
import { cn } from "@/lib/utils";

type Tone = "info" | "success" | "warning" | "danger";

const TONES: Record<Tone, { box: string; icon: typeof Info }> = {
  info: { box: "border-border bg-secondary/70 text-foreground", icon: Info },
  success: { box: "border-primary/20 bg-success-soft text-accent-foreground", icon: CheckCircle2 },
  warning: { box: "border-warning/30 bg-warning-soft text-warning-foreground", icon: AlertTriangle },
  danger: { box: "border-destructive/25 bg-destructive-soft text-destructive", icon: ShieldAlert },
};

interface CalloutProps {
  tone?: Tone;
  title?: string;
  children: ReactNode;
  className?: string;
}

export function Callout({ tone = "info", title, children, className }: CalloutProps) {
  const { box, icon: Icon } = TONES[tone];
  return (
    <div className={cn("flex gap-3 rounded-xl border p-3.5 text-sm leading-relaxed", box, className)} role={tone === "danger" ? "alert" : undefined}>
      <Icon className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0 space-y-0.5">
        {title && <p className="font-semibold">{title}</p>}
        <div className={cn(tone === "info" && "text-muted-foreground")}>{children}</div>
      </div>
    </div>
  );
}

export function DemoBadge({ className, label = "Demo data" }: { className?: string; label?: string }) {
  return (
    <span className={cn("inline-flex items-center rounded-full border border-warning/40 bg-warning-soft px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-warning-foreground", className)}>
      {label}
    </span>
  );
}
