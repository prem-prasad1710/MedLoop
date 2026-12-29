import { Link, Outlet } from "react-router-dom";
import { BellRing, Recycle, ShieldCheck, Sparkles } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { usePublicConfig } from "@/lib/hooks";

const POINTS = [
  { icon: ShieldCheck, title: "Medicine safety first", text: "Track every pack, record its expiry date, and never guess what is still safe." },
  { icon: BellRing, title: "Expiry reminders that respect you", text: "Timely nudges before medicines expire — never a push to buy more." },
  { icon: Recycle, title: "A responsible next chapter", text: "Route unused or expired medicines to authorised collection partners where available." },
  { icon: Sparkles, title: "Rewards for responsibility", text: "Earn Impact Points for audits, learning and verified handovers — never for purchases." },
];

export function AuthLayout() {
  const { data: config } = usePublicConfig();
  return (
    <div className="flex min-h-screen bg-background">
      <div className="relative hidden w-[46%] flex-col justify-between overflow-hidden border-r border-border bg-secondary/70 p-10 lg:flex">
        <div className="hero-grid pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />
        <div className="relative">
          <Logo />
        </div>
        <div className="relative max-w-md space-y-8">
          <div className="space-y-3">
            <h2 className="text-3xl font-semibold leading-tight tracking-tight">
              Give medicines a responsible next chapter.
            </h2>
            <p className="text-[15px] leading-relaxed text-muted-foreground">
              A calmer way to manage your household's medicines — from the cabinet at home to an authorised collection route.
            </p>
          </div>
          <ul className="space-y-5">
            {POINTS.map((point) => (
              <li key={point.title} className="flex gap-3.5">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-surface text-primary shadow-card">
                  <point.icon className="size-[18px]" />
                </span>
                <div>
                  <p className="text-sm font-semibold">{point.title}</p>
                  <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">{point.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs leading-relaxed text-muted-foreground">
          {config?.demoMode
            ? "Demo environment: partner, pharmacy and disposal data are simulated and clearly labelled. Nothing here represents a real pharmacy or licensed operator."
            : "MedLoop works only with appropriately authorised partners. Services stay disabled where partners or approvals are unavailable."}
        </p>
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-16 items-center justify-between px-5 sm:px-8">
          <div className="lg:hidden">
            <Logo />
          </div>
          <div className="ml-auto">
            <ThemeToggle />
          </div>
        </div>
        <div className="flex flex-1 items-start justify-center px-5 pb-12 pt-4 sm:items-center sm:px-8 sm:pt-0">
          <div className="w-full max-w-md">
            <Outlet />
          </div>
        </div>
        <p className="px-5 pb-6 text-center text-xs text-muted-foreground sm:px-8">
          By continuing you agree to our{" "}
          <Link to="/terms" className="underline underline-offset-2 hover:text-foreground">Terms</Link> and{" "}
          <Link to="/privacy" className="underline underline-offset-2 hover:text-foreground">Privacy Policy</Link>.
        </p>
      </div>
    </div>
  );
}
