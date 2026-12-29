import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, BadgeCheck, ClipboardCheck, Package, Pill, Recycle, ShieldCheck, ShoppingBag, Sparkles, Store, Users } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Callout, DemoBadge } from "@/components/ui/callout";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState, LoadingCards, LoadingList } from "@/components/ui/query-state";
import { StatCard } from "@/components/ui/stat-card";
import { StatusBadge } from "@/components/ui/status-badge";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/date";
import { COLLECTION_STATUS_META } from "@/lib/format";
import type { AdminDashboard, CollectionRequest, PageResponse } from "@/types/api";

export function AdminDashboardPage() {
  const dashboard = useQuery({ queryKey: ["admin-dashboard"], queryFn: () => api.get<AdminDashboard>("/admin/dashboard") });
  const collections = useQuery({
    queryKey: ["admin-collections", "chart"],
    queryFn: () => api.get<PageResponse<CollectionRequest>>("/admin/collections", { size: 100 }),
  });

  const chartData = collections.data
    ? Object.entries(
        collections.data.content.reduce<Record<string, number>>((acc, request) => {
          acc[request.status] = (acc[request.status] ?? 0) + 1;
          return acc;
        }, {}),
      ).map(([status, count]) => ({
        status: COLLECTION_STATUS_META[status as keyof typeof COLLECTION_STATUS_META]?.label ?? status,
        count,
      }))
    : [];

  return (
    <div className="space-y-6">
      <PageHeader title="Operations dashboard" description="Monitor households, partners, collections, orders and rewards across MedLoop." />

      {dashboard.isLoading && <LoadingCards count={4} />}
      {dashboard.isError && <ErrorState error={dashboard.error} onRetry={() => dashboard.refetch()} />}

      {dashboard.data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            <StatCard label="Registered users" value={dashboard.data.totalUsers} icon={Users} to="/admin/users" />
            <StatCard label="Active households" value={dashboard.data.activeHouseholds} icon={Users} />
            <StatCard label="Medicine records" value={dashboard.data.medicineRecords} icon={Pill} />
            <StatCard label="Collection requests" value={dashboard.data.collectionRequests} icon={Recycle} to="/admin/collections" />
            <StatCard label="Verified handovers" value={dashboard.data.verifiedHandovers} icon={ShieldCheck} tone="accent" hint="Outcomes verified by operations" />
            <StatCard label="Active pharmacy partners" value={dashboard.data.activePharmacyPartners} icon={Store} />
            <StatCard label="Pending partner verifications" value={dashboard.data.pendingPartnerVerifications} icon={BadgeCheck} tone={dashboard.data.pendingPartnerVerifications > 0 ? "warning" : "default"} to="/admin/partners" />
            <StatCard label="Orders" value={dashboard.data.orders} icon={ShoppingBag} to="/admin/orders" />
            <StatCard label="Reward transactions" value={dashboard.data.rewardTransactions} icon={Sparkles} />
            <StatCard label="Pending partner reviews" value={dashboard.data.pendingPartners.length} icon={ClipboardCheck} tone="muted" />
          </div>

          <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
            <Card>
              <CardHeader>
                <CardTitle>Collections by status</CardTitle>
                <CardDescription>Most recent 100 collection requests.</CardDescription>
              </CardHeader>
              <CardContent>
                {collections.isLoading && <LoadingList rows={3} />}
                {collections.isError && <ErrorState error={collections.error} onRetry={() => collections.refetch()} />}
                {collections.data && chartData.length === 0 && <EmptyState icon={Package} title="No collection requests yet" description="Requests from households will be charted here." className="border-0" />}
                {chartData.length > 0 && (
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData} layout="vertical" margin={{ left: 12, right: 24, top: 4, bottom: 4 }}>
                        <CartesianGrid horizontal={false} stroke="var(--border)" />
                        <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} />
                        <YAxis type="category" dataKey="status" width={170} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} />
                        <Tooltip
                          cursor={{ fill: "var(--secondary)" }}
                          contentStyle={{ borderRadius: 12, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--foreground)", fontSize: 12 }}
                        />
                        <Bar dataKey="count" fill="var(--chart-1)" radius={[0, 6, 6, 0]} barSize={16} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex-row items-start justify-between gap-2 space-y-0">
                <div className="space-y-1.5">
                  <CardTitle>Pending partner verifications</CardTitle>
                  <CardDescription>A user-created account is never a verified partner until reviewed here.</CardDescription>
                </div>
                <Button asChild variant="ghost" size="sm">
                  <Link to="/admin/partners">
                    Review all <ArrowRight />
                  </Link>
                </Button>
              </CardHeader>
              <CardContent>
                {dashboard.data.pendingPartners.length === 0 ? (
                  <EmptyState icon={BadgeCheck} title="Nothing pending" description="All partner applications have been reviewed." className="border-0" />
                ) : (
                  <ul className="space-y-2">
                    {dashboard.data.pendingPartners.slice(0, 5).map((partner) => (
                      <li key={`${partner.type}-${partner.id}`} className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background/50 p-3.5">
                        <div className="min-w-0">
                          <p className="flex flex-wrap items-center gap-2 truncate text-sm font-medium">
                            {partner.name} {partner.demo && <DemoBadge />}
                          </p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {partner.type.toLowerCase()} partner · {partner.licenceNumber ?? partner.contactName ?? "—"}
                          </p>
                        </div>
                        <StatusBadge kind="verification" status={partner.verificationStatus} />
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="flex-row items-start justify-between gap-2 space-y-0">
              <div className="space-y-1.5">
                <CardTitle>Recent collection requests</CardTitle>
                <CardDescription>Open a request to review its timeline and verify the disposal outcome after facility receipt.</CardDescription>
              </div>
              <Button asChild variant="ghost" size="sm">
                <Link to="/admin/collections">
                  View all <ArrowRight />
                </Link>
              </Button>
            </CardHeader>
            <CardContent>
              {dashboard.data.recentCollections.length === 0 ? (
                <EmptyState icon={Recycle} title="No requests yet" description="Collection requests will appear here." className="border-0" />
              ) : (
                <ul className="space-y-2">
                  {dashboard.data.recentCollections.map((request) => (
                    <li key={request.id}>
                      <Link to={`/app/collections/${request.id}`} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background/50 p-3.5 transition-colors hover:border-primary/30 hover:bg-secondary/60">
                        <div className="min-w-0">
                          <p className="text-sm font-medium">#{request.id.slice(-6).toUpperCase()} · {request.items.map((item) => `${item.medicineName} × ${item.quantity}`).join(", ")}</p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            Requested {formatDate(request.createdAt)} · {request.partner?.name ?? "No partner assigned"}
                          </p>
                        </div>
                        <StatusBadge kind="collection" status={request.status} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Callout tone="info" title="Audited administration">
            Partner verification, user status changes, compliance gate updates and disposal outcome verification are all written to the audit log with the acting administrator's identity.
          </Callout>
        </>
      )}
    </div>
  );
}
