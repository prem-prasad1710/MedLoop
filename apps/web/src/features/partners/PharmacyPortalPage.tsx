import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { z } from "zod";
import { ArrowRight, BadgeCheck, ClipboardList, FileText, Package, Plus, ShieldAlert, Store } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Callout, DemoBadge } from "@/components/ui/callout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { FormField } from "@/components/ui/label";
import { Input, Select, Textarea } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState, LoadingList } from "@/components/ui/query-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDateTime, formatINR } from "@/lib/date";
import { CATEGORY_LABELS, MEDICINE_CATEGORIES, PRESCRIPTION_STATUS_META } from "@/lib/format";
import { MEDICINE_CATEGORY_VALUES } from "@/features/medicines/medicine-form";
import type { Order, PageResponse, Pharmacy, PharmacyProduct, Prescription, PrescriptionStatus } from "@/types/api";
import { cn } from "@/lib/utils";

const REJECTION_TONE: Record<string, "warning" | "danger"> = { PENDING: "warning", REJECTED: "danger", SUSPENDED: "danger" };

const productSchema = z.object({
  name: z.string().trim().min(1, "Product name is required").max(120),
  brand: z.string().trim().max(80).optional(),
  manufacturer: z.string().trim().max(120).optional(),
  strength: z.string().trim().max(40).optional(),
  dosageForm: z.string().trim().max(40).optional(),
  category: z.enum(MEDICINE_CATEGORY_VALUES),
  prescriptionRequired: z.enum(["no", "yes"]),
  price: z.coerce.number({ invalid_type_error: "Enter a price" }).min(0.01, "Price must be greater than zero").max(100000),
  mrp: z.coerce.number().min(0, "MRP cannot be negative").max(100000).optional(),
  stock: z.coerce.number({ invalid_type_error: "Enter stock" }).int().min(0, "Stock cannot be negative").max(100000),
});

type ProductValues = z.infer<typeof productSchema>;

export function PharmacyPortalPage() {
  const { hasRole, user } = useAuth();
  const queryClient = useQueryClient();
  const isPharmacist = hasRole("PHARMACIST");
  const [addOpen, setAddOpen] = useState(false);
  const [reviewing, setReviewing] = useState<Prescription | null>(null);
  const [decision, setDecision] = useState<PrescriptionStatus>("APPROVED");
  const [reviewNotes, setReviewNotes] = useState("");

  const pharmacy = useQuery({ queryKey: ["partner-pharmacy"], queryFn: () => api.get<Pharmacy>("/pharmacies/me") });
  const products = useQuery({ queryKey: ["partner-products"], queryFn: () => api.get<PharmacyProduct[]>("/pharmacies/me/products") });
  const orders = useQuery({ queryKey: ["partner-orders"], queryFn: () => api.get<PageResponse<Order>>("/orders", { size: 30 }) });
  const prescriptions = useQuery({ queryKey: ["prescriptions"], queryFn: () => api.get<Prescription[]>("/prescriptions") });

  const productForm = useForm<ProductValues>({
    resolver: zodResolver(productSchema),
    defaultValues: { name: "", brand: "", manufacturer: "", strength: "", dosageForm: "", category: "ANALGESIC", prescriptionRequired: "no", price: 0, mrp: 0, stock: 0 },
  });

  function invalidateAll() {
    queryClient.invalidateQueries({ queryKey: ["partner-orders"] });
    queryClient.invalidateQueries({ queryKey: ["partner-products"] });
    queryClient.invalidateQueries({ queryKey: ["prescriptions"] });
    queryClient.invalidateQueries({ queryKey: ["orders"] });
  }

  const addProduct = useMutation({
    mutationFn: (values: ProductValues) =>
      api.post<PharmacyProduct>("/pharmacies/me/products", {
        name: values.name.trim(),
        brand: values.brand?.trim() || null,
        manufacturer: values.manufacturer?.trim() || null,
        strength: values.strength?.trim() || null,
        dosageForm: values.dosageForm?.trim() || null,
        category: values.category,
        prescriptionRequired: values.prescriptionRequired === "yes",
        price: values.price,
        mrp: values.mrp ?? values.price,
        stock: values.stock,
        active: true,
      }),
    onSuccess: () => {
      toast.success("Product added to your catalogue");
      setAddOpen(false);
      productForm.reset();
      queryClient.invalidateQueries({ queryKey: ["partner-products"] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const updateStock = useMutation({
    mutationFn: ({ id, stock, active }: { id: string; stock: number; active: boolean }) =>
      api.patch<PharmacyProduct>(`/pharmacies/me/products/${id}/stock`, { stock, active }),
    onSuccess: () => {
      toast.success("Stock updated");
      queryClient.invalidateQueries({ queryKey: ["partner-products"] });
      queryClient.invalidateQueries({ queryKey: ["product-search"] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const orderStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: "PROCESSING" | "DISPATCHED" }) => api.post<Order>(`/orders/${id}/status`, { status }),
    onSuccess: (updated) => {
      toast.success(updated.status === "DISPATCHED" ? "Order dispatched" : "Order marked as processing");
      invalidateAll();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const review = useMutation({
    mutationFn: () => {
      if (!reviewing) throw new Error("No prescription selected");
      return api.post<Prescription>(`/prescriptions/${reviewing.id}/review`, { decision, notes: reviewNotes || null });
    },
    onSuccess: () => {
      toast.success("Prescription review recorded");
      setReviewing(null);
      setReviewNotes("");
      invalidateAll();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  async function viewFile(prescriptionId: string) {
    try {
      const blob = await api.blob(`/prescriptions/${prescriptionId}/file`);
      const url = URL.createObjectURL(blob);
      window.open(url, "_blank", "noopener,noreferrer");
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  if (pharmacy.isLoading) return <LoadingList rows={4} />;
  if (pharmacy.isError || !pharmacy.data) {
    return (
      <div className="space-y-4">
        <ErrorState error={pharmacy.error ?? new Error("No pharmacy profile linked to this account")} onRetry={() => pharmacy.refetch()} />
        <Callout tone="info">Pharmacy partner accounts are linked to a pharmacy profile by MedLoop operations after verification.</Callout>
      </div>
    );
  }

  const p = pharmacy.data;
  const canSell = p.verificationStatus === "VERIFIED";
  const pharmacyOrders = orders.data?.content.filter((o) => o.pharmacyId === p.id) ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pharmacy portal"
        description={`Manage ${p.name}, its catalogue, orders and prescription reviews.`}
        actions={
          canSell ? (
            <Button onClick={() => setAddOpen(true)}>
              <Plus /> Add product
            </Button>
          ) : undefined
        }
      />

      <Card>
        <CardContent className="flex flex-wrap items-start justify-between gap-3 p-5">
          <div className="space-y-1.5">
            <p className="flex flex-wrap items-center gap-2 text-lg font-semibold">
              {p.name} {p.demo && <DemoBadge />}
            </p>
            <p className="text-sm text-muted-foreground">
              {p.addressLine}, {p.city}, {p.state} {p.pincode}
            </p>
            <p className="text-xs text-muted-foreground">
              Licence {p.licenceNumber} · {p.licenceType} · expires {p.licenceExpiry ?? "—"}
            </p>
          </div>
          <div className="flex flex-col items-end gap-2">
            <StatusBadge kind="verification" status={p.verificationStatus} />
            {p.licenceVerifiedUntil && <span className="text-xs text-muted-foreground">Verified until {p.licenceVerifiedUntil}</span>}
          </div>
        </CardContent>
      </Card>

      {!canSell && (
        <Callout
          tone={REJECTION_TONE[p.verificationStatus] ?? "warning"}
          title={
            p.verificationStatus === "PENDING"
              ? "Your pharmacy is pending verification"
              : p.verificationStatus === "SUSPENDED"
                ? "Your pharmacy is suspended"
                : "Your pharmacy application was rejected"
          }
        >
          {p.verificationStatus === "PENDING"
            ? "A MedLoop operations admin must verify your licence before your pharmacy appears publicly or can receive orders. You can prepare your catalogue in the meantime — it stays hidden until verification."
            : p.rejectionReason ?? "Contact MedLoop operations for details."}
          {p.verificationStatus === "SUSPENDED" && " New orders are blocked and your listing is hidden while suspended."}
        </Callout>
      )}

      {!isPharmacist && (
        <Callout tone="info" title="Prescription review requires a registered pharmacist">
          Your account does not carry the registered pharmacist role, so prescription approvals are read-only here. Ask MedLoop operations to link a pharmacist to your pharmacy.
        </Callout>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Orders */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Package className="size-4 text-primary" /> Orders
            </CardTitle>
            <CardDescription>Paid orders waiting to be prepared and dispatched.</CardDescription>
          </CardHeader>
          <CardContent>
            {orders.isLoading && <LoadingList rows={3} />}
            {orders.isError && <ErrorState error={orders.error} onRetry={() => orders.refetch()} />}
            {orders.data && pharmacyOrders.length === 0 && <EmptyState icon={Package} title="No orders yet" description="Orders placed by customers will appear here." className="border-0" />}
            <ul className="space-y-2.5">
              {pharmacyOrders.map((order) => (
                <li key={order.id} className="rounded-xl border border-border bg-background/50 p-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="flex items-center gap-2 text-sm font-semibold">
                        {order.orderNumber} {order.demo && <DemoBadge />}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {order.items.map((item) => `${item.name} × ${item.quantity}`).join(", ")}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {formatDateTime(order.placedAt)} · {formatINR(order.total)} · {order.deliveryOption.toLowerCase()}
                      </p>
                    </div>
                    <StatusBadge kind="order" status={order.status} />
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {order.status === "PAID" && (
                      <Button size="sm" onClick={() => orderStatus.mutate({ id: order.id, status: "PROCESSING" })} disabled={orderStatus.isPending}>
                        Start preparing
                      </Button>
                    )}
                    {order.status === "PROCESSING" && (
                      <Button size="sm" onClick={() => orderStatus.mutate({ id: order.id, status: "DISPATCHED" })} disabled={orderStatus.isPending}>
                        {order.deliveryOption === "PICKUP" ? "Mark ready for pickup" : "Dispatch order"}
                      </Button>
                    )}
                    <Button asChild size="sm" variant="outline">
                      <Link to={`/app/orders/${order.id}`}>
                        Open <ArrowRight />
                      </Link>
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        {/* Prescriptions */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ClipboardList className="size-4 text-primary" /> Prescription review queue
            </CardTitle>
            <CardDescription>
              {isPharmacist ? "Review prescriptions for orders placed with your pharmacy." : "Prescriptions for your pharmacy's orders (read-only for non-pharmacist accounts)."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {prescriptions.isLoading && <LoadingList rows={3} />}
            {prescriptions.isError && <ErrorState error={prescriptions.error} onRetry={() => prescriptions.refetch()} />}
            {prescriptions.data && prescriptions.data.length === 0 && (
              <EmptyState icon={FileText} title="No prescriptions to review" description="Prescriptions uploaded for your pharmacy's orders will appear here." className="border-0" />
            )}
            <ul className="space-y-2.5">
              {prescriptions.data?.map((rx) => {
                const meta = PRESCRIPTION_STATUS_META[rx.status];
                const pending = rx.status === "UPLOADED" || rx.status === "CLARIFICATION_REQUESTED";
                return (
                  <li key={rx.id} className="rounded-xl border border-border bg-background/50 p-3.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="flex items-center gap-2 text-sm font-semibold">
                          <FileText className="size-4 text-muted-foreground" /> {rx.fileName}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">Uploaded {formatDateTime(rx.createdAt)}</p>
                      </div>
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                    </div>
                    {rx.review && (
                      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                        {rx.review.pharmacistName}: {rx.review.decision.replaceAll("_", " ").toLowerCase()}
                        {rx.review.notes ? ` — “${rx.review.notes}”` : ""}
                      </p>
                    )}
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button size="sm" variant="outline" onClick={() => viewFile(rx.id)}>
                        View file
                      </Button>
                      {rx.orderId && (
                        <Button asChild size="sm" variant="ghost">
                          <Link to={`/app/orders/${rx.orderId}`}>Open order</Link>
                        </Button>
                      )}
                      {isPharmacist && pending && (
                        <Button
                          size="sm"
                          onClick={() => {
                            setReviewing(rx);
                            setDecision("APPROVED");
                            setReviewNotes("");
                          }}
                        >
                          Review
                        </Button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      </div>

      {/* Catalogue */}
      <Card>
        <CardHeader className="flex-row items-start justify-between gap-2 space-y-0">
          <div className="space-y-1.5">
            <CardTitle className="flex items-center gap-2">
              <Store className="size-4 text-primary" /> Catalogue
            </CardTitle>
            <CardDescription>{canSell ? "Update stock and availability. Changes go live immediately." : "Prepare your catalogue now — it stays hidden publicly until your pharmacy is verified."}</CardDescription>
          </div>
          {canSell && (
            <Button size="sm" onClick={() => setAddOpen(true)}>
              <Plus /> Add product
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {products.isLoading && <LoadingList rows={4} />}
          {products.isError && <ErrorState error={products.error} onRetry={() => products.refetch()} />}
          {products.data && products.data.length === 0 && <EmptyState icon={Store} title="No products yet" description="Add the products your pharmacy stocks so customers can find them once you are verified." className="border-0" />}
          <ul className="grid gap-2.5 sm:grid-cols-2">
            {products.data?.map((product) => (
              <ProductRow key={product.id} product={product} onSave={(stock, active) => updateStock.mutate({ id: product.id, stock, active })} saving={updateStock.isPending} />
            ))}
          </ul>
        </CardContent>
      </Card>

      <Callout tone={user?.demo ? "warning" : "info"} title="Compliance reminders for pharmacy partners">
        Only list products you are licensed to sell. Prescription-only medicines must be marked correctly and dispensed only after pharmacist review. MedLoop never routes household-returned medicines into your stock.
      </Callout>

      {/* Add product dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Add a product</DialogTitle>
            <DialogDescription>Publish a product to your catalogue. Only verified pharmacies are visible to customers.</DialogDescription>
          </DialogHeader>
          <form onSubmit={productForm.handleSubmit((values) => addProduct.mutate(values))} className="space-y-4" noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Product name" htmlFor="prod-name" error={productForm.formState.errors.name?.message} className="sm:col-span-2">
                <Input id="prod-name" aria-invalid={!!productForm.formState.errors.name} {...productForm.register("name")} />
              </FormField>
              <FormField label="Brand" htmlFor="prod-brand" optional>
                <Input id="prod-brand" {...productForm.register("brand")} />
              </FormField>
              <FormField label="Manufacturer" htmlFor="prod-manufacturer" optional>
                <Input id="prod-manufacturer" {...productForm.register("manufacturer")} />
              </FormField>
              <FormField label="Strength" htmlFor="prod-strength" optional>
                <Input id="prod-strength" placeholder="e.g. 650 mg" {...productForm.register("strength")} />
              </FormField>
              <FormField label="Dosage form" htmlFor="prod-form" optional>
                <Input id="prod-form" placeholder="e.g. TABLET" {...productForm.register("dosageForm")} />
              </FormField>
              <FormField label="Category" htmlFor="prod-category" error={productForm.formState.errors.category?.message}>
                <Select id="prod-category" {...productForm.register("category")}>
                  {MEDICINE_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </Select>
              </FormField>
              <FormField label="Prescription required?" htmlFor="prod-rx">
                <Select id="prod-rx" {...productForm.register("prescriptionRequired")}>
                  <option value="no">No — over the counter</option>
                  <option value="yes">Yes — prescription only</option>
                </Select>
              </FormField>
              <FormField label="Selling price (₹)" htmlFor="prod-price" error={productForm.formState.errors.price?.message}>
                <Input id="prod-price" type="number" step="0.01" min={0} aria-invalid={!!productForm.formState.errors.price} {...productForm.register("price")} />
              </FormField>
              <FormField label="MRP (₹)" htmlFor="prod-mrp" error={productForm.formState.errors.mrp?.message} optional>
                <Input id="prod-mrp" type="number" step="0.01" min={0} aria-invalid={!!productForm.formState.errors.mrp} {...productForm.register("mrp")} />
              </FormField>
              <FormField label="Stock (units)" htmlFor="prod-stock" error={productForm.formState.errors.stock?.message}>
                <Input id="prod-stock" type="number" min={0} aria-invalid={!!productForm.formState.errors.stock} {...productForm.register("stock")} />
              </FormField>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={addProduct.isPending}>
                <Plus /> {addProduct.isPending ? "Adding…" : "Add product"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Review dialog */}
      <Dialog open={!!reviewing} onOpenChange={(open) => !open && setReviewing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Review prescription</DialogTitle>
            <DialogDescription>
              {reviewing?.fileName} — review the uploaded prescription before approving, rejecting or requesting clarification.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {reviewing && (
              <Button variant="outline" size="sm" onClick={() => viewFile(reviewing.id)}>
                <FileText /> View prescription file
              </Button>
            )}
            <FormField label="Decision" htmlFor="review-decision">
              <Select id="review-decision" value={decision} onChange={(event) => setDecision(event.target.value as PrescriptionStatus)}>
                <option value="APPROVED">Approve — prescription is valid</option>
                <option value="CLARIFICATION_REQUESTED">Request clarification</option>
                <option value="REJECTED">Reject</option>
              </Select>
            </FormField>
            <FormField label="Notes for the patient" htmlFor="review-notes" hint="Required when rejecting. Shown to the patient with your decision.">
              <Textarea id="review-notes" rows={3} value={reviewNotes} onChange={(event) => setReviewNotes(event.target.value)} />
            </FormField>
            <Callout tone="info">
              <span className="flex items-center gap-2"><ShieldAlert className="size-4 shrink-0" /> Review must follow applicable law and pharmacist oversight requirements. MedLoop does not substitute medicines automatically.</span>
            </Callout>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReviewing(null)}>Cancel</Button>
            <Button
              onClick={() => {
                if (decision === "REJECTED" && !reviewNotes.trim()) {
                  toast.error("Add a reason when rejecting a prescription");
                  return;
                }
                review.mutate();
              }}
              disabled={review.isPending}
            >
              <BadgeCheck /> {review.isPending ? "Saving…" : "Submit review"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ProductRow({ product, onSave, saving }: { product: PharmacyProduct; onSave: (stock: number, active: boolean) => void; saving: boolean }) {
  const [stock, setStock] = useState(product.stock);
  const [active, setActive] = useState(product.active);
  const dirty = stock !== product.stock || active !== product.active;
  return (
    <li className={cn("rounded-xl border border-border bg-background/50 p-3.5", !product.active && "opacity-70")}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
            {product.name}
            {product.prescriptionRequired && <Badge tone="warning">Rx</Badge>}
            {!product.active && <Badge tone="muted">Hidden</Badge>}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {[product.strength, product.dosageForm, CATEGORY_LABELS[product.category]].filter(Boolean).join(" · ")}
          </p>
        </div>
        <span className="tabular shrink-0 text-sm font-semibold">{formatINR(product.price)}</span>
      </div>
      <div className="mt-3 flex flex-wrap items-end gap-2">
        <div>
          <label htmlFor={`stock-${product.id}`} className="mb-1 block text-[11px] font-medium text-muted-foreground">
            Stock
          </label>
          <Input id={`stock-${product.id}`} type="number" min={0} value={stock} onChange={(event) => setStock(Math.max(0, Number(event.target.value) || 0))} className="h-9 w-24" />
        </div>
        <Button type="button" size="sm" variant={active ? "accent" : "outline"} onClick={() => setActive((prev) => !prev)}>
          {active ? "Active" : "Hidden"}
        </Button>
        <Button type="button" size="sm" disabled={!dirty || saving} onClick={() => onSave(stock, active)}>
          Save
        </Button>
      </div>
    </li>
  );
}
