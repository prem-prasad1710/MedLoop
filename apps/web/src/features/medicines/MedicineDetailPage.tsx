import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Factory,
  FileText,
  FlaskConical,
  History,
  Package,
  Pencil,
  Recycle,
  ShieldCheck,
  Trash2,
  User,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Callout, DemoBadge } from "@/components/ui/callout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ErrorState, LoadingList } from "@/components/ui/query-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { api, errorMessage } from "@/lib/api";
import { formatDate, formatDateTime, formatMonthYear, formatRelativeDays } from "@/lib/date";
import { CATEGORY_LABELS, EXPIRY_META } from "@/lib/format";
import { useHouseholds } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import type { Medicine, Passport } from "@/types/api";

const EVENT_ICONS: Record<string, typeof CheckCircle2> = {
  ADDED: Package,
  DETAILS_CONFIRMED: CheckCircle2,
  EXPIRY_REMINDER_SENT: CalendarClock,
  COLLECTION_REQUESTED: ClipboardList,
  HANDOVER_VERIFIED: ShieldCheck,
  OUTCOME_RECORDED: Recycle,
  REMOVED: Trash2,
};

export function MedicineDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [confirmRemove, setConfirmRemove] = useState(false);

  const medicine = useQuery({
    queryKey: ["medicine", id],
    queryFn: () => api.get<Medicine>(`/medicines/${id}`),
    enabled: !!id,
  });
  const passport = useQuery({
    queryKey: ["medicine", id, "passport"],
    queryFn: () => api.get<Passport>(`/medicines/${id}/passport`),
    enabled: !!id,
  });
  const households = useHouseholds();
  const household = households.data?.find((h) => h.id === medicine.data?.householdId);
  const canWrite = !!household && household.myRole !== "VIEWER";

  const remove = useMutation({
    mutationFn: () => api.delete(`/medicines/${id}`),
    onSuccess: () => {
      toast.success("Medicine removed from the cabinet");
      queryClient.invalidateQueries({ queryKey: ["medicines"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["expiry-summary"] });
      navigate("/app/medicines");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  if (medicine.isLoading) {
    return (
      <div className="mx-auto max-w-4xl">
        <LoadingList rows={4} />
      </div>
    );
  }
  if (medicine.isError || !medicine.data) {
    return (
      <div className="mx-auto max-w-4xl space-y-4">
        <ErrorState error={medicine.error ?? new Error("Medicine not found")} onRetry={() => medicine.refetch()} />
        <Button asChild variant="outline">
          <Link to="/app/medicines">
            <ArrowLeft /> Back to cabinet
          </Link>
        </Button>
      </div>
    );
  }

  const m = medicine.data;
  const meta = EXPIRY_META[m.expiryStatus];

  return (
    <div className="space-y-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link to="/app/medicines">
          <ArrowLeft /> Back to cabinet
        </Link>
      </Button>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight sm:text-[28px]">{m.name}</h1>
            <StatusBadge kind="expiry" status={m.expiryStatus} />
            {m.demo && <DemoBadge />}
          </div>
          <p className="text-sm text-muted-foreground">
            {[m.strength, m.dosageForm, m.brand, m.manufacturer].filter(Boolean).join(" · ") || "No strength or brand recorded"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {!m.handedOver && canWrite && (
            <>
              <Button asChild variant="outline">
                <Link to={`/app/medicines/${m.id}/edit`}>
                  <Pencil /> Edit
                </Link>
              </Button>
              <Button variant="outline" className="text-destructive hover:bg-destructive-soft [&_svg]:text-destructive" onClick={() => setConfirmRemove(true)}>
                <Trash2 /> Remove
              </Button>
            </>
          )}
          {!m.handedOver && (
            <Button asChild>
              <Link to={`/app/collection?medicineId=${m.id}`}>
                <Recycle /> Request safe collection
              </Link>
            </Button>
          )}
        </div>
      </div>

      <Callout
        tone={m.expiryStatus === "EXPIRED" ? "danger" : m.expiryStatus === "EXPIRING_SOON" ? "warning" : m.expiryStatus === "UNKNOWN" ? "info" : "success"}
        title={meta.label}
      >
        {meta.helper}
        {m.expiryDate && m.daysToExpiry !== null && (
          <span className="block font-medium">
            Recorded expiry: {formatMonthYear(m.expiryDate)} ({formatRelativeDays(m.daysToExpiry)})
          </span>
        )}
      </Callout>

      {m.handedOver && (
        <Callout tone="info" title="Handed over for safe collection">
          This medicine is no longer in your cabinet. It is in the authorised collection pathway — check{" "}
          <Link to="/app/collections" className="font-medium text-primary underline underline-offset-2">Collection Tracking</Link>{" "}
          for handover and disposal verification status.
        </Callout>
      )}

      <div className="grid gap-5 lg:grid-cols-[1.05fr_0.95fr]">
        <Card>
          <CardHeader>
            <CardTitle>Recorded details</CardTitle>
            <CardDescription>Information you confirmed for this medicine.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-0">
            <DetailRow icon={Package} label="Quantity">
              {m.quantity} {m.unit}
            </DetailRow>
            <DetailRow icon={FlaskConical} label="Category">
              {CATEGORY_LABELS[m.category]}
            </DetailRow>
            <DetailRow icon={CalendarClock} label="Expiry date">
              {m.expiryDate ? formatMonthYear(m.expiryDate) : "Not recorded"}
            </DetailRow>
            <DetailRow icon={CalendarClock} label="Manufacturing date">
              {m.manufacturingDate ? formatMonthYear(m.manufacturingDate) : "Not recorded"}
            </DetailRow>
            <DetailRow icon={Factory} label="Batch number">
              {m.batchNumber ?? "Not recorded"}
            </DetailRow>
            <DetailRow icon={FileText} label="Prescription required">
              {m.prescriptionRequired === null ? "Not sure" : m.prescriptionRequired ? "Yes" : "No"}
            </DetailRow>
            <DetailRow icon={User} label="Belongs to">
              {m.assignedMemberName ?? "Shared / unassigned"}
            </DetailRow>
            <DetailRow icon={ShieldCheck} label="Storage notes" last>
              {m.storageNotes ?? "Not recorded"}
            </DetailRow>
            {m.notes && (
              <div className="mt-4 rounded-xl bg-secondary/60 p-3.5 text-sm leading-relaxed text-muted-foreground">
                <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">Household notes</p>
                {m.notes}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <History className="size-4 text-primary" /> Medicine lifecycle passport
            </CardTitle>
            <CardDescription>A household record of this medicine's journey — not a guarantee of authenticity or safety.</CardDescription>
          </CardHeader>
          <CardContent>
            {passport.isLoading && <LoadingList rows={3} />}
            {passport.isError && <ErrorState error={passport.error} onRetry={() => passport.refetch()} />}
            {passport.data && (
              <ol className="space-y-0">
                {passport.data.events.map((event, index) => {
                  const Icon = EVENT_ICONS[event.type] ?? CheckCircle2;
                  const last = index === passport.data!.events.length - 1;
                  return (
                    <li key={event.id} className="relative flex gap-3.5 pb-5 last:pb-0">
                      {!last && <span className="absolute left-[15px] top-8 h-[calc(100%-28px)] w-px bg-border" aria-hidden="true" />}
                      <span className="relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
                        <Icon className="size-4" />
                      </span>
                      <div className="min-w-0 pt-0.5">
                        <p className="text-sm font-medium leading-snug">{event.label}</p>
                        {event.detail && <p className="mt-0.5 break-words text-xs leading-relaxed text-muted-foreground">{event.detail}</p>}
                        <p className="mt-1 text-[11px] text-muted-foreground/80">
                          {formatDateTime(event.occurredAt)}
                          {event.actorRole ? ` · ${event.actorRole.toLowerCase()}` : ""}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
            <p className="mt-4 border-t border-border pt-3 text-[11px] text-muted-foreground/80">Record created {formatDate(m.createdAt)}</p>
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={confirmRemove}
        onOpenChange={setConfirmRemove}
        title="Remove this medicine from the cabinet?"
        description={
          <>
            <span className="font-medium text-foreground">{m.name}</span> will be removed from your household cabinet and will no longer receive expiry reminders. Its lifecycle passport history is kept for audit purposes.
          </>
        }
        confirmLabel="Remove medicine"
        destructive
        loading={remove.isPending}
        onConfirm={() => remove.mutate()}
      />
    </div>
  );
}

function DetailRow({
  icon: Icon,
  label,
  children,
  last,
}: {
  icon: typeof Package;
  label: string;
  children: React.ReactNode;
  last?: boolean;
}) {
  return (
    <div className={cn("flex items-start justify-between gap-4 py-2.5 text-sm", !last && "border-b border-border")}>
      <span className="flex items-center gap-2 text-muted-foreground">
        <Icon className="size-4 shrink-0" /> {label}
      </span>
      <span className="text-right font-medium">{children}</span>
    </div>
  );
}
