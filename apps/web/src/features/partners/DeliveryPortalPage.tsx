import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, MapPin, PackageCheck, Phone, Truck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Callout, DemoBadge } from "@/components/ui/callout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { FormField } from "@/components/ui/label";
import { Input, Textarea } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState, LoadingList } from "@/components/ui/query-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { api, errorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/date";
import { DELIVERY_STATUS_META } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { DeliveryAssignment } from "@/types/api";

const FILTERS: { value: string; label: string }[] = [
  { value: "", label: "All" },
  { value: "ASSIGNED", label: "New" },
  { value: "ACCEPTED", label: "Accepted" },
  { value: "PICKED_UP", label: "Picked up" },
  { value: "OUT_FOR_DELIVERY", label: "Out for delivery" },
  { value: "DELIVERED", label: "Delivered" },
  { value: "FAILED", label: "Failed" },
];

function newProofKey() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `proof-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function DeliveryPortalPage() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState("");
  const [proofTarget, setProofTarget] = useState<DeliveryAssignment | null>(null);
  const [recipientName, setRecipientName] = useState("");
  const [proofNote, setProofNote] = useState("");
  const [failTarget, setFailTarget] = useState<DeliveryAssignment | null>(null);
  const [failNote, setFailNote] = useState("");

  const assignments = useQuery({
    queryKey: ["delivery-assignments", filter],
    queryFn: () => api.get<DeliveryAssignment[]>("/delivery/assignments", { status: filter || undefined }),
  });

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: ["delivery-assignments"] });
  }

  const accept = useMutation({
    mutationFn: (id: string) => api.post<DeliveryAssignment>(`/delivery/assignments/${id}/accept`),
    onSuccess: () => {
      toast.success("Assignment accepted");
      invalidate();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const updateStatus = useMutation({
    mutationFn: ({ id, status, note }: { id: string; status: "PICKED_UP" | "OUT_FOR_DELIVERY" | "FAILED"; note?: string }) =>
      api.post<DeliveryAssignment>(`/delivery/assignments/${id}/status`, { status, note: note || null }),
    onSuccess: (updated) => {
      toast.success(updated.status === "PICKED_UP" ? "Marked picked up" : updated.status === "OUT_FOR_DELIVERY" ? "Marked out for delivery" : "Delivery failure reported");
      setFailTarget(null);
      setFailNote("");
      invalidate();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const submitProof = useMutation({
    mutationFn: () => {
      if (!proofTarget) throw new Error("No assignment selected");
      return api.post<DeliveryAssignment>(`/delivery/assignments/${proofTarget.id}/proof`, {
        recipientName: recipientName.trim(),
        note: proofNote.trim() || null,
        idempotencyKey: newProofKey(),
      });
    },
    onSuccess: () => {
      toast.success("Handover proof recorded — order delivered");
      setProofTarget(null);
      setRecipientName("");
      setProofNote("");
      invalidate();
      queryClient.invalidateQueries({ queryKey: ["partner-orders"] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  return (
    <div className="space-y-6">
      <PageHeader title="Delivery portal" description="Accept assigned deliveries, update status and record proof of handover." />

      <Callout tone="info" title="Your role is limited to authorised logistics">
        Delivery partners handle pickup and handover only. You never decide whether a medicine is eligible for redistribution or disposal — that is handled by the platform, pharmacies and authorised collection partners.
      </Callout>

      <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {FILTERS.map((item) => {
          const active = filter === item.value;
          return (
            <button
              key={item.value || "all"}
              type="button"
              onClick={() => setFilter(item.value)}
              className={cn(
                "shrink-0 cursor-pointer rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface text-muted-foreground hover:text-foreground",
              )}
              aria-pressed={active}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {assignments.isLoading && <LoadingList rows={4} />}
      {assignments.isError && <ErrorState error={assignments.error} onRetry={() => assignments.refetch()} />}

      {assignments.data &&
        (assignments.data.length === 0 ? (
          <EmptyState icon={Truck} title="No assignments here" description="New delivery assignments from verified pharmacies will appear in this list." />
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {assignments.data.map((assignment) => (
              <Card key={assignment.id} className="flex flex-col p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="flex items-center gap-2 text-[15px] font-semibold">
                      Order {assignment.orderNumber} {assignment.demo && <DemoBadge />}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">Assigned {formatDateTime(assignment.assignedAt)}</p>
                  </div>
                  <StatusBadge kind="delivery" status={assignment.status} />
                </div>

                <div className="mt-4 space-y-2.5 text-sm">
                  <p className="flex items-start gap-2">
                    <PackageCheck className="mt-0.5 size-4 shrink-0 text-primary" />
                    <span>
                      <span className="font-medium">Items:</span> {assignment.itemsSummary || "—"}
                    </span>
                  </p>
                  <p className="flex items-start gap-2">
                    <MapPin className="mt-0.5 size-4 shrink-0 text-primary" />
                    <span>
                      <span className="font-medium">Pickup:</span> {assignment.pickupAddress}
                    </span>
                  </p>
                  <p className="flex items-start gap-2">
                    <MapPin className="mt-0.5 size-4 shrink-0 text-destructive" />
                    <span>
                      <span className="font-medium">Drop:</span> {assignment.dropAddress} · {assignment.recipientName}
                    </span>
                  </p>
                  <a href={`tel:${assignment.recipientPhone}`} className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline">
                    <Phone className="size-3.5" /> Call recipient (controlled channel): {assignment.recipientPhone}
                  </a>
                </div>

                {assignment.proof && (
                  <div className="mt-3 rounded-xl bg-success-soft p-3 text-xs leading-relaxed text-accent-foreground">
                    <p className="flex items-center gap-1.5 font-semibold">
                      <CheckCircle2 className="size-3.5" /> Handover proof · {formatDateTime(assignment.proof.confirmedAt)}
                    </p>
                    <p className="mt-1">Received by {assignment.proof.recipientName}{assignment.proof.note ? ` — ${assignment.proof.note}` : ""}</p>
                  </div>
                )}

                <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">
                  {assignment.status === "ASSIGNED" && (
                    <Button onClick={() => accept.mutate(assignment.id)} disabled={accept.isPending}>
                      Accept assignment
                    </Button>
                  )}
                  {assignment.status === "ACCEPTED" && (
                    <>
                      <Button onClick={() => updateStatus.mutate({ id: assignment.id, status: "PICKED_UP" })} disabled={updateStatus.isPending}>
                        Mark picked up
                      </Button>
                      <Button variant="outline" className="text-destructive hover:bg-destructive-soft [&_svg]:text-destructive" onClick={() => setFailTarget(assignment)}>
                        Report failure
                      </Button>
                    </>
                  )}
                  {assignment.status === "PICKED_UP" && (
                    <>
                      <Button onClick={() => updateStatus.mutate({ id: assignment.id, status: "OUT_FOR_DELIVERY" })} disabled={updateStatus.isPending}>
                        <Truck /> Start delivery
                      </Button>
                      <Button variant="outline" className="text-destructive hover:bg-destructive-soft [&_svg]:text-destructive" onClick={() => setFailTarget(assignment)}>
                        Report failure
                      </Button>
                    </>
                  )}
                  {assignment.status === "OUT_FOR_DELIVERY" && (
                    <>
                      <Button
                        onClick={() => {
                          setProofTarget(assignment);
                          setRecipientName(assignment.recipientName);
                          setProofNote("");
                        }}
                      >
                        <CheckCircle2 /> Record handover proof
                      </Button>
                      <Button variant="outline" className="text-destructive hover:bg-destructive-soft [&_svg]:text-destructive" onClick={() => setFailTarget(assignment)}>
                        Report failure
                      </Button>
                    </>
                  )}
                  {(assignment.status === "DELIVERED" || assignment.status === "FAILED") && (
                    <span className="text-xs text-muted-foreground">This assignment is closed.</span>
                  )}
                </div>

                {assignment.timeline.length > 0 && (
                  <ul className="mt-4 space-y-1 border-t border-border pt-3 text-xs text-muted-foreground">
                    {assignment.timeline.map((entry, index) => (
                      <li key={`${entry.status}-${index}`}>
                        <span className="font-medium text-foreground">{entry.label}</span> · {formatDateTime(entry.at)}
                        {entry.note ? ` — ${entry.note}` : ""}
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            ))}
          </div>
        ))}

      {/* Proof dialog */}
      <Dialog open={!!proofTarget} onOpenChange={(open) => !open && setProofTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record proof of handover</DialogTitle>
            <DialogDescription>Confirm who received the order. This marks order {proofTarget?.orderNumber} as delivered.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <FormField label="Received by (recipient name)" htmlFor="proof-recipient">
              <Input id="proof-recipient" value={recipientName} onChange={(event) => setRecipientName(event.target.value)} />
            </FormField>
            <FormField label="Handover note" htmlFor="proof-note" optional hint="e.g. “Handed to the recipient at the door”, “Signed for by family member”.">
              <Textarea id="proof-note" rows={2} value={proofNote} onChange={(event) => setProofNote(event.target.value)} />
            </FormField>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setProofTarget(null)}>Cancel</Button>
            <Button
              onClick={() => {
                if (!recipientName.trim()) {
                  toast.error("Enter the recipient's name");
                  return;
                }
                submitProof.mutate();
              }}
              disabled={submitProof.isPending}
            >
              <CheckCircle2 /> {submitProof.isPending ? "Recording…" : "Confirm delivery"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Failure confirm */}
      <ConfirmDialog
        open={!!failTarget}
        onOpenChange={(open) => {
          if (!open) {
            setFailTarget(null);
            setFailNote("");
          }
        }}
        title="Report a failed delivery?"
        description={
          <div className="space-y-3">
            <p>The pharmacy and operations team will be notified. Add what went wrong.</p>
            <Textarea value={failNote} onChange={(event) => setFailNote(event.target.value)} placeholder="e.g. Recipient unavailable at the address" rows={2} aria-label="Failure reason" />
          </div>
        }
        confirmLabel="Report failure"
        destructive
        loading={updateStatus.isPending}
        onConfirm={() => {
          if (!failTarget) return;
          if (!failNote.trim()) {
            toast.error("Add a short reason for the failed delivery");
            return;
          }
          updateStatus.mutate({ id: failTarget.id, status: "FAILED", note: failNote.trim() });
        }}
      />
    </div>
  );
}
