import { useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Building2,
  CalendarDays,
  Check,
  ClipboardList,
  HandHeart,
  MapPin,
  Phone,
  Recycle,
  ShieldCheck,
  Truck,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Callout, DemoBadge } from "@/components/ui/callout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FormField } from "@/components/ui/label";
import { Input, Select, Textarea } from "@/components/ui/input";
import { ErrorState, LoadingList } from "@/components/ui/query-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, formatDateTime } from "@/lib/date";
import { CATEGORY_LABELS, COLLECTION_STEPS, COLLECTION_STATUS_META, CONDITION_LABELS, DISPOSAL_METHOD_LABELS, collectionStepIndex } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { CollectionEvent, CollectionRequest, DisposalOutcome } from "@/types/api";

const SLOTS = ["9:00 am – 12:00 pm", "12:00 pm – 3:00 pm", "3:00 pm – 6:00 pm"];
const HANDOVER_METHODS = [
  { value: "PROOF_NOTE", label: "Proof note (partner confirms items received)" },
  { value: "OTP", label: "OTP confirmation with the household" },
  { value: "SIGNATURE", label: "Signature on partner device" },
];
const DISPOSAL_METHODS = ["INCINERATION", "AUTHORISED_RECYCLING", "RETURNED_TO_MANUFACTURER", "OTHER_AUTHORISED"];

const EVENT_ICONS: Record<string, typeof ClipboardList> = {
  REQUEST_SUBMITTED: ClipboardList,
  ELIGIBILITY_REVIEWED: ShieldCheck,
  PARTNER_ASSIGNED: HandHeart,
  COLLECTION_SCHEDULED: CalendarDays,
  HANDOVER_VERIFIED: Truck,
  RECEIVED_AT_FACILITY: Building2,
  OUTCOME_VERIFIED: Recycle,
  REQUEST_CANCELLED: XCircle,
  REQUEST_REJECTED: XCircle,
};

export function CollectionDetailPage() {
  const { id = "" } = useParams();
  const queryClient = useQueryClient();
  const { hasRole } = useAuth();
  const [confirmCancel, setConfirmCancel] = useState(false);

  const collection = useQuery({
    queryKey: ["collection", id],
    queryFn: () => api.get<CollectionRequest>(`/collections/${id}`),
    enabled: !!id,
  });
  const timeline = useQuery({
    queryKey: ["collection-timeline", id],
    queryFn: () => api.get<CollectionEvent[]>(`/collections/${id}/timeline`),
    enabled: !!id,
  });

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: ["collection", id] });
    queryClient.invalidateQueries({ queryKey: ["collection-timeline", id] });
    queryClient.invalidateQueries({ queryKey: ["collections"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    queryClient.invalidateQueries({ queryKey: ["medicines"] });
    queryClient.invalidateQueries({ queryKey: ["rewards"] });
  }

  const cancel = useMutation({
    mutationFn: () => api.post<CollectionRequest>(`/collections/${id}/cancel`),
    onSuccess: () => {
      toast.success("Collection request cancelled");
      setConfirmCancel(false);
      invalidate();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  if (collection.isLoading) return <LoadingList rows={5} />;
  if (collection.isError || !collection.data) {
    return (
      <div className="space-y-4">
        <ErrorState error={collection.error ?? new Error("Collection request not found")} onRetry={() => collection.refetch()} />
        <Button asChild variant="outline">
          <Link to="/app/collections">
            <ArrowLeft /> Back to collections
          </Link>
        </Button>
      </div>
    );
  }

  const c = collection.data;
  const stepIndex = collectionStepIndex(c.status);
  const statusMeta = COLLECTION_STATUS_META[c.status];
  const isFinalFailure = c.status === "CANCELLED" || c.status === "REJECTED";
  const isConsumer = hasRole("CONSUMER");
  const isCollector = hasRole("COLLECTION_PARTNER");
  const isAdmin = hasRole("OPERATIONS_ADMIN", "SUPER_ADMIN");
  const canCancel = isConsumer && ["SUBMITTED", "ELIGIBILITY_REVIEW", "PENDING_PARTNER", "PARTNER_ASSIGNED", "SCHEDULED"].includes(c.status);

  return (
    <div className="space-y-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link to="/app/collections">
          <ArrowLeft /> Back to collections
        </Link>
      </Button>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight sm:text-[28px]">Collection #{c.id.slice(-6).toUpperCase()}</h1>
            <StatusBadge kind="collection" status={c.status} />
            {c.partner?.demo && <DemoBadge />}
          </div>
          <p className="text-sm text-muted-foreground">
            {statusMeta.label} · Requested {formatDateTime(c.createdAt)}
          </p>
        </div>
        {canCancel && (
          <Button variant="outline" className="text-destructive hover:bg-destructive-soft [&_svg]:text-destructive" onClick={() => setConfirmCancel(true)}>
            <XCircle /> Cancel request
          </Button>
        )}
      </div>

      {!isFinalFailure && c.status !== "OUTCOME_VERIFIED" && (
        <Callout tone="info" title="Not yet disposed">
          {c.status === "COLLECTED"
            ? "The handover is confirmed, but disposal is recorded only after an authorised facility confirms receipt and operations verifies the final outcome."
            : c.status === "RECEIVED_AT_FACILITY"
              ? "An authorised facility has received the items. Your collection becomes verified disposal only when operations records the final handling outcome."
              : "Your request is still in progress. Medicines are not collected or disposed until a partner confirms the physical handover and the outcome is verified."}
        </Callout>
      )}
      {c.status === "OUTCOME_VERIFIED" && c.outcome && (
        <Callout tone="success" title="Final handling outcome verified">
          {DISPOSAL_METHOD_LABELS[c.outcome.method]} at {c.outcome.facilityName} · verified {formatDate(c.outcome.verifiedAt)}
        </Callout>
      )}

      {/* Progress tracker */}
      <Card>
        <CardHeader>
          <CardTitle>Collection timeline</CardTitle>
          <CardDescription>Each step requires real-world confirmation before it moves forward.</CardDescription>
        </CardHeader>
        <CardContent>
          {isFinalFailure ? (
            <Callout tone="danger" title={statusMeta.label}>
              {c.rejectionReason ?? (c.status === "CANCELLED" ? "This request was cancelled. No medicines were collected." : "This request could not proceed.")}
            </Callout>
          ) : (
            <ol className="grid gap-0 sm:grid-cols-2 lg:grid-cols-7 lg:gap-2">
              {COLLECTION_STEPS.map((step, index) => {
                const done = index <= stepIndex;
                const current = index === stepIndex;
                const waiting = c.status === "PENDING_PARTNER" && index === 2;
                return (
                  <li key={step.status} className="relative flex gap-3 pb-5 sm:pb-4 lg:flex-col lg:gap-2 lg:pb-0">
                    {index < COLLECTION_STEPS.length - 1 && (
                      <span
                        className={cn("absolute left-[13px] top-7 h-[calc(100%-24px)] w-px bg-border lg:left-7 lg:top-[13px] lg:h-px lg:w-[calc(100%-40px)]", done && "bg-primary/50")}
                        aria-hidden="true"
                      />
                    )}
                    <span
                      className={cn(
                        "relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full border-2 text-xs font-semibold",
                        done ? "border-primary bg-primary text-primary-foreground" : waiting ? "border-warning bg-warning-soft text-warning-foreground" : "border-border bg-surface text-muted-foreground",
                      )}
                    >
                      {done ? <Check className="size-3.5" strokeWidth={3} /> : index + 1}
                    </span>
                    <div className="min-w-0">
                      <p className={cn("text-sm font-medium leading-tight", !done && !current && "text-muted-foreground")}>{step.label}</p>
                      <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                        {waiting ? "Waiting for an authorised partner in your state." : step.description}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </CardContent>
      </Card>

      <div className="grid items-start gap-5 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="space-y-5">
          {/* Items */}
          <Card>
            <CardHeader>
              <CardTitle>Items in this request</CardTitle>
              <CardDescription>Household-returned medicines never become pharmacy stock.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {c.items.map((item) => (
                <div key={item.medicineId} className="rounded-xl border border-border bg-background/50 p-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium">{item.medicineName}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {item.quantity} {item.unit} · {CONDITION_LABELS[item.condition]} · {CATEGORY_LABELS[item.category]}
                      </p>
                    </div>
                    {item.handling === "SPECIAL_HANDLING" ? (
                      <Badge tone="warning">Special handling</Badge>
                    ) : item.eligible ? (
                      <Badge tone="success">Eligible</Badge>
                    ) : (
                      <Badge tone="danger">Not eligible</Badge>
                    )}
                  </div>
                  {item.reasons.length > 0 && item.eligible && (
                    <p className="mt-2 text-xs leading-relaxed text-warning-foreground">{item.reasons.join(" ")}</p>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Outcome */}
          {c.outcome && (
            <Card>
              <CardHeader>
                <CardTitle>Verified final outcome</CardTitle>
                <CardDescription>Recorded by operations after facility receipt.</CardDescription>
              </CardHeader>
              <CardContent>
                <OutcomeDetails outcome={c.outcome} />
              </CardContent>
            </Card>
          )}

          {/* Workflow actions */}
          {isCollector && c.partner && (
            <PartnerActionPanel collection={c} onDone={invalidate} />
          )}
          {isAdmin && c.status === "RECEIVED_AT_FACILITY" && (
            <AdminVerifyPanel collectionId={c.id} onDone={invalidate} />
          )}
        </div>

        <div className="space-y-5">
          {/* Partner */}
          <Card>
            <CardHeader>
              <CardTitle>Collection partner</CardTitle>
            </CardHeader>
            <CardContent>
              {c.partner ? (
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold">{c.partner.name}</p>
                      <p className="text-xs text-muted-foreground">Authorised collection partner</p>
                    </div>
                    {c.partner.demo && <DemoBadge />}
                  </div>
                  <a href={`tel:${c.partner.phone}`} className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline">
                    <Phone className="size-3.5" /> {c.partner.phone}
                  </a>
                </div>
              ) : (
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {c.status === "CANCELLED"
                    ? "No partner was involved — the request was cancelled."
                    : "No authorised collection partner is available for this state yet. Your request is queued and will be assigned when a partner is available. MedLoop does not promise collection before a partner and compliant route exist."}
                </p>
              )}
            </CardContent>
          </Card>

          {/* Pickup */}
          <Card>
            <CardHeader>
              <CardTitle>Pickup details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p className="flex items-start gap-2 text-muted-foreground">
                <MapPin className="mt-0.5 size-4 shrink-0" />
                <span>
                  {[c.pickupAddress.line1, c.pickupAddress.line2, c.pickupAddress.city, `${c.pickupAddress.state} ${c.pickupAddress.pincode}`].filter(Boolean).join(", ")}
                </span>
              </p>
              <p className="flex items-start gap-2 text-muted-foreground">
                <CalendarDays className="mt-0.5 size-4 shrink-0" />
                <span>
                  {c.scheduledFor ? `${formatDate(c.scheduledFor)} · ${c.scheduledSlot}` : c.status === "CANCELLED" ? "Not scheduled" : "Pickup not scheduled yet"}
                </span>
              </p>
              {c.notes && <p className="rounded-lg bg-secondary/60 p-3 text-xs leading-relaxed text-muted-foreground">Note: {c.notes}</p>}
            </CardContent>
          </Card>

          {/* Event log */}
          <Card>
            <CardHeader>
              <CardTitle>Event log</CardTitle>
              <CardDescription>Every recorded step, with time.</CardDescription>
            </CardHeader>
            <CardContent>
              {timeline.isLoading && <LoadingList rows={3} />}
              {timeline.isError && <ErrorState error={timeline.error} onRetry={() => timeline.refetch()} />}
              {timeline.data && (
                <ol className="space-y-0">
                  {timeline.data.map((event, index) => {
                    const Icon = EVENT_ICONS[event.type] ?? Check;
                    const last = index === timeline.data!.length - 1;
                    return (
                      <li key={event.id} className="relative flex gap-3 pb-4 last:pb-0">
                        {!last && <span className="absolute left-[13px] top-7 h-[calc(100%-22px)] w-px bg-border" aria-hidden="true" />}
                        <span className="relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
                          <Icon className="size-3.5" />
                        </span>
                        <div className="min-w-0 pt-0.5">
                          <p className="text-sm font-medium leading-snug">{event.label}</p>
                          {event.detail && <p className="mt-0.5 break-words text-xs leading-relaxed text-muted-foreground">{event.detail}</p>}
                          <p className="mt-1 text-[11px] text-muted-foreground/80">{formatDateTime(event.createdAt)}</p>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={confirmCancel}
        onOpenChange={setConfirmCancel}
        title="Cancel this collection request?"
        description="No medicines will be collected. You can submit a new request later if collection is still available."
        confirmLabel="Cancel request"
        cancelLabel="Keep request"
        destructive
        loading={cancel.isPending}
        onConfirm={() => cancel.mutate()}
      />
    </div>
  );
}

function OutcomeDetails({ outcome }: { outcome: DisposalOutcome }) {
  return (
    <dl className="grid gap-3 sm:grid-cols-2">
      <div>
        <dt className="text-xs text-muted-foreground">Handling method</dt>
        <dd className="mt-0.5 text-sm font-medium">{DISPOSAL_METHOD_LABELS[outcome.method] ?? outcome.method}</dd>
      </div>
      <div>
        <dt className="text-xs text-muted-foreground">Authorised facility</dt>
        <dd className="mt-0.5 text-sm font-medium">{outcome.facilityName}</dd>
      </div>
      <div>
        <dt className="text-xs text-muted-foreground">Certificate reference</dt>
        <dd className="mt-0.5 text-sm font-medium">{outcome.certificateRef ?? "Not recorded"}</dd>
      </div>
      <div>
        <dt className="text-xs text-muted-foreground">Verified at</dt>
        <dd className="mt-0.5 text-sm font-medium">{formatDateTime(outcome.verifiedAt)}</dd>
      </div>
      {outcome.notes && (
        <div className="sm:col-span-2">
          <dt className="text-xs text-muted-foreground">Notes</dt>
          <dd className="mt-0.5 text-sm">{outcome.notes}</dd>
        </div>
      )}
    </dl>
  );
}

function PartnerActionPanel({ collection, onDone }: { collection: CollectionRequest; onDone: () => void }) {
  const id = collection.id;
  const [scheduledFor, setScheduledFor] = useState(collection.scheduledFor ?? "");
  const [slot, setSlot] = useState(collection.scheduledSlot ?? SLOTS[0]);
  const [method, setMethod] = useState(HANDOVER_METHODS[0].value);
  const [proofNote, setProofNote] = useState("");
  const [facilityName, setFacilityName] = useState("");
  const handoverKey = useRef<string>(`handover-${id}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);

  const schedule = useMutation({
    mutationFn: () => api.post<CollectionRequest>(`/collections/${id}/schedule`, { scheduledFor, slot }),
    onSuccess: () => {
      toast.success("Pickup scheduled");
      onDone();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const handover = useMutation({
    mutationFn: () => api.post<CollectionRequest>(`/collections/${id}/handover`, { method, proofNote: proofNote || null, idempotencyKey: handoverKey.current }),
    onSuccess: () => {
      toast.success("Handover confirmed");
      onDone();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const receive = useMutation({
    mutationFn: () => api.post<CollectionRequest>(`/collections/${id}/receive`, { facilityName }),
    onSuccess: () => {
      toast.success("Facility receipt recorded");
      onDone();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const today = new Date().toISOString().slice(0, 10);

  if (collection.status === "PARTNER_ASSIGNED") {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Schedule the pickup</CardTitle>
          <CardDescription>Choose a date and slot that works for the household.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Pickup date" htmlFor="schedule-date">
              <Input id="schedule-date" type="date" min={today} value={scheduledFor} onChange={(event) => setScheduledFor(event.target.value)} />
            </FormField>
            <FormField label="Time slot" htmlFor="schedule-slot">
              <Select id="schedule-slot" value={slot} onChange={(event) => setSlot(event.target.value)}>
                {SLOTS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </Select>
            </FormField>
          </div>
          <Button onClick={() => (scheduledFor ? schedule.mutate() : toast.error("Choose a pickup date"))} disabled={schedule.isPending}>
            <CalendarDays /> {schedule.isPending ? "Scheduling…" : "Confirm schedule"}
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (collection.status === "SCHEDULED") {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Confirm physical handover</CardTitle>
          <CardDescription>Only confirm after you have physically received the medicines from the household.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <FormField label="Handover method" htmlFor="handover-method">
            <Select id="handover-method" value={method} onChange={(event) => setMethod(event.target.value)}>
              {HANDOVER_METHODS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField label="Handover proof note" htmlFor="handover-note" optional hint="e.g. count of packs received, bag sealed, any special-handling items.">
            <Textarea id="handover-note" rows={2} value={proofNote} onChange={(event) => setProofNote(event.target.value)} />
          </FormField>
          <Button onClick={() => handover.mutate()} disabled={handover.isPending}>
            <Truck /> {handover.isPending ? "Confirming…" : "Confirm handover"}
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (collection.status === "COLLECTED") {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Record facility receipt</CardTitle>
          <CardDescription>Record when the items are handed over to an authorised facility.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <FormField label="Receiving facility" htmlFor="facility-name">
            <Input id="facility-name" placeholder="e.g. Authorised collection facility" value={facilityName} onChange={(event) => setFacilityName(event.target.value)} />
          </FormField>
          <Button onClick={() => (facilityName.trim() ? receive.mutate() : toast.error("Enter the receiving facility name"))} disabled={receive.isPending}>
            <Building2 /> {receive.isPending ? "Recording…" : "Mark received at facility"}
          </Button>
        </CardContent>
      </Card>
    );
  }

  return null;
}

function AdminVerifyPanel({ collectionId, onDone }: { collectionId: string; onDone: () => void }) {
  const [method, setMethod] = useState(DISPOSAL_METHODS[0]);
  const [facilityName, setFacilityName] = useState("");
  const [certificateRef, setCertificateRef] = useState("");
  const [notes, setNotes] = useState("");

  const verify = useMutation({
    mutationFn: () =>
      api.post<CollectionRequest>(`/collections/${collectionId}/verify-outcome`, {
        method,
        facilityName,
        certificateRef: certificateRef || null,
        notes: notes || null,
      }),
    onSuccess: () => {
      toast.success("Final disposal outcome verified");
      onDone();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Verify final disposal outcome</CardTitle>
        <CardDescription>Only record an outcome supported by the authorised facility's confirmation and documentation.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Handling method" htmlFor="outcome-method">
            <Select id="outcome-method" value={method} onChange={(event) => setMethod(event.target.value)}>
              {DISPOSAL_METHODS.map((option) => (
                <option key={option} value={option}>
                  {DISPOSAL_METHOD_LABELS[option]}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField label="Authorised facility" htmlFor="outcome-facility">
            <Input id="outcome-facility" value={facilityName} onChange={(event) => setFacilityName(event.target.value)} placeholder="Facility name" />
          </FormField>
          <FormField label="Certificate reference" htmlFor="outcome-cert" optional>
            <Input id="outcome-cert" value={certificateRef} onChange={(event) => setCertificateRef(event.target.value)} placeholder="e.g. CBWTF-2026-0042" />
          </FormField>
          <FormField label="Notes" htmlFor="outcome-notes" optional>
            <Input id="outcome-notes" value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Verification notes" />
          </FormField>
        </div>
        <Button
          onClick={() => (facilityName.trim() ? verify.mutate() : toast.error("Enter the facility name"))}
          disabled={verify.isPending}
        >
          <ShieldCheck /> {verify.isPending ? "Verifying…" : "Verify outcome"}
        </Button>
      </CardContent>
    </Card>
  );
}
