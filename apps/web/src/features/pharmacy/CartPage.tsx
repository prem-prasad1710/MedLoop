import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { z } from "zod";
import { ArrowLeft, Clock, Minus, Plus, ShoppingBag, Store, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FormField } from "@/components/ui/label";
import { Input, Select } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useCart } from "@/lib/cart";
import { formatINR } from "@/lib/date";
import type { Order, Prescription } from "@/types/api";

const addressSchema = z.object({
  fullName: z.string().trim().min(2, "Enter the recipient's name").max(100),
  phone: z.string().trim().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit mobile number"),
  line1: z.string().trim().min(3, "Enter the delivery address").max(160),
  line2: z.string().trim().max(160).optional(),
  city: z.string().trim().min(2, "Enter the city").max(80),
  state: z.string().trim().min(2, "Enter the state").max(80),
  pincode: z.string().trim().regex(/^[1-9]\d{5}$/, "Enter a valid 6-digit PIN code"),
});

type AddressValues = z.infer<typeof addressSchema>;

const EXPRESS_SURCHARGE = 40;

export function CartPage() {
  const { user } = useAuth();
  const cart = useCart();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [deliveryOption, setDeliveryOption] = useState<"STANDARD" | "EXPRESS" | "PICKUP">("STANDARD");
  const [prescriptionFile, setPrescriptionFile] = useState<File | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const form = useForm<AddressValues>({
    resolver: zodResolver(addressSchema),
    defaultValues: {
      fullName: user?.fullName ?? "",
      phone: user?.phone ?? "",
      line1: "",
      line2: "",
      city: "",
      state: "",
      pincode: "",
    },
  });

  const hasRx = useMemo(() => cart.cart.items.some((item) => item.prescriptionRequired), [cart.cart.items]);
  const effectiveOption = !cart.cart.deliveryAvailable && deliveryOption !== "PICKUP" ? "PICKUP" : deliveryOption;
  const deliveryFee =
    effectiveOption === "PICKUP" ? 0 : effectiveOption === "EXPRESS" ? cart.cart.deliveryFee + EXPRESS_SURCHARGE : cart.cart.deliveryFee;
  const total = Math.round((cart.subtotal + deliveryFee) * 100) / 100;
  const belowMinimum = cart.subtotal < cart.cart.minOrderValue;

  const placeOrder = useMutation({
    mutationFn: async (values: AddressValues) => {
      let prescriptionId: string | undefined;
      if (hasRx && prescriptionFile) {
        const formData = new FormData();
        formData.append("file", prescriptionFile);
        const prescription = await api.upload<Prescription>("/prescriptions", formData);
        prescriptionId = prescription.id;
      }
      return api.post<Order>("/orders", {
        pharmacyId: cart.cart.pharmacyId,
        items: cart.cart.items.map((item) => ({ productId: item.productId, quantity: item.quantity })),
        deliveryAddress: {
          fullName: values.fullName.trim(),
          phone: values.phone.trim(),
          line1: values.line1.trim(),
          line2: values.line2?.trim() || null,
          city: values.city.trim(),
          state: values.state.trim(),
          pincode: values.pincode.trim(),
        },
        deliveryOption: effectiveOption,
        prescriptionId,
      });
    },
    onSuccess: (order) => {
      cart.clear();
      toast.success("Order placed");
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      navigate(`/app/orders/${order.id}`);
    },
    onError: (error) => {
      const message = errorMessage(error);
      setSubmitError(message);
      toast.error(message);
    },
  });

  if (cart.cart.items.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader title="Your cart" />
        <EmptyState
          icon={ShoppingBag}
          title="Your cart is empty"
          description="Browse verified pharmacy partners and add medicines to your cart."
          action={
            <Button asChild>
              <Link to="/app/pharmacy">
                <Store /> Find a pharmacy
              </Link>
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link to="/app/pharmacy">
          <ArrowLeft /> Continue shopping
        </Link>
      </Button>
      <PageHeader title="Your cart" description={`Ordering from ${cart.cart.pharmacyName}`} />

      <div className="grid items-start gap-5 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="space-y-5">
          {/* Items */}
          <Card>
            <CardHeader>
              <CardTitle>Items</CardTitle>
              <CardDescription>An order can only contain products from one pharmacy.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {cart.cart.items.map((item) => (
                <div key={item.productId} className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-background/50 p-3.5">
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                      {item.name}
                      {item.prescriptionRequired && <Badge tone="warning">Prescription required</Badge>}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {[item.strength, item.dosageForm, item.brand].filter(Boolean).join(" · ")} · {formatINR(item.price)} each
                    </p>
                  </div>
                  <div className="flex items-center gap-1 rounded-lg border border-border bg-surface p-1">
                    <Button variant="ghost" size="icon-sm" aria-label={`Decrease ${item.name}`} disabled={item.quantity <= 1} onClick={() => cart.setQuantity(item.productId, item.quantity - 1)}>
                      <Minus />
                    </Button>
                    <span className="tabular w-8 text-center text-sm font-medium">{item.quantity}</span>
                    <Button variant="ghost" size="icon-sm" aria-label={`Increase ${item.name}`} disabled={item.quantity >= Math.min(item.stock, 20)} onClick={() => cart.setQuantity(item.productId, item.quantity + 1)}>
                      <Plus />
                    </Button>
                  </div>
                  <span className="tabular w-20 text-right text-sm font-semibold">{formatINR(item.price * item.quantity)}</span>
                  <Button variant="ghost" size="icon-sm" aria-label={`Remove ${item.name}`} onClick={() => cart.removeItem(item.productId)} className="text-destructive hover:bg-destructive-soft [&_svg]:text-destructive">
                    <Trash2 />
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Delivery option */}
          <Card>
            <CardHeader>
              <CardTitle>Delivery option</CardTitle>
              <CardDescription>
                {cart.cart.deliveryAvailable ? "Choose how you would like to receive this order." : "This pharmacy does not offer delivery — choose pickup at the pharmacy."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Select value={effectiveOption} onChange={(event) => setDeliveryOption(event.target.value as typeof deliveryOption)} aria-label="Delivery option">
                <option value="PICKUP">Pickup from pharmacy — free</option>
                <option value="STANDARD" disabled={!cart.cart.deliveryAvailable}>
                  Standard delivery — {cart.cart.deliveryFee > 0 ? formatINR(cart.cart.deliveryFee) : "free"}
                </option>
                <option value="EXPRESS" disabled={!cart.cart.deliveryAvailable}>
                  Express delivery — {formatINR(cart.cart.deliveryFee + EXPRESS_SURCHARGE)}
                </option>
              </Select>
              {!cart.cart.deliveryAvailable && <p className="mt-2 text-xs text-muted-foreground">Pickup is at {cart.cart.pharmacyName}. Bring your order number.</p>}
            </CardContent>
          </Card>

          {/* Address */}
          <Card>
            <CardHeader>
              <CardTitle>Delivery address</CardTitle>
              <CardDescription>Shared with the pharmacy and, for delivery orders, the delivery partner.</CardDescription>
            </CardHeader>
            <CardContent>
              <form id="checkout-form" onSubmit={form.handleSubmit((values) => { setSubmitError(null); placeOrder.mutate(values); })} className="space-y-4" noValidate>
                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField label="Recipient name" htmlFor="ship-name" error={form.formState.errors.fullName?.message}>
                    <Input id="ship-name" autoComplete="name" aria-invalid={!!form.formState.errors.fullName} {...form.register("fullName")} />
                  </FormField>
                  <FormField label="Phone" htmlFor="ship-phone" error={form.formState.errors.phone?.message}>
                    <Input id="ship-phone" inputMode="numeric" autoComplete="tel" aria-invalid={!!form.formState.errors.phone} {...form.register("phone")} />
                  </FormField>
                </div>
                <FormField label="Address line 1" htmlFor="ship-line1" error={form.formState.errors.line1?.message}>
                  <Input id="ship-line1" autoComplete="address-line1" placeholder="Flat / house number, street" aria-invalid={!!form.formState.errors.line1} {...form.register("line1")} />
                </FormField>
                <FormField label="Address line 2" htmlFor="ship-line2" error={form.formState.errors.line2?.message} optional>
                  <Input id="ship-line2" autoComplete="address-line2" placeholder="Landmark, area" {...form.register("line2")} />
                </FormField>
                <div className="grid gap-4 sm:grid-cols-3">
                  <FormField label="City" htmlFor="ship-city" error={form.formState.errors.city?.message}>
                    <Input id="ship-city" autoComplete="address-level2" aria-invalid={!!form.formState.errors.city} {...form.register("city")} />
                  </FormField>
                  <FormField label="State" htmlFor="ship-state" error={form.formState.errors.state?.message}>
                    <Input id="ship-state" autoComplete="address-level1" placeholder="KARNATAKA" aria-invalid={!!form.formState.errors.state} {...form.register("state")} />
                  </FormField>
                  <FormField label="PIN code" htmlFor="ship-pincode" error={form.formState.errors.pincode?.message}>
                    <Input id="ship-pincode" inputMode="numeric" maxLength={6} autoComplete="postal-code" aria-invalid={!!form.formState.errors.pincode} {...form.register("pincode")} />
                  </FormField>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>

        {/* Summary */}
        <div className="space-y-5 lg:sticky lg:top-20">
          {hasRx && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-[15px]">
                  <Upload className="size-4 text-primary" /> Prescription
                </CardTitle>
                <CardDescription>
                  Your cart contains prescription-only medicines. Upload a prescription now, or after placing the order. A registered pharmacist must approve it before you can pay.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Input
                  type="file"
                  accept="application/pdf,image/jpeg,image/png"
                  aria-label="Upload prescription"
                  onChange={(event) => setPrescriptionFile(event.target.files?.[0] ?? null)}
                />
                <p className="mt-2 text-xs text-muted-foreground">PDF, JPG or PNG up to 10 MB. Stored privately and visible only to you and the reviewing pharmacist.</p>
                {prescriptionFile && <p className="mt-2 text-xs font-medium text-primary">Selected: {prescriptionFile.name}</p>}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Order summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Subtotal</dt>
                  <dd className="tabular font-medium">{formatINR(cart.subtotal)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Delivery ({effectiveOption.toLowerCase()})</dt>
                  <dd className="tabular font-medium">{deliveryFee > 0 ? formatINR(deliveryFee) : "Free"}</dd>
                </div>
                <div className="flex justify-between border-t border-border pt-2 text-base font-semibold">
                  <dt>Total</dt>
                  <dd className="tabular">{formatINR(total)}</dd>
                </div>
              </dl>

              {belowMinimum && (
                <Callout tone="warning">
                  Minimum order value at this pharmacy is {formatINR(cart.cart.minOrderValue)}. Add {formatINR(cart.cart.minOrderValue - cart.subtotal)} more to place this order.
                </Callout>
              )}
              {hasRx && (
                <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
                  <Clock className="mt-0.5 size-3.5 shrink-0" /> After placing the order, the pharmacy's registered pharmacist reviews the prescription. You pay only after approval.
                </p>
              )}
              {submitError && <Callout tone="danger">{submitError}</Callout>}

              <Button type="submit" form="checkout-form" size="lg" className="w-full" disabled={placeOrder.isPending || belowMinimum}>
                <ShoppingBag /> {placeOrder.isPending ? "Placing order…" : `Place order · ${formatINR(total)}`}
              </Button>
              <p className="text-center text-xs leading-relaxed text-muted-foreground">
                Payment is collected after prescription review (if required) using the demo payment provider. No real money is charged.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
