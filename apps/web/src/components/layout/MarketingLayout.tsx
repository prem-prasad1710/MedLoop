import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { ArrowRight, Menu } from "lucide-react";
import { homePathFor } from "@/components/layout/home-path";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { useAuth } from "@/lib/auth";
import { usePublicConfig } from "@/lib/hooks";
import { cn } from "@/lib/utils";

export const MARKETING_LINKS = [
  { to: "/how-it-works", label: "How it works" },
  { to: "/for-families", label: "For families" },
  { to: "/for-pharmacies", label: "For pharmacies" },
  { to: "/safe-collection", label: "Safe collection" },
  { to: "/mission", label: "Mission" },
  { to: "/learn", label: "Learn" },
];

const FOOTER_PRODUCT = [
  { to: "/how-it-works", label: "How MedLoop works" },
  { to: "/for-families", label: "For individuals & families" },
  { to: "/for-pharmacies", label: "For pharmacies" },
  { to: "/safe-collection", label: "Safe collection" },
  { to: "/learn", label: "Medicine safety knowledge" },
];

const FOOTER_COMPANY = [
  { to: "/mission", label: "Our environmental mission" },
  { to: "/about", label: "About us" },
  { to: "/contact", label: "Contact" },
];

const FOOTER_LEGAL = [
  { to: "/privacy", label: "Privacy policy" },
  { to: "/terms", label: "Terms & conditions" },
];

export function MarketingLayout() {
  const { user } = useAuth();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const { data: config } = usePublicConfig();

  useEffect(() => {
    setOpen(false);
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

  return (
    <div className="marketing-theme flex min-h-screen flex-col bg-background">
      {config?.demoMode && (
        <div className="border-b border-warning/25 bg-warning-soft px-4 py-1.5 text-center text-xs font-medium text-warning-foreground">
          Demo environment — pharmacies, collection partners and disposal outcomes shown here are simulated.
        </div>
      )}
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/80 backdrop-blur-md supports-[backdrop-filter]:bg-background/65">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4 sm:px-6 lg:px-8">
          <Logo />
          <nav className="hidden items-center gap-1 lg:flex" aria-label="Marketing navigation">
            {MARKETING_LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                className={({ isActive }) =>
                  cn(
                    "rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                    isActive ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground",
                  )
                }
              >
                {link.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle />
            {user ? (
              <Button asChild size="sm" className="h-9">
                <Link to={homePathFor(user)}>
                  Open app <ArrowRight />
                </Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="ghost" size="sm" className="hidden h-9 sm:inline-flex">
                  <Link to="/login">Sign in</Link>
                </Button>
                <Button asChild size="sm" className="hidden h-9 sm:inline-flex">
                  <Link to="/register">Get started</Link>
                </Button>
              </>
            )}
            <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
              <Menu />
            </Button>
          </div>
        </div>
      </header>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="p-0">
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <div className="flex h-16 items-center border-b border-border px-5">
            <Logo />
          </div>
          <nav className="flex flex-1 flex-col gap-1 overflow-y-auto p-4" aria-label="Mobile marketing navigation">
            {MARKETING_LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                className={({ isActive }) =>
                  cn(
                    "rounded-lg px-3 py-2.5 text-[15px] font-medium transition-colors",
                    isActive ? "bg-accent text-accent-foreground" : "text-foreground hover:bg-secondary",
                  )
                }
              >
                {link.label}
              </NavLink>
            ))}
            <Link to="/about" className="rounded-lg px-3 py-2.5 text-[15px] font-medium hover:bg-secondary">
              About us
            </Link>
            <Link to="/contact" className="rounded-lg px-3 py-2.5 text-[15px] font-medium hover:bg-secondary">
              Contact
            </Link>
          </nav>
          <div className="space-y-2 border-t border-border p-4">
            {user ? (
              <Button asChild className="w-full">
                <Link to={homePathFor(user)}>Open app</Link>
              </Button>
            ) : (
              <>
                <Button asChild className="w-full">
                  <Link to="/register">Create free account</Link>
                </Button>
                <Button asChild variant="outline" className="w-full">
                  <Link to="/login">Sign in</Link>
                </Button>
              </>
            )}
          </div>
        </SheetContent>
      </Sheet>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-border bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
            <div className="max-w-sm space-y-3">
              <Logo />
              <p className="text-sm leading-relaxed text-muted-foreground">
                Give medicines a responsible next chapter. MedLoop helps households track medicines, remember expiry dates, and use authorised collection and pharmacy services where they are available.
              </p>
              <p className="text-xs leading-relaxed text-muted-foreground/80">
                MedLoop is not a licensed pharmacy, drug distributor or biomedical waste operator. Pharmacy, collection and disposal services are provided only through appropriately authorised partners, and remain disabled where those partners or approvals are unavailable.
              </p>
            </div>
            <FooterColumn title="Product" links={FOOTER_PRODUCT} />
            <FooterColumn title="Company" links={FOOTER_COMPANY} />
            <FooterColumn title="Legal" links={FOOTER_LEGAL} />
          </div>
          <div className="mt-10 flex flex-col gap-2 border-t border-border pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <p>© {new Date().getFullYear()} MedLoop. Built for Indian households.</p>
            <p>Medicine safety comes before convenience.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

function FooterColumn({ title, links }: { title: string; links: { to: string; label: string }[] }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{title}</p>
      <ul className="mt-3 space-y-2">
        {links.map((link) => (
          <li key={link.to}>
            <Link to={link.to} className="text-sm text-foreground/85 transition-colors hover:text-primary">
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
