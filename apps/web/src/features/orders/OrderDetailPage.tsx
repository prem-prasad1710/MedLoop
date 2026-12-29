import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  MapPin,
  Package,
  Receipt,
  Store,
  Truck,
  Upload,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Callout, DemoBadge } from "@/components/ui/callout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FormField } from "@/components/ui/label";
import { Input, Select } from "@/components/ui/input";
import { ErrorState, LoadingList } from "@/components/ui/query-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDateTime, formatFileSize, formatINR } from "@/lib/date";
import { PRESCRIPTION_STATUS_META } from "@/lib/format";
import type { Order, Prescription } from "@/types/api";

function newKey() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `pay-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function OrderDetailPage() {
  const { id = "" } = useParams();
  const { user, hasRole } = useAuth();
  const queryClient = useQueryClient();
  const [payOpen, setPayOpen] = useState(false);
  const [payMethod, setPayMethod] = useState("UPI");
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const payKey = useRef(newKey());
  const fileInputRef = useRef<HTMLInputElement>(null);

  const order = useQuery({
    queryKey: ["order", id],
    queryFn: () => api.get<Order>(`/orders/${id}`),
    enabled: !!id,
  });

  const prescription = useQuery({
    queryKey: ["prescription", order.data?.prescriptionId],
    queryFn: () => api.get<Prescription>(`/prescriptions/${order.data!.prescriptionId}`),
    enabled: !!order.data?.prescriptionId,
  });

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: ["order", id] });
    queryClient.invalidateQueries({ queryKey: ["orders"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    queryClient.invalidateQueries({ queryKey: ["prescriptions"] });
  }

  const pay = useMutation({
    mutationFn: () => api.post<Order>(`/orders/${id}/pay`, { method: payMethod, idempotencyKey: payKey.current }),
    onSuccess: (updated) => {
      toast.success(updated.status === "PAID" ? "Payment successful (demo provider)" : "Payment processed");
      setPayOpen(false);
      invalidate();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const cancel = useMutation({
    mutationFn: () => api.post<Order>(`/orders/${id}/cancel`),
    onSuccess: () => {
      toast.success("Order cancelled");
      setConfirmCancel(false);
      invalidate();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const uploadPrescription = useMutation({
    mutationFn: async () => {
      if (!file) throw new Error("Choose a prescription file first");
      const formData = new FormData();
      formData.append("file", file);
      return api.upload<Prescription>("/prescriptions", formData, { orderId: id });
    },
    onSuccess: () => {
      toast.success("Prescription uploaded — waiting for pharmacist review");
      setFile(null);
      setActionError(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      invalidate();
      queryClient.invalidateQueries({ queryKey: ["prescriptions"] });
    },
    onError: (error) => {
      const message = errorMessage(error);
      setActionError(message);
      toast.error(message);
    },
  });

  const pharmacyStatus = useMutation({
    mutationFn: (status: "PROCESSING" | "DISPATCHED") => api.post<Order>(`/orders/${id}/status`, { status }),
    onSuccess: (updated) => {
      toast.success(updated.status === "DISPATCHED" ? "Order dispatched" : "Order marked as processing");
      invalidate();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  async function viewPrescription(prescriptionId: string) {
    try {
      const blob = await api.blob(`/prescriptions/${prescriptionId}/file`);
      const url = URL.createObjectURL(blob);
      window.open(url, "_blank", "noopener,noreferrer");
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  if (order.isLoading) return <LoadingList rows={5} />;
  if (order.isError || !order.data) {
    return (
      <div className="space-y-4">
        <ErrorState error={order.error ?? new Error("Order not found")} onRetry={() => order.refetch()} />
        <Button asChild variant="outline">
          <Link to="/app/orders">
            <ArrowLeft /> Back to orders
          </Link>
        </Button>
      </div>
    );
  }

  const o = order.data;
  const isOwner = user?.id === o.consumerId;
  const isPharmacySide = hasRole("PHARMACY_PARTNER");
  const requiresRx = o.items.some((item) => item.prescriptionRequired);
  const canPay = isOwner && (o.status === "AWAITING_PAYMENT" || o.status === "PAYMENT_FAILED");
  const canCancel = isOwner && ["AWAITING_PRESCRIPTION_REVIEW", "CLARIFICATION_REQUIRED", "AWAITING_PAYMENT", "PAYMENT_FAILED", "PAID", "PROCESSING"].includes(o.status);
  const canUploadRx = isOwner && requiresRx && (o.status === "AWAITING_PRESCRIPTION_REVIEW" || o.status === "CLARIFICATION_REQUIRED");
  const rxMeta = o.prescriptionStatus ? PRESCRIPTION_STATUS_META[o.prescriptionStatus as keyof typeof PRESCRIPTION_STATUS_META] : null;
  const pickup = o.deliveryOption === "PICKUP";

  return (
    <div className="space-y-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link to={isOwner ? "/app/orders" : "/app/partner/pharmacy"}>
          <ArrowLeft /> Back to orders
        </Link>
      </Button>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight sm:text-[28px]">Order {o.orderNumber}</h1>
            <StatusBadge kind="order" status={o.status} />
            {o.demo && <DemoBadge />}
          </div>
          <p className="text-sm text-muted-foreground">
            Placed {formatDateTime(o.placedAt)} with {o.pharmacyName}
          </p>
        </div>
        {canCancel && (
          <Button variant="outline" className="text-destructive hover:bg-destructive-soft [&_svg]:text-destructive" onClick={() => setConfirmCancel(true)}>
            <XCircle /> Cancel order
          </Button>
        )}
      </div>

      {o.status === "AWAITING_PRESCRIPTION_REVIEW" && (
        <Callout tone="warning" title="Waiting for a registered pharmacist">
          {requiresRx
            ? "Your prescription is reviewed by a registered pharmacist at the pharmacy before payment. Payment opens once it is approved."
            : "This order is awaiting review."}
        </Callout>
      )}
      {o.status === "CLARIFICATION_REQUIRED" && (
        <Callout tone="warning" title="The pharmacist needs a clearer prescription">
          {prescription.data?.review?.notes ?? "Please upload a clearer copy of your prescription."}
        </Callout>
      )}
      {o.status === "REJECTED" && (
        <Callout tone="danger" title="Prescription rejected">
          {prescription.data?.review?.notes ?? "The pharmacist could not approve this prescription."} You can place a new order with a valid prescription.
        </Callout>
      )}
      {o.status === "PAYMENT_FAILED" && (
        <Callout tone="danger" title="Payment failed">
          The demo payment provider reported a failed attempt. You can try again — no money was charged.
        </Callout>
      )}
      {o.status === "CANCELLED" && (
        <Callout tone="info" title="Order cancelled">
          {o.payment?.status === "REFUNDED" ? "Your demo payment was marked as refunded to the original payment method." : "No payment was taken for this order."}
        </Callout>
      )}
      {o.payment?.status === "SUCCESS" && o.status !== "CANCELLED" && (
        <Callout tone="success" title="Payment received">
          Paid {formatINR(o.total)} via {o.payment.method} using the demo payment provider. No real money moves in this environment.
        </Callout>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="space-y-5">
          {/* Items */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Package className="size-4 text-primary" /> Items
              </CardTitle>
              <CardDescription>{o.pharmacyName}</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="divide-y divide-border">
                {o.items.map((item) => (
                  <li key={item.productId} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                    <div>
                      <p className="text-sm font-medium">{item.name}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {[item.strength, item.dosageForm, item.brand].filter(Boolean).join(" · ")} · {formatINR(item.unitPrice)} × {item.quantity}
                        {item.prescriptionRequired ? " · Prescription required" : ""}
                      </p>
                    </div>
                    <span className="tabular text-sm font-semibold">{formatINR(item.lineTotal)}</span>
                  </li>
                ))}
              </ul>
              <dl className="mt-3 space-y-1.5 border-t border-border pt-3 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Subtotal</dt>
                  <dd className="tabular">{formatINR(o.subtotal)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Delivery ({o.deliveryOption.toLowerCase()})</dt>
                  <dd className="tabular">{o.deliveryFee > 0 ? formatINR(o.deliveryFee) : "Free"}</dd>
                </div>
                {o.discount > 0 && (
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">Discount</dt>
                    <dd className="tabular">−{formatINR(o.discount)}</dd>
                  </div>
                )}
                <div className="flex justify-between border-t border-border pt-2 text-base font-semibold">
                  <dt>Total</dt>
                  <dd className="tabular">{formatINR(o.total)}</dd>
                </div>
              </dl>
            </CardContent>
          </Card>

          {/* Prescription */}
          {(requiresRx || o.prescriptionId) && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="size-4 text-primary" /> Prescription
                </CardTitle>
                <CardDescription>Stored privately. Only you, the pharmacy's reviewing pharmacist and admins can access it.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm text-muted-foreground">Status:</span>
                  {rxMeta ? (
                    <StatusBadge kind="prescription" status={o.prescriptionStatus!} />
                  ) : (
                    <span className="text-sm font-medium">Not uploaded yet</span>
                  )}
                </div>
                {prescription.data && (
                  <div className="rounded-xl border border-border bg-background/50 p-3.5 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-medium">{prescription.data.fileName}</p>
                      <span className="text-xs text-muted-foreground">{formatFileSize(prescription.data.size)}</span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">Uploaded {formatDateTime(prescription.data.createdAt)}</p>
                    {prescription.data.review && (
                      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                        Reviewed by {prescription.data.review.pharmacistName} on {formatDateTime(prescription.data.review.reviewedAt)}
                        {prescription.data.review.notes ? ` — “${prescription.data.review.notes}”` : ""}
                      </p>
                    )}
                    <Button variant="outline" size="sm" className="mt-3" onClick={() => viewPrescription(prescription.data!.id)}>
                      View prescription
                    </Button>
                  </div>
                )}
                {canUploadRx && (
                  <div className="space-y-3 rounded-xl border border-dashed border-border p-4">
                    <p className="text-sm font-medium">{o.status === "CLARIFICATION_REQUIRED" ? "Upload a clearer prescription" : "Upload your prescription"}</p>
                    <Input
                      ref={fileInputRef}
                      type="file"
                      accept="application/pdf,image/jpeg,image/png"
                      aria-label="Choose prescription file"
                      onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                    />
                    <p className="text-xs text-muted-foreground">PDF, JPG or PNG up to 10 MB.</p>
                    {actionError && <Callout tone="danger">{actionError}</Callout>}
                    <Button onClick={() => (file ? uploadPrescription.mutate() : toast.error("Choose a prescription file first"))} disabled={uploadPrescription.isPending}>
                      <Upload /> {uploadPrescription.isPending ? "Uploading…" : "Upload prescription"}
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Timeline */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="size-4 text-primary" /> Order timeline
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ol className="space-y-0">
                {o.timeline.map((entry, index) => {
                  const last = index === o.timeline.length - 1;
                  return (
                    <li key={`${entry.at}-${index}`} className="relative flex gap-3 pb-4 last:pb-0">
                      {!last && <span className="absolute left-[13px] top-7 h-[calc(100%-22px)] w-px bg-border" aria-hidden="true" />}
                      <span className="relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
                        <CheckCircle2 className="size-3.5" />
                      </span>
                      <div className="min-w-0 pt-0.5">
                        <p className="text-sm font-medium leading-snug">{entry.label}</p>
                        {entry.note && <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{entry.note}</p>}
                        <p className="mt-1 text-[11px] text-muted-foreground/80">{formatDateTime(entry.at)}</p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-5">
          {/* Actions */}
          {canPay && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-[15px]">
                  <CreditCard className="size-4 text-primary" /> Complete payment
                </CardTitle>
                <CardDescription>Amount due: <span className="tabular font-semibold text-foreground">{formatINR(o.total)}</span></CardDescription>
              </CardHeader>
              <CardContent>
                {requiresRx && o.prescriptionStatus !== "APPROVED" && (
                  <p className="mb-3 text-xs leading-relaxed text-muted-foreground">Payment unlocks after the pharmacist approves your prescription.</p>
                )}
                <Button
                  size="lg"
                  className="w-full"
                  onClick={() => {
                    payKey.current = newKey();
                    setPayOpen(true);
                  }}
                >
                  <CreditCard /> Pay {formatINR(o.total)}
                </Button>
              </CardContent>
            </Card>
          )}

          {isPharmacySide && (o.status === "PAID" || o.status === "PROCESSING") && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-[15px]">
                  <Store className="size-4 text-primary" /> Pharmacy actions
                </CardTitle>
                <CardDescription>
                  {o.status === "PAID" ? "Start preparing the order once stock is confirmed." : pickup ? "Mark the order ready for pickup." : "Hand the order to the delivery partner."}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {o.status === "PAID" && (
                  <Button className="w-full" onClick={() => pharmacyStatus.mutate("PROCESSING")} disabled={pharmacyStatus.isPending}>
                    Start preparing order
                  </Button>
                )}
                {o.status === "PROCESSING" && (
                  <Button className="w-full" onClick={() => pharmacyStatus.mutate("DISPATCHED")} disabled={pharmacyStatus.isPending}>
                    <Truck /> {pickup ? "Mark ready for pickup" : "Dispatch order"}
                  </Button>
                )}
              </CardContent>
            </Card>
          )}

          {/* Payment summary */}
          {o.payment && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-[15px]">
                  <Receipt className="size-4 text-primary" /> Payment
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <Row label="Status" value={o.payment.status} />
                <Row label="Method" value={o.payment.method ?? "—"} />
                <Row label="Amount" value={formatINR(o.total)} />
                <Row label="Payment reference" value={o.payment.paymentId} />
                {o.payment.paidAt && <Row label="Paid at" value={formatDateTime(o.payment.paidAt)} />}
              </CardContent>
            </Card>
          )}

          {/* Delivery */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-[15px]">
                <Truck className="size-4 text-primary" /> {pickup ? "Pickup" : "Delivery"}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {o.delivery ? (
                <div className="space-y-1.5">
                  <p className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-muted-foreground">Partner</span>
                    <span className="font-medium">{o.delivery.partnerName}</span>
                  </p>
                  <Row label="Status" value={o.delivery.status.replaceAll("_", " ").toLowerCase()} />
                  {o.delivery.proof && <Row label="Handover proof" value={o.delivery.proof} />}
                </div>
              ) : (
                <p className="text-muted-foreground">
                  {pickup
                    ? o.status === "DISPATCHED"
                      ? "Ready for pickup at the pharmacy. Bring your order number."
                      : "Collect from the pharmacy once the order is ready."
                    : o.status === "DISPATCHED"
                      ? "Awaiting dispatch to a verified delivery partner."
                      : "A delivery partner will be assigned when the pharmacy dispatches the order."}
                </p>
              )}
              <div className="flex items-start gap-2 border-t border-border pt-3 text-muted-foreground">
                <MapPin className="mt-0.5 size-4 shrink-0" />
                <span>
                  {o.deliveryAddress.fullName}, {[o.deliveryAddress.line1, o.deliveryAddress.line2, o.deliveryAddress.city, `${o.deliveryAddress.state} ${o.deliveryAddress.pincode}`].filter(Boolean).join(", ")}
                </span>
              </div>
            </CardContent>
          </Card>

          {o.status === "DISPATCHED" && !pickup && !o.delivery && (
            <Callout tone="warning" title="Waiting for dispatch">
              No verified delivery partner is available right now. Operations will arrange manual dispatch.
            </Callout>
          )}
        </div>
      </div>

      {/* Pay dialog */}
      <Dialog
        open={payOpen}
        onOpenChange={(open) => {
          setPayOpen(open);
          if (open) payKey.current = newKey();
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Pay for order {o.orderNumber}</DialogTitle>
            <DialogDescription>
              Amount due <span className="tabular font-semibold text-foreground">{formatINR(o.total)}</span>. This uses the demo payment provider — no real money is charged.
            </DialogDescription>
          </DialogHeader>
          <FormField label="Payment method" htmlFor="pay-method">
            <Select id="pay-method" value={payMethod} onChange={(event) => setPayMethod(event.target.value)}>
              <option value="UPI">UPI</option>
              <option value="CARD">Card</option>
              <option value="NETBANKING">Net banking</option>
            </Select>
          </FormField>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPayOpen(false)}>Cancel</Button>
            <Button onClick={() => pay.mutate()} disabled={pay.isPending}>
              <CreditCard /> {pay.isPending ? "Processing…" : `Pay ${formatINR(o.total)}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmCancel}
        onOpenChange={setConfirmCancel}
        title="Cancel this order?"
        description={
          o.payment?.status === "SUCCESS"
            ? "Your demo payment will be marked as refunded and the reserved stock returns to the pharmacy."
            : "The reserved stock will return to the pharmacy. You can order again at any time."
        }
        confirmLabel="Cancel order"
        cancelLabel="Keep order"
        destructive
        loading={cancel.isPending}
        onConfirm={() => cancel.mutate()}
      />
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <p className="flex items-start justify-between gap-3">
      <span className="text-muted-foreground">{label}</span>
      <span className="break-all text-right font-medium">{value}</span>
    </p>
  );
}
