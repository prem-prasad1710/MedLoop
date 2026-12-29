import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  Info,
  Leaf,
  Lightbulb,
  Recycle,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState, LoadingCards, LoadingList } from "@/components/ui/query-state";
import { StatCard } from "@/components/ui/stat-card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api, errorMessage } from "@/lib/api";
import { usePrimaryHousehold } from "@/lib/hooks";
import type { AuditCompleteResponse, HouseholdAudit, ImpactProfile, WasteInsights } from "@/types/api";

const SEVERITY_META = {
  INFO: { tone: "accent" as const, icon: Info },
  TIP: { tone: "secondary" as const, icon: Lightbulb },
  ATTENTION: { tone: "warning" as const, icon: AlertTriangle },
};

export function InsightsPage() {
  const queryClient = useQueryClient();
  const { household } = usePrimaryHousehold();
  const householdId = household?.id;
  const canWrite = !!household && household.myRole !== "VIEWER";

  const audit = useQuery({
    queryKey: ["household-audit", householdId],
    queryFn: () => api.get<HouseholdAudit>("/analytics/household-audit", { householdId }),
    enabled: !!householdId,
  });
  const waste = useQuery({
    queryKey: ["waste-insights", householdId],
    queryFn: () => api.get<WasteInsights>("/analytics/waste-insights", { householdId }),
    enabled: !!householdId,
  });
  const impact = useQuery({
    queryKey: ["impact-profile"],
    queryFn: () => api.get<ImpactProfile>("/analytics/impact-profile"),
  });

  const completeAudit = useMutation({
    mutationFn: () => api.post<AuditCompleteResponse>("/analytics/household-audit/complete", { householdId }),
    onSuccess: (response) => {
      if (response.pointsAwarded > 0) {
        toast.success(`Audit complete — +${response.pointsAwarded} Impact Points`);
      } else {
        toast.info("Audit already completed this month — no extra points awarded");
      }
      queryClient.setQueryData(["household-audit", householdId], response.audit);
      queryClient.invalidateQueries({ queryKey: ["rewards"] });
      queryClient.invalidateQueries({ queryKey: ["impact-profile"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Household Insights"
        description="Your household medicine audit, waste-prevention patterns and verified impact profile."
      />

      <Tabs defaultValue="audit">
        <TabsList className="w-full sm:w-auto">
          <TabsTrigger value="audit" className="flex-1 sm:flex-none">
            <ClipboardCheck /> Household audit
          </TabsTrigger>
          <TabsTrigger value="waste" className="flex-1 sm:flex-none">
            <Lightbulb /> Waste prevention
          </TabsTrigger>
          <TabsTrigger value="impact" className="flex-1 sm:flex-none">
            <BarChart3 /> Impact profile
          </TabsTrigger>
        </TabsList>

        {/* ------------------------------------------------------------ Audit */}
        <TabsContent value="audit" className="space-y-5">
          {audit.isLoading && <LoadingCards count={4} />}
          {audit.isError && <ErrorState error={audit.error} onRetry={() => audit.refetch()} />}
          {audit.data && (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard label="Medicines recorded" value={audit.data.total} hint={`${household?.name ?? "Household"} · generated ${new Date(audit.data.generatedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`} />
                <StatCard label="Expired" value={audit.data.expired} tone="danger" hint="Passed their recorded expiry date" />
                <StatCard label="Expiring within 30 days" value={audit.data.expiringSoon} tone="warning" hint="Review these packs soon" />
                <StatCard label="Expiry missing" value={audit.data.unknown} tone="muted" hint="Add dates from the packaging" />
                <StatCard label="Missing information" value={audit.data.missingInfo} tone="muted" hint="Missing expiry, strength or dosage form" />
                <StatCard label="Items needing review" value={audit.data.needsReview} tone="warning" hint="Expiring soon, missing expiry or unconfirmed details" />
                <StatCard label="Collection eligible" value={audit.data.collectionEligible} hint="Under current category rules" />
                <StatCard label="Not eligible for standard collection" value={audit.data.collectionIneligible} tone="muted" hint="Controlled or excluded categories" />
              </div>

              <Card>
                <CardHeader className="flex-row flex-wrap items-start justify-between gap-3 space-y-0">
                  <div className="space-y-1.5">
                    <CardTitle>Practical recommendations</CardTitle>
                    <CardDescription>
                      {audit.data.auditCompletedThisMonth ? "Your audit for this month is complete. Recommendations update as your cabinet changes." : "Complete this month's audit to earn +20 Impact Points and keep your cabinet in shape."}
                    </CardDescription>
                  </div>
                  {canWrite && (
                    <Button onClick={() => completeAudit.mutate()} disabled={completeAudit.isPending}>
                      {audit.data.auditCompletedThisMonth ? <CheckCircle2 /> : <Sparkles />}
                      {completeAudit.isPending ? "Saving…" : audit.data.auditCompletedThisMonth ? "Audit completed this month" : "Complete audit (+20 pts)"}
                    </Button>
                  )}
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2.5">
                    {audit.data.recommendations.map((recommendation) => (
                      <li key={recommendation} className="flex gap-3 rounded-xl border border-border bg-background/50 p-3.5 text-sm leading-relaxed">
                        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
                        {recommendation}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
                    This audit is generated from the records in your cabinet. It is inventory guidance, not medical advice. Contact a pharmacist if you have questions about any medicine.
                  </p>
                </CardContent>
              </Card>
            </>
          )}
        </TabsContent>

        {/* ------------------------------------------------------------ Waste */}
        <TabsContent value="waste" className="space-y-5">
          {waste.isLoading && <LoadingList rows={4} />}
          {waste.isError && <ErrorState error={waste.error} onRetry={() => waste.refetch()} />}
          {waste.data && (
            <>
              <div className="grid gap-4 sm:grid-cols-4">
                <StatCard label="Duplicate records" value={waste.data.patterns.duplicates} tone="warning" hint="Same medicine name recorded more than once" />
                <StatCard label="Expiry dates missing" value={waste.data.patterns.missingExpiryCount} hint="Medicines we cannot remind you about yet" />
                <StatCard label="Larger quantities" value={waste.data.patterns.frequentlyUnused} hint="Items stored in quantities of 3 or more" />
                <StatCard label="Categories with expiring items" value={waste.data.patterns.repeatedExpiry} hint="Where expired or expiring items are concentrated" />
              </div>

              {waste.data.insights.length === 0 ? (
                <EmptyState icon={Lightbulb} title="No patterns detected yet" description="Add more medicines to your cabinet to see waste-prevention insights." />
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  {waste.data.insights.map((insight) => {
                    const meta = SEVERITY_META[insight.severity] ?? SEVERITY_META.INFO;
                    const Icon = meta.icon;
                    return (
                      <Card key={insight.title} className="p-5">
                        <div className="flex items-start justify-between gap-2">
                          <span className="flex size-9 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                            <Icon className="size-[18px]" />
                          </span>
                          <Badge tone={meta.tone}>{insight.severity === "ATTENTION" ? "Attention" : insight.severity === "TIP" ? "Tip" : "Info"}</Badge>
                        </div>
                        <h3 className="mt-3 text-[15px] font-semibold">{insight.title}</h3>
                        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{insight.description}</p>
                      </Card>
                    );
                  })}
                </div>
              )}

              {Object.keys(waste.data.patterns.categoriesExpiring).length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-[15px]">Categories with expired or soon-expiring medicines</CardTitle>
                  </CardHeader>
                  <CardContent className="flex flex-wrap gap-2">
                    {Object.entries(waste.data.patterns.categoriesExpiring).map(([category, count]) => (
                      <Badge key={category} tone="warning">
                        {category.replaceAll("_", " ").toLowerCase()} · {count}
                      </Badge>
                    ))}
                  </CardContent>
                </Card>
              )}
              <Callout tone="info">{waste.data.note}</Callout>
            </>
          )}
        </TabsContent>

        {/* ------------------------------------------------------------ Impact */}
        <TabsContent value="impact" className="space-y-5">
          {impact.isLoading && <LoadingCards count={4} />}
          {impact.isError && <ErrorState error={impact.error} onRetry={() => impact.refetch()} />}
          {impact.data && (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard label="Impact Points earned" value={impact.data.points} icon={Sparkles} hint={`${impact.data.balance} available to redeem`} />
                <StatCard label="Household audits completed" value={impact.data.auditsCompleted} icon={ClipboardCheck} hint="Counted once per household per month" />
                <StatCard label="Handovers verified" value={impact.data.handoversVerified} icon={Recycle} hint="Collection handovers confirmed by partners" />
                <StatCard label="Verified disposal outcomes" value={impact.data.collectionsVerified} icon={CheckCircle2} hint="Operations-verified final outcomes" />
                <StatCard label="Learning activities completed" value={impact.data.educationCompleted} icon={Lightbulb} hint="Knowledge centre articles" />
                <StatCard label="Community programmes" value={impact.data.campaignsParticipated} icon={Leaf} hint="Authorised campaigns" />
              </div>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Leaf className="size-4 text-primary" /> Environmental estimate
                    <Badge tone="warning">Estimate — labelled</Badge>
                  </CardTitle>
                  <CardDescription>Only verified disposal outcomes are counted here.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="rounded-xl bg-accent/60 p-4">
                      <p className="tabular text-2xl font-semibold text-accent-foreground">{impact.data.environmentalEstimate.verifiedHandovers}</p>
                      <p className="mt-1 text-xs text-muted-foreground">Verified disposal outcomes</p>
                    </div>
                    <div className="rounded-xl bg-accent/60 p-4">
                      <p className="tabular text-2xl font-semibold text-accent-foreground">{impact.data.environmentalEstimate.estimatedItemsDiverted}</p>
                      <p className="mt-1 text-xs text-muted-foreground">Items diverted from household waste</p>
                    </div>
                    <div className="rounded-xl bg-accent/60 p-4">
                      <p className="tabular text-2xl font-semibold text-accent-foreground">≈ {impact.data.environmentalEstimate.estimatedWasteDivertedKg} kg</p>
                      <p className="mt-1 text-xs text-muted-foreground">Estimated waste diverted</p>
                    </div>
                  </div>
                  <Callout tone="warning" title="How this estimate is calculated">
                    {impact.data.environmentalEstimate.methodologyNote}
                  </Callout>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Only verified platform activity appears in this profile. MedLoop does not publish environmental estimates without a documented methodology, and estimates are always labelled.
                  </p>
                </CardContent>
              </Card>
            </>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
