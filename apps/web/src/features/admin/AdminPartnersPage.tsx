import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, Ban, Building2, Check, Store, Truck, X } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Callout, DemoBadge } from "@/components/ui/callout";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { FormField } from "@/components/ui/label";
import { Input, Select, Textarea } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState, LoadingList } from "@/components/ui/query-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api, errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/date";
import type { PartnerItem, PartnerVerificationStatus } from "@/types/api";

const STATUSES: PartnerVerificationStatus[] = ["PENDING", "VERIFIED", "REJECTED", "SUSPENDED"];
type Decision = "APPROVE" | "REJECT" | "SUSPEND";

const TYPE_META = {
  PHARMACY: { label: "Pharmacy", icon: Store },
  COLLECTION: { label: "Collection", icon: Building2 },
  DELIVERY: { label: "Delivery", icon: Truck },
} as const;

export function AdminPartnersPage() {
  const queryClient = useQueryClient();
  const [type, setType] = useState<"PHARMACY" | "COLLECTION" | "DELIVERY">("PHARMACY");
  const [status, setStatus] = useState<PartnerVerificationStatus | "">("PENDING");
  const [dialog, setDialog] = useState<{ partner: PartnerItem; decision: Decision } | null>(null);
  const [reason, setReason] = useState("");
  const [verifiedUntil, setVerifiedUntil] = useState("");

  useEffect(() => {
    setReason("");
    setVerifiedUntil("");
  }, [dialog]);

  const partners = useQuery({
    queryKey: ["admin-partners", type, status],
    queryFn: () => api.get<{ type: string; items: PartnerItem[] }>("/admin/partners", { type, status: status || undefined }),
  });

  const verify = useMutation({
    mutationFn: () => {
      if (!dialog) throw new Error("No partner selected");
      return api.post<PartnerItem>(`/admin/partners/${dialog.partner.id}/verify`, {
        type: dialog.partner.type,
        decision: dialog.decision,
        reason: dialog.decision === "APPROVE" ? reason.trim() || null : reason.trim(),
        licenceVerifiedUntil: verifiedUntil || null,
      });
    },
    onSuccess: (updated) => {
      toast.success(`${updated.name} is now ${updated.verificationStatus.toLowerCase()}`);
      setDialog(null);
      queryClient.invalidateQueries({ queryKey: ["admin-partners"] });
      queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Partners"
        description="Review and verify pharmacy, collection and delivery partners. Verification is an explicit, audited admin action."
      />

      <Callout tone="warning" title="Verify before enabling">
        Check licence details against the applicant's records before approving. Approving a pharmacy makes its catalogue publicly visible and allows it to receive orders. Suspending takes effect immediately.
      </Callout>

      <Tabs value={type} onValueChange={(value) => setType(value as typeof type)}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <TabsList>
            <TabsTrigger value="PHARMACY">
              <Store /> Pharmacies
            </TabsTrigger>
            <TabsTrigger value="COLLECTION">
              <Building2 /> Collection
            </TabsTrigger>
            <TabsTrigger value="DELIVERY">
              <Truck /> Delivery
            </TabsTrigger>
          </TabsList>
          <Select value={status} onChange={(event) => setStatus(event.target.value as PartnerVerificationStatus | "")} className="sm:w-52" aria-label="Filter partners by status">
            <option value="">All statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s.charAt(0) + s.slice(1).toLowerCase()}
              </option>
            ))}
          </Select>
        </div>

        {(["PHARMACY", "COLLECTION", "DELIVERY"] as const).map((tabType) => (
          <TabsContent key={tabType} value={tabType}>
            {partners.isLoading && <LoadingList rows={3} />}
            {partners.isError && <ErrorState error={partners.error} onRetry={() => partners.refetch()} />}
            {partners.data && partners.data.items.length === 0 && (
              <EmptyState icon={TYPE_META[tabType].icon} title={`No ${TYPE_META[tabType].label.toLowerCase()} partners here`} description="Try a different status filter." />
            )}
            <div className="grid gap-4 lg:grid-cols-2">
              {partners.data?.items.map((partner) => (
                <PartnerCard
                  key={partner.id}
                  partner={partner}
                  onAction={(decision) => setDialog({ partner, decision })}
                />
              ))}
            </div>
          </TabsContent>
        ))}
      </Tabs>

      <Dialog open={!!dialog} onOpenChange={(open) => !open && setDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {dialog?.decision === "APPROVE" ? "Verify partner" : dialog?.decision === "REJECT" ? "Reject application" : "Suspend partner"}
            </DialogTitle>
            <DialogDescription>
              {dialog?.partner.name} · {dialog ? TYPE_META[dialog.partner.type].label.toLowerCase() : ""} partner
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {dialog?.decision === "APPROVE" && dialog.partner.type === "PHARMACY" && (
              <FormField label="Licence verified until" htmlFor="verify-until" hint="Leave blank to use the licence expiry date on file." optional>
                <Input id="verify-until" type="date" value={verifiedUntil} onChange={(event) => setVerifiedUntil(event.target.value)} />
              </FormField>
            )}
            <FormField
              label={dialog?.decision === "APPROVE" ? "Note" : "Reason"}
              htmlFor="verify-reason"
              optional={dialog?.decision === "APPROVE"}
              hint={dialog?.decision === "APPROVE" ? "Optional internal note for the audit log." : "Shown to the partner. Required."}
            >
              <Textarea id="verify-reason" rows={3} value={reason} onChange={(event) => setReason(event.target.value)} placeholder={dialog?.decision === "APPROVE" ? "e.g. Licence verified against state portal" : "e.g. Licence number could not be verified"} />
            </FormField>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(null)}>Cancel</Button>
            <Button
              variant={dialog?.decision === "APPROVE" ? "default" : "destructive"}
              onClick={() => {
                if (dialog && dialog.decision !== "APPROVE" && !reason.trim()) {
                  toast.error("Add a reason");
                  return;
                }
                verify.mutate();
              }}
              disabled={verify.isPending}
            >
              {verify.isPending ? "Saving…" : dialog?.decision === "APPROVE" ? "Approve & verify" : dialog?.decision === "REJECT" ? "Reject application" : "Suspend partner"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function PartnerCard({ partner, onAction }: { partner: PartnerItem; onAction: (decision: Decision) => void }) {
  const verified = partner.verificationStatus === "VERIFIED";
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2 text-[15px] font-semibold">
              {partner.name} {partner.demo && <DemoBadge />}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {TYPE_META[partner.type].label} partner · applied {formatDate(partner.createdAt)}
            </p>
          </div>
          <StatusBadge kind="verification" status={partner.verificationStatus} />
        </div>

        <dl className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          <Detail label="Contact" value={partner.contactName ?? "—"} />
          <Detail label="Phone" value={partner.phone ?? "—"} />
          <Detail label="Email" value={partner.email ?? "—"} />
          <Detail label="States" value={partner.states.length ? partner.states.join(", ") : "—"} />
          {partner.type === "PHARMACY" && (
            <>
              <Detail label="Licence number" value={partner.licenceNumber ?? "—"} />
              <Detail label="Licence expiry" value={partner.licenceExpiry ?? "—"} />
              <Detail label="Licence type" value={partner.licenceType ?? "—"} />
              <Detail label="Verified until" value={partner.authorisedUntil ?? "—"} />
            </>
          )}
          {partner.type !== "PHARMACY" && <Detail label="Authorised until" value={partner.authorisedUntil ?? "—"} />}
        </dl>
        {partner.notes && <p className="mt-3 rounded-lg bg-secondary/60 p-3 text-xs leading-relaxed text-muted-foreground">{partner.notes}</p>}
        {partner.rejectionReason && (
          <p className="mt-3 rounded-lg bg-destructive-soft p-3 text-xs leading-relaxed text-destructive">Reason: {partner.rejectionReason}</p>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-4">
          {!verified && (
            <Button size="sm" onClick={() => onAction("APPROVE")}>
              <Check /> Approve & verify
            </Button>
          )}
          {partner.verificationStatus !== "REJECTED" && partner.verificationStatus !== "SUSPENDED" && (
            <Button size="sm" variant="outline" onClick={() => onAction("REJECT")}>
              <X /> Reject
            </Button>
          )}
          {verified && (
            <Button size="sm" variant="outline" className="text-destructive hover:bg-destructive-soft [&_svg]:text-destructive" onClick={() => onAction("SUSPEND")}>
              <Ban /> Suspend
            </Button>
          )}
          {partner.verificationStatus === "SUSPENDED" && <Badge tone="danger">Orders blocked while suspended</Badge>}
          {verified && <Badge tone="success"><BadgeCheck className="size-3.5" /> Visible publicly</Badge>}
        </div>
      </CardContent>
    </Card>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="truncate font-medium">{value}</dd>
    </div>
  );
}
