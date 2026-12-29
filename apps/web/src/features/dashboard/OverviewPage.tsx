import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  CalendarClock,
  CheckCheck,
  Clock,
  HelpCircle,
  Leaf,
  PackageCheck,
  Pill,
  Plus,
  Recycle,
  ScanLine,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  type LucideIcon,
} from "lucide-react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState, LoadingCards } from "@/components/ui/query-state";
import { Skeleton } from "@/components/ui/skeleton";
import { StatCard } from "@/components/ui/stat-card";
import { StatusBadge } from "@/components/ui/status-badge";
import { DemoBadge } from "@/components/ui/callout";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, formatINR } from "@/lib/date";
import { usePrimaryHousehold } from "@/lib/hooks";
import { formatRelativeTime } from "@/lib/time";
import type { AppNotification, DashboardData } from "@/types/api";
import { toast } from "sonner";

const QUICK_ACTIONS: { to: string; label: string; icon: LucideIcon }[] = [
  { to: "/app/medicines/new", label: "Add Medicine", icon: Plus },
  { to: "/app/scan", label: "Scan Medicine", icon: ScanLine },
  { to: "/app/medicines?status=EXPIRING_SOON", label: "Review Expiring", icon: CalendarClock },
  { to: "/app/collection", label: "Request Safe Collection", icon: Recycle },
  { to: "/app/pharmacy", label: "Find a Pharmacy", icon: Store },
];

const NOTIFICATION_ICONS: Record<string, LucideIcon> = {
  EXPIRING_SOON: Clock,
  EXPIRED: AlertTriangle,
  EXPIRY_UNKNOWN: HelpCircle,
  COLLECTION_UPDATE: Recycle,
  ORDER_UPDATE: ShoppingBag,
  PRESCRIPTION_UPDATE: ShoppingBag,
  REWARD: Sparkles,
  SYSTEM: BellRing,
};

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function OverviewPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { household, isLoading: householdLoading, isError: householdError, error: householdErrorObj, refetch } = usePrimaryHousehold();
  const householdId = household?.id;

  const dashboard = useQuery({
    queryKey: ["dashboard", householdId],
    queryFn: () => api.get<DashboardData>("/analytics/dashboard", { householdId }),
    enabled: !!householdId,
  });

  const markAllRead = useMutation({
    mutationFn: () => api.post("/notifications/read-all"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  async function openReminder(notification: AppNotification) {
    try {
      await api.post(`/notifications/${notification.id}/read`);
    } catch {
      // navigation still works if marking read fails
    }
    queryClient.invalidateQueries({ queryKey: ["notifications"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    if (notification.collectionId) navigate(`/app/collections/${notification.collectionId}`);
    else if (notification.orderId) navigate(`/app/orders/${notification.orderId}`);
    else if (notification.medicineId) navigate(`/app/medicines/${notification.medicineId}`);
  }

  if (householdLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-9 w-64" />
        <LoadingCards count={4} />
      </div>
    );
  }
  if (householdError || !household) {
    return <ErrorState error={householdErrorObj ?? new Error("No household found")} onRetry={() => refetch()} />;
  }

  const data = dashboard.data;
  const firstName = data?.greetingName ?? user?.fullName.split(" ")[0] ?? "there";

  const chartData = data
    ? [
        { name: "Expired", value: data.expired, color: "var(--chart-3)" },
        { name: "Expiring soon", value: data.expiringSoon, color: "var(--chart-2)" },
        { name: "Within recorded expiry", value: Math.max(data.totalMedicines - data.expired - data.expiringSoon - data.expiryUnknown, 0), color: "var(--chart-1)" },
        { name: "Expiry missing", value: data.expiryUnknown, color: "var(--chart-4)" },
      ].filter((item) => item.value > 0)
    : [];

  return (
    <div className="space-y-7">
      <PageHeader
        title={`${greeting()}, ${firstName}`}
        description={`Here's what's happening with ${household.name} today.`}
        actions={
          <>
            <Button asChild variant="outline">
              <Link to="/app/scan">
                <ScanLine /> Scan medicine
              </Link>
            </Button>
            <Button asChild>
              <Link to="/app/medicines/new">
                <Plus /> Add medicine
              </Link>
            </Button>
          </>
        }
      />

      {/* Quick actions */}
      <div className="scrollbar-none -mx-4 flex gap-2.5 overflow-x-auto px-4 sm:mx-0 sm:grid sm:grid-cols-3 sm:px-0 lg:grid-cols-5">
        {QUICK_ACTIONS.map((action) => (
          <Link
            key={action.to}
            to={action.to}
            className="group flex shrink-0 items-center gap-2.5 rounded-xl border border-border bg-card px-3.5 py-3 text-sm font-medium shadow-card transition-all hover:border-primary/40 hover:shadow-float focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="flex size-8 items-center justify-center rounded-lg bg-accent text-accent-foreground transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
              <action.icon className="size-4" />
            </span>
            <span className="whitespace-nowrap">{action.label}</span>
          </Link>
        ))}
      </div>

      {dashboard.isLoading && <LoadingCards count={4} />}
      {dashboard.isError && <ErrorState error={dashboard.error} onRetry={() => dashboard.refetch()} />}

      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Medicines in cabinet" value={data.totalMedicines} icon={Pill} hint={`${data.household.members.filter((m) => m.status === "ACTIVE").length} household member(s)`} to="/app/medicines" />
            <StatCard label="Expiring within 30 days" value={data.expiringSoon} icon={Clock} tone="warning" hint="Review the pack and plan ahead" to="/app/medicines?status=EXPIRING_SOON" />
            <StatCard label="Expired" value={data.expired} icon={AlertTriangle} tone="danger" hint="Move out of reach, register for collection" to="/app/medicines?status=EXPIRED" />
            <StatCard label="Expiry missing" value={data.expiryUnknown} icon={HelpCircle} tone="muted" hint="Add dates from the original packaging" to="/app/medicines?status=UNKNOWN" />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Pending collections" value={data.pendingCollections} icon={Recycle} hint="Requests not yet verified as disposed" to="/app/collections" />
            <StatCard label="MedLoop Impact Points" value={data.impactPoints} icon={Sparkles} hint="Earned for audits, learning and verified handovers" to="/app/rewards" />
            <StatCard label="Verified handovers" value={data.environmentalImpact.verifiedHandovers} icon={ShieldCheck} hint={`${data.environmentalImpact.itemsDiverted} item(s) with a verified disposal outcome`} to="/app/insights" />
          </div>

          <div className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
            {/* Expiry chart */}
            <Card>
              <CardHeader>
                <CardTitle>Cabinet at a glance</CardTitle>
                <CardDescription>Based on the expiry dates you recorded.</CardDescription>
              </CardHeader>
              <CardContent>
                {data.totalMedicines === 0 ? (
                  <EmptyState
                    icon={Pill}
                    title="Your cabinet is empty"
                    description="Add your first medicine to start tracking expiry dates and reminders."
                    action={
                      <Button asChild size="sm">
                        <Link to="/app/medicines/new">
                          <Plus /> Add medicine
                        </Link>
                      </Button>
                    }
                    className="border-0 py-6"
                  />
                ) : (
                  <>
                    <div className="relative h-56 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={chartData} dataKey="value" nameKey="name" innerRadius={64} outerRadius={92} paddingAngle={2} strokeWidth={0}>
                            {chartData.map((entry) => (
                              <Cell key={entry.name} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip
                            contentStyle={{
                              borderRadius: 12,
                              border: "1px solid var(--border)",
                              background: "var(--surface)",
                              color: "var(--foreground)",
                              fontSize: 12,
                            }}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                        <span className="tabular text-3xl font-semibold">{data.totalMedicines}</span>
                        <span className="text-xs text-muted-foreground">medicines</span>
                      </div>
                    </div>
                    <ul className="mt-4 grid grid-cols-2 gap-2">
                      {chartData.map((item) => (
                        <li key={item.name} className="flex items-center gap-2 text-xs text-muted-foreground">
                          <span className="size-2.5 rounded-full" style={{ background: item.color }} />
                          <span className="flex-1">{item.name}</span>
                          <span className="tabular font-semibold text-foreground">{item.value}</span>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </CardContent>
            </Card>

            {/* Reminders */}
            <Card>
              <CardHeader className="flex-row items-start justify-between gap-2 space-y-0">
                <div className="space-y-1.5">
                  <CardTitle>Upcoming reminders</CardTitle>
                  <CardDescription>Expiry nudges and updates that need your attention.</CardDescription>
                </div>
                {data.upcomingReminders.length > 0 && (
                  <Button variant="ghost" size="sm" onClick={() => markAllRead.mutate()} disabled={markAllRead.isPending}>
                    <CheckCheck /> Mark all read
                  </Button>
                )}
              </CardHeader>
              <CardContent>
                {data.upcomingReminders.length === 0 ? (
                  <EmptyState icon={BellRing} title="You're all caught up" description="New reminders about expiring medicines, collections and orders will appear here." className="border-0 py-6" />
                ) : (
                  <ul className="space-y-2">
                    {data.upcomingReminders.map((notification) => {
                      const Icon = NOTIFICATION_ICONS[notification.type] ?? BellRing;
                      return (
                        <li key={notification.id}>
                          <button
                            type="button"
                            onClick={() => openReminder(notification)}
                            className="flex w-full cursor-pointer items-start gap-3 rounded-xl border border-border bg-background/60 p-3.5 text-left transition-colors hover:border-primary/30 hover:bg-secondary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                              <Icon className="size-4" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="flex items-baseline justify-between gap-2">
                                <span className="text-sm font-medium leading-snug">{notification.title}</span>
                                <span className="shrink-0 text-[11px] text-muted-foreground">{formatRelativeTime(notification.createdAt)}</span>
                              </span>
                              <span className="mt-0.5 line-clamp-2 block text-xs leading-relaxed text-muted-foreground">{notification.message}</span>
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            {/* Recent orders */}
            <Card>
              <CardHeader className="flex-row items-start justify-between gap-2 space-y-0">
                <div className="space-y-1.5">
                  <CardTitle>Recent pharmacy orders</CardTitle>
                  <CardDescription>Orders placed with verified pharmacy partners.</CardDescription>
                </div>
                <Button asChild variant="ghost" size="sm">
                  <Link to="/app/orders">
                    View all <ArrowRight />
                  </Link>
                </Button>
              </CardHeader>
              <CardContent>
                {data.recentOrders.length === 0 ? (
                  <EmptyState
                    icon={Store}
                    title="No orders yet"
                    description="Browse verified pharmacy partners when you need prescription or over-the-counter medicines."
                    action={
                      <Button asChild size="sm" variant="outline">
                        <Link to="/app/pharmacy">Find a pharmacy</Link>
                      </Button>
                    }
                    className="border-0 py-6"
                  />
                ) : (
                  <ul className="space-y-2">
                    {data.recentOrders.map((order) => (
                      <li key={order.id}>
                        <Link to={`/app/orders/${order.id}`} className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background/60 p-3.5 transition-colors hover:border-primary/30 hover:bg-secondary/60">
                          <div className="min-w-0">
                            <p className="flex items-center gap-2 text-sm font-medium">
                              {order.orderNumber}
                              {order.demo && <DemoBadge />}
                            </p>
                            <p className="mt-0.5 truncate text-xs text-muted-foreground">
                              {order.pharmacyName} · {formatDate(order.placedAt)} · {formatINR(order.total)}
                            </p>
                          </div>
                          <StatusBadge kind="order" status={order.status} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            {/* Impact */}
            <Card>
              <CardHeader>
                <CardTitle>Your impact</CardTitle>
                <CardDescription>Only verified outcomes are counted.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-start gap-3 rounded-xl bg-accent/60 p-4">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-surface text-primary">
                    <Leaf className="size-[18px]" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-accent-foreground">
                      {data.environmentalImpact.verifiedHandovers} verified handover{data.environmentalImpact.verifiedHandovers === 1 ? "" : "s"} · {data.environmentalImpact.itemsDiverted} item{data.environmentalImpact.itemsDiverted === 1 ? "" : "s"}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{data.environmentalImpact.methodologyNote}</p>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3 rounded-xl border border-border p-4">
                  <div className="flex items-center gap-3">
                    <span className="flex size-9 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                      <Sparkles className="size-[18px]" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold">Household audit & insights</p>
                      <p className="text-xs text-muted-foreground">Run a monthly audit to earn +20 Impact Points.</p>
                    </div>
                  </div>
                  <Button asChild variant="outline" size="sm">
                    <Link to="/app/insights">
                      Open <ArrowRight />
                    </Link>
                  </Button>
                </div>
                <Button asChild variant="ghost" size="sm" className="-ml-2">
                  <Link to="/app/rewards">
                    <Sparkles /> View rewards & points <ArrowRight />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
