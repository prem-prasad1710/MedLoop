import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Gift, Leaf, Recycle, Sparkles, TreePine, GraduationCap, ClipboardCheck, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Callout, DemoBadge } from "@/components/ui/callout";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState, LoadingList } from "@/components/ui/query-state";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api, errorMessage } from "@/lib/api";
import { formatDateTime, formatDate } from "@/lib/date";
import { REWARD_REASON_LABELS } from "@/lib/format";
import type { PageResponse, RedeemResponse, RewardBalance, RewardCatalogueItem, RewardLedgerEntry, RewardRedemption } from "@/types/api";

const CATEGORY_LABELS: Record<string, string> = {
  WELLNESS: "Wellness benefit",
  ENVIRONMENT: "Environmental campaign",
  DELIVERY_FEE: "Delivery benefit",
  PARTNER_DISCOUNT: "Partner benefit",
};

const EARNING_RULES = [
  { icon: ClipboardCheck, title: "Household medicine audit", points: "+20", note: "Once per household each month" },
  { icon: GraduationCap, title: "Safety learning activity", points: "+10", note: "Once per knowledge centre article" },
  { icon: Recycle, title: "Verified collection outcome", points: "+50", note: "Once per collection, after disposal is verified" },
  { icon: Leaf, title: "Community programmes", points: "+15", note: "Once per authorised campaign" },
];

function newIdempotencyKey() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `redeem-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function RewardsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(0);
  const [redeemTarget, setRedeemTarget] = useState<RewardCatalogueItem | null>(null);
  const [lastRedemption, setLastRedemption] = useState<RewardRedemption | null>(null);

  const balance = useQuery({ queryKey: ["rewards", "balance"], queryFn: () => api.get<RewardBalance>("/rewards/balance") });
  const catalogue = useQuery({ queryKey: ["rewards", "catalogue"], queryFn: () => api.get<RewardCatalogueItem[]>("/rewards/catalogue") });
  const transactions = useQuery({
    queryKey: ["rewards", "transactions", page],
    queryFn: () => api.get<PageResponse<RewardLedgerEntry>>("/rewards/transactions", { page, size: 10 }),
  });
  const redemptions = useQuery({ queryKey: ["rewards", "redemptions"], queryFn: () => api.get<RewardRedemption[]>("/rewards/redemptions") });

  const redeem = useMutation({
    mutationFn: (rewardId: string) =>
      api.post<RedeemResponse>("/rewards/redeem", { rewardId }, { "Idempotency-Key": newIdempotencyKey() }),
    onSuccess: (response) => {
      setRedeemTarget(null);
      setLastRedemption(response.redemption);
      toast.success(`Redeemed: ${response.redemption.rewardName}`);
      queryClient.invalidateQueries({ queryKey: ["rewards"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const currentBalance = balance.data?.balance ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="MedLoop Impact Points"
        description="Points for responsible behaviour — household audits, medicine safety learning and verified collection outcomes. Never for buying or consuming medicines."
      />

      {lastRedemption && (
        <Callout tone="success" title={`Redeemed: ${lastRedemption.rewardName}`}>
          Your redemption code is <span className="tabular font-semibold text-foreground">{lastRedemption.code}</span>. Show it to the partner to claim your benefit. This code is a demo benefit.
        </Callout>
      )}

      {balance.isLoading && <LoadingList rows={2} />}
      {balance.isError && <ErrorState error={balance.error} onRetry={() => balance.refetch()} />}

      {balance.data && (
        <div className="grid gap-5 lg:grid-cols-[0.8fr_1.2fr]">
          <Card className="relative overflow-hidden bg-primary text-primary-foreground">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-primary-foreground/80">Available balance</span>
                <Sparkles className="size-5 text-primary-foreground/80" />
              </div>
              <p className="tabular mt-3 text-5xl font-semibold leading-none">{balance.data.balance}</p>
              <p className="mt-2 text-sm text-primary-foreground/80">Impact Points</p>
              <div className="mt-6 grid grid-cols-2 gap-3 border-t border-white/15 pt-4 text-sm">
                <div>
                  <p className="tabular text-xl font-semibold">{balance.data.lifetimeEarned}</p>
                  <p className="text-xs text-primary-foreground/70">Lifetime earned</p>
                </div>
                <div>
                  <p className="tabular text-xl font-semibold">{balance.data.lifetimeRedeemed}</p>
                  <p className="text-xs text-primary-foreground/70">Lifetime redeemed</p>
                </div>
              </div>
              <p className="mt-4 text-xs leading-relaxed text-primary-foreground/70">Points are valid for 24 months from the date they are earned. Points have no cash value and cannot be transferred.</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>How to earn points</CardTitle>
              <CardDescription>Points reward responsible habits only.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                {EARNING_RULES.map((rule) => (
                  <div key={rule.title} className="flex items-start gap-3 rounded-xl border border-border bg-background/50 p-3.5">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                      <rule.icon className="size-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="flex items-baseline justify-between gap-2 text-sm font-medium">
                        {rule.title} <span className="tabular text-primary">{rule.points}</span>
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">{rule.note}</p>
                    </div>
                  </div>
                ))}
              </div>
              <p className="rounded-lg bg-secondary/60 p-3 text-xs leading-relaxed text-muted-foreground">
                <span className="font-medium text-foreground">Never rewarded:</span> buying unnecessary medicines, consuming medicines, sharing medicines with strangers, or uploading unverified records. Reward partners and benefits are demo data in this environment and require compliance review before any real launch.
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      <Tabs defaultValue="catalogue">
        <TabsList className="w-full sm:w-auto">
          <TabsTrigger value="catalogue" className="flex-1 sm:flex-none">
            <Gift /> Rewards catalogue
          </TabsTrigger>
          <TabsTrigger value="transactions" className="flex-1 sm:flex-none">
            Points ledger
          </TabsTrigger>
          <TabsTrigger value="redemptions" className="flex-1 sm:flex-none">
            Redemptions
          </TabsTrigger>
        </TabsList>

        <TabsContent value="catalogue">
          {catalogue.isLoading && <LoadingList rows={3} />}
          {catalogue.isError && <ErrorState error={catalogue.error} onRetry={() => catalogue.refetch()} />}
          {catalogue.data &&
            (catalogue.data.length === 0 ? (
              <EmptyState icon={Gift} title="No rewards available right now" description="Partner-approved benefits will appear here when they are available." />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {catalogue.data.map((item) => {
                  const affordable = currentBalance >= item.pointsCost;
                  const inStock = item.stock > 0;
                  return (
                    <Card key={item.id} className="flex h-full flex-col p-5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[15px] font-semibold leading-snug">{item.name}</p>
                          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{item.description}</p>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1">
                          {item.category === "ENVIRONMENT" && <TreePine className="size-5 text-primary" />}
                          {item.demo && <DemoBadge />}
                        </div>
                      </div>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <Badge tone="accent">{CATEGORY_LABELS[item.category] ?? item.category}</Badge>
                        <Badge tone="secondary">{item.partnerName}</Badge>
                      </div>
                      <div className="mt-auto flex items-center justify-between gap-3 border-t border-border pt-4">
                        <div>
                          <p className="tabular text-lg font-semibold">{item.pointsCost} pts</p>
                          <p className="text-xs text-muted-foreground">{inStock ? `${item.stock} available` : "Out of stock"}</p>
                        </div>
                        <Button
                          disabled={!affordable || !inStock}
                          variant={affordable && inStock ? "default" : "outline"}
                          onClick={() => setRedeemTarget(item)}
                        >
                          {!inStock ? "Out of stock" : affordable ? "Redeem" : `Need ${item.pointsCost - currentBalance} more`}
                        </Button>
                      </div>
                    </Card>
                  );
                })}
              </div>
            ))}
        </TabsContent>

        <TabsContent value="transactions">
          {transactions.isLoading && <LoadingList rows={4} />}
          {transactions.isError && <ErrorState error={transactions.error} onRetry={() => transactions.refetch()} />}
          {transactions.data &&
            (transactions.data.content.length === 0 ? (
              <EmptyState icon={Sparkles} title="No points activity yet" description="Complete a household audit or a learning activity to earn your first Impact Points." />
            ) : (
              <Card>
                <CardContent className="p-0">
                  <ul className="divide-y divide-border">
                    {transactions.data.content.map((entry) => (
                      <li key={entry.id} className="flex items-start justify-between gap-3 p-4 sm:px-5">
                        <div className="min-w-0">
                          <p className="text-sm font-medium">{entry.description}</p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {REWARD_REASON_LABELS[entry.reason] ?? entry.reason} · {formatDateTime(entry.createdAt)}
                            {entry.expiresAt ? ` · valid until ${formatDate(entry.expiresAt)}` : ""}
                          </p>
                        </div>
                        <span className={`tabular shrink-0 text-sm font-semibold ${entry.points > 0 ? "text-primary" : "text-destructive"}`}>
                          {entry.points > 0 ? "+" : ""}
                          {entry.points}
                        </span>
                      </li>
                    ))}
                  </ul>
                  {transactions.data.totalPages > 1 && (
                    <div className="flex items-center justify-between border-t border-border p-3 sm:px-5">
                      <p className="text-xs text-muted-foreground">
                        Page {transactions.data.page + 1} of {transactions.data.totalPages}
                      </p>
                      <div className="flex gap-2">
                        <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>
                          <ChevronLeft /> Previous
                        </Button>
                        <Button variant="outline" size="sm" disabled={page + 1 >= transactions.data.totalPages} onClick={() => setPage((p) => p + 1)}>
                          Next <ChevronRight />
                        </Button>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
        </TabsContent>

        <TabsContent value="redemptions">
          {redemptions.isLoading && <LoadingList rows={3} />}
          {redemptions.isError && <ErrorState error={redemptions.error} onRetry={() => redemptions.refetch()} />}
          {redemptions.data &&
            (redemptions.data.length === 0 ? (
              <EmptyState icon={Gift} title="No redemptions yet" description="Redeem a reward from the catalogue when you have enough Impact Points." />
            ) : (
              <div className="space-y-3">
                {redemptions.data.map((redemption) => (
                  <Card key={redemption.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div className="flex items-start gap-3">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                        <CheckCircle2 className="size-4" />
                      </span>
                      <div>
                        <p className="flex items-center gap-2 text-sm font-medium">
                          {redemption.rewardName} {redemption.demo && <DemoBadge />}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {redemption.pointsSpent} points · {formatDateTime(redemption.createdAt)}
                        </p>
                      </div>
                    </div>
                    <span className="tabular rounded-lg bg-secondary px-3 py-1.5 text-sm font-semibold">{redemption.code}</span>
                  </Card>
                ))}
              </div>
            ))}
        </TabsContent>
      </Tabs>

      <ConfirmDialog
        open={!!redeemTarget}
        onOpenChange={(open) => !open && setRedeemTarget(null)}
        title={redeemTarget ? `Redeem “${redeemTarget.name}”?` : "Redeem reward"}
        description={
          redeemTarget ? (
            <>
              This will use <span className="font-medium text-foreground">{redeemTarget.pointsCost} Impact Points</span> from your balance of {currentBalance}. Points are deducted immediately and cannot be reversed.
            </>
          ) : (
            ""
          )
        }
        confirmLabel="Redeem reward"
        loading={redeem.isPending}
        onConfirm={() => redeemTarget && redeem.mutate(redeemTarget.id)}
      />
    </div>
  );
}
