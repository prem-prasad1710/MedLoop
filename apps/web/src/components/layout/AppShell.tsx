import { useEffect, useMemo, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  ClipboardList,
  Gift,
  LayoutDashboard,
  LogOut,
  Menu,
  PackageCheck,
  Pill,
  Recycle,
  ScanLine,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Truck,
  Users,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { NotificationBell } from "@/components/layout/NotificationBell";
import { homePathFor } from "@/components/layout/home-path";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Logo, LogoMark } from "@/components/ui/logo";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { useAuth } from "@/lib/auth";
import { usePublicConfig } from "@/lib/hooks";
import { cn, initials } from "@/lib/utils";

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

function NavGroup({ title, items, onNavigate }: { title: string; items: NavItem[]; onNavigate?: () => void }) {
  if (items.length === 0) return null;
  return (
    <div className="space-y-1">
      <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80">{title}</p>
      {items.map((item) => (
        <NavLink
          key={item.to + item.label}
          to={item.to}
          end={item.end}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              isActive
                ? "bg-accent text-accent-foreground"
                : "text-muted-foreground hover:bg-secondary hover:text-foreground",
            )
          }
        >
          <item.icon className="size-[18px] shrink-0" />
          {item.label}
        </NavLink>
      ))}
    </div>
  );
}

export function AppShell() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { data: config } = usePublicConfig();

  useEffect(() => {
    setMobileOpen(false);
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

  const roles = user?.roles ?? [];
  const isConsumer = roles.includes("CONSUMER");
  const isCollector = roles.includes("COLLECTION_PARTNER");
  const isPharmacySide = roles.includes("PHARMACY_PARTNER") || roles.includes("PHARMACIST");
  const isDelivery = roles.includes("DELIVERY_PARTNER");
  const isAdmin = roles.includes("OPERATIONS_ADMIN") || roles.includes("SUPER_ADMIN");

  const consumerMain: NavItem[] = useMemo(
    () => [
      { to: "/app", label: "Overview", icon: LayoutDashboard, end: true },
      { to: "/app/medicines", label: "My Medicines", icon: Pill },
      { to: "/app/scan", label: "Scan Medicine", icon: ScanLine },
      { to: "/app/collection", label: "Safe Collection", icon: Recycle },
      { to: "/app/collections", label: "Collection Tracking", icon: PackageCheck },
    ],
    [],
  );
  const consumerExplore: NavItem[] = [
    { to: "/app/pharmacy", label: "Pharmacy", icon: Store },
    { to: "/app/orders", label: "Orders", icon: ShoppingBag },
    { to: "/app/rewards", label: "Rewards", icon: Gift },
    { to: "/app/insights", label: "Household Insights", icon: Sparkles },
    { to: "/app/family", label: "Family", icon: Users },
  ];
  const workspace: NavItem[] = [];
  if (isPharmacySide) workspace.push({ to: "/app/partner/pharmacy", label: "Pharmacy Portal", icon: Store });
  if (isDelivery) workspace.push({ to: "/app/partner/delivery", label: "Delivery Portal", icon: Truck });
  if (isCollector && !isConsumer) workspace.push({ to: "/app/collections", label: "Collection Portal", icon: ClipboardList });
  if (isAdmin) workspace.push({ to: "/admin", label: "Admin Console", icon: ShieldCheck });

  const allItems = [...(isConsumer ? [...consumerMain, ...consumerExplore] : []), ...workspace, { to: "/app/settings", label: "Settings", icon: Settings }];
  const activeLabel = [...allItems]
    .sort((a, b) => b.to.length - a.to.length)
    .find((item) => (item.end ? location.pathname === item.to : location.pathname === item.to || location.pathname.startsWith(item.to + "/")))?.label;

  const bottomNav: NavItem[] = useMemo(() => {
    if (isConsumer) {
      return [
        { to: "/app", label: "Home", icon: LayoutDashboard, end: true },
        { to: "/app/medicines", label: "Medicines", icon: Pill },
        { to: "/app/collection", label: "Collect", icon: Recycle },
        { to: "/app/pharmacy", label: "Pharmacy", icon: Store },
        { to: "/app/settings", label: "Profile", icon: Settings },
      ];
    }
    const items: NavItem[] = [{ to: homePathFor(user), label: "Home", icon: LayoutDashboard, end: true }];
    if (isPharmacySide) items.push({ to: "/app/partner/pharmacy", label: "Portal", icon: Store });
    else if (isDelivery) items.push({ to: "/app/partner/delivery", label: "Deliveries", icon: Truck });
    else if (isCollector) items.push({ to: "/app/collections", label: "Collections", icon: ClipboardList });
    else if (isAdmin) items.push({ to: "/admin", label: "Admin", icon: ShieldCheck });
    items.push({ to: "/app/settings", label: "Profile", icon: Settings });
    return items;
  }, [isConsumer, isPharmacySide, isDelivery, isCollector, isAdmin, user]);

  async function handleLogout() {
    await logout();
    toast.success("Signed out");
    navigate("/");
  }

  function sidebarContent(onNavigate?: () => void) {
    return (
      <>
        <div className="flex h-16 shrink-0 items-center border-b border-border px-5">
          <Logo to={isConsumer ? "/app" : homePathFor(user)} />
        </div>
        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5" aria-label="Main navigation">
          {isConsumer && <NavGroup title="Cabinet" items={consumerMain} onNavigate={onNavigate} />}
          {isConsumer && <NavGroup title="Explore" items={consumerExplore} onNavigate={onNavigate} />}
          {workspace.length > 0 && <NavGroup title="Workspace" items={workspace} onNavigate={onNavigate} />}
          <NavGroup title="Account" items={[{ to: "/app/settings", label: "Settings", icon: Settings }]} onNavigate={onNavigate} />
        </nav>
        <div className="border-t border-border p-3">
          <div className="flex items-center gap-3 rounded-lg px-2 py-2">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-foreground">
              {initials(user?.fullName)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{user?.fullName}</p>
              <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
            </div>
            <Button variant="ghost" size="icon-sm" onClick={handleLogout} aria-label="Sign out" title="Sign out">
              <LogOut />
            </Button>
          </div>
        </div>
      </>
    );
  }

  return (
    <div className="flex min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-border bg-surface md:flex">
        {sidebarContent()}
      </aside>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="p-0">
          <SheetTitle className="sr-only">Navigation menu</SheetTitle>
          {sidebarContent(() => setMobileOpen(false))}
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col md:pl-64">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-border bg-background/85 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/70 sm:px-6">
          <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setMobileOpen(true)} aria-label="Open navigation menu">
            <Menu />
          </Button>
          <div className="flex items-center gap-2 md:hidden">
            <LogoMark className="size-7" />
            <span className="text-[15px] font-semibold">MedLoop</span>
          </div>
          <p className="hidden text-sm font-medium text-muted-foreground md:block">{activeLabel ?? "MedLoop"}</p>
          <div className="ml-auto flex items-center gap-1">
            <ThemeToggle />
            <NotificationBell />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="ml-1 flex size-9 cursor-pointer items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label="Account menu"
                >
                  {initials(user?.fullName)}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-60">
                <DropdownMenuLabel>
                  <span className="block truncate text-sm font-medium text-foreground">{user?.fullName}</span>
                  <span className="block truncate">{user?.email}</span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link to="/app/settings">
                    <Settings /> Settings
                  </Link>
                </DropdownMenuItem>
                {isAdmin && (
                  <DropdownMenuItem asChild>
                    <Link to="/admin">
                      <ShieldCheck /> Admin console
                    </Link>
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={handleLogout} className="text-destructive [&_svg]:text-destructive">
                  <LogOut /> Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        {config?.demoMode && (
          <div className="border-b border-warning/25 bg-warning-soft px-4 py-1.5 text-center text-xs font-medium text-warning-foreground">
            {config.environmentLabel}
          </div>
        )}

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 pb-28 sm:px-6 md:pb-10 lg:px-8">
          <Outlet />
        </main>
      </div>

      <nav
        className="fixed inset-x-0 bottom-0 z-40 flex h-16 items-stretch border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
        aria-label="Bottom navigation"
      >
        {bottomNav.map((item) => (
          <NavLink
            key={item.to + item.label}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              cn(
                "flex flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors",
                isActive ? "text-primary" : "text-muted-foreground",
              )
            }
          >
            <item.icon className="size-5" />
            {item.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
