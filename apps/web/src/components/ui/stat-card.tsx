import type { LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

interface StatCardProps {
  label: string;
  value: string | number;
  hint?: string;
  icon?: LucideIcon;
  tone?: "default" | "warning" | "danger" | "muted" | "accent";
  to?: string;
  className?: string;
}

const TONE_CLASSES: Record<NonNullable<StatCardProps["tone"]>, string> = {
  default: "bg-accent text-accent-foreground",
  accent: "bg-accent text-accent-foreground",
  warning: "bg-warning-soft text-warning-foreground",
  danger: "bg-destructive-soft text-destructive",
  muted: "bg-secondary text-muted-foreground",
};

export function StatCard({ label, value, hint, icon: Icon, tone = "default", to, className }: StatCardProps) {
  const inner = (
    <div className={cn("group flex h-full flex-col gap-3 rounded-xl border border-border bg-card p-5 shadow-card transition-colors", to && "hover:border-primary/40", className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-medium text-muted-foreground">{label}</span>
        {Icon && (
          <span className={cn("flex size-8 items-center justify-center rounded-lg", TONE_CLASSES[tone])}>
            <Icon className="size-4" />
          </span>
        )}
      </div>
      <div>
        <div className="tabular text-[28px] font-semibold leading-none tracking-tight">{value}</div>
        {hint && <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{hint}</p>}
      </div>
    </div>
  );
  return to ? <Link to={to} className="block h-full rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{inner}</Link> : inner;
}
