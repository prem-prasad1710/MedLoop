import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={cn("size-8 shrink-0", className)} aria-hidden="true">
      <rect width="64" height="64" rx="16" className="fill-primary" />
      <path d="M20 34c0-8.5 6.5-15 14.5-15 5.2 0 9.5 2.5 12 6.4" className="stroke-accent" strokeWidth="5" strokeLinecap="round" />
      <path d="M44 30c0 8.5-6.5 15-14.5 15-5.2 0-9.5-2.5-12-6.4" stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" />
      <circle cx="44" cy="21" r="4.5" fill="#76B99C" />
      <circle cx="20" cy="43" r="4.5" fill="#FFFFFF" />
    </svg>
  );
}

export function Logo({ className, to = "/", subtitle }: { className?: string; to?: string; subtitle?: string }) {
  return (
    <Link to={to} className={cn("group inline-flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg", className)}>
      <LogoMark />
      <span className="flex flex-col leading-none">
        <span className="text-[17px] font-semibold tracking-tight text-foreground">MedLoop</span>
        {subtitle && <span className="mt-1 text-[11px] font-medium text-muted-foreground">{subtitle}</span>}
      </span>
    </Link>
  );
}
