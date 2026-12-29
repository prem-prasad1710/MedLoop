import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, BadgeCheck, Clock, MapPin, Phone, Plus, Search, ShoppingBag, Truck } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Callout, DemoBadge } from "@/components/ui/callout";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { ErrorState, LoadingList } from "@/components/ui/query-state";
import { api } from "@/lib/api";
import { formatINR } from "@/lib/date";
import { useCart } from "@/lib/cart";
import type { Pharmacy, PharmacyProduct } from "@/types/api";

export function PharmacyDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const cart = useCart();
  const [queryText, setQueryText] = useState("");
  const [debounced, setDebounced] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(queryText.trim()), 300);
    return () => clearTimeout(timer);
  }, [queryText]);

  const pharmacy = useQuery({
    queryKey: ["pharmacy", id],
    queryFn: () => api.get<Pharmacy>(`/pharmacies/${id}`),
    enabled: !!id,
  });
  const products = useQuery({
    queryKey: ["pharmacy-products", id, debounced],
    queryFn: () => api.get<PharmacyProduct[]>(`/pharmacies/${id}/products`, { q: debounced || undefined }),
    enabled: !!id && !!pharmacy.data,
  });

  function addToCart(product: PharmacyProduct) {
    if (!pharmacy.data) return;
    const added = cart.addItem(pharmacy.data, product, 1);
    if (added) toast.success(`${product.name} added to cart`);
  }

  if (pharmacy.isLoading) return <LoadingList rows={4} />;
  if (pharmacy.isError || !pharmacy.data) {
    return (
      <div className="space-y-4">
        <ErrorState error={pharmacy.error ?? new Error("Pharmacy not found")} onRetry={() => pharmacy.refetch()} />
        <Button asChild variant="outline">
          <Link to="/app/pharmacy">
            <ArrowLeft /> Back to pharmacy search
          </Link>
        </Button>
      </div>
    );
  }

  const p = pharmacy.data;

  return (
    <div className="space-y-6 pb-20 md:pb-0">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link to="/app/pharmacy">
          <ArrowLeft /> Back to pharmacies
        </Link>
      </Button>

      <Card>
        <CardContent className="p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-semibold tracking-tight">{p.name}</h1>
                {p.demo && <DemoBadge />}
              </div>
              <p className="flex items-start gap-2 text-sm text-muted-foreground">
                <MapPin className="mt-0.5 size-4 shrink-0" />
                {p.addressLine}, {p.city}, {p.state} {p.pincode}
                {p.distanceKm !== null ? ` · ${p.distanceKm} km away` : ""}
              </p>
            </div>
            <Badge tone="success">
              <BadgeCheck className="size-3.5" /> Licence verified
            </Badge>
          </div>
          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
            {p.businessHours && (
              <span className="flex items-center gap-2">
                <Clock className="size-4" /> {p.businessHours}
              </span>
            )}
            <a href={`tel:${p.phone}`} className="flex items-center gap-2 hover:text-primary">
              <Phone className="size-4" /> {p.phone}
            </a>
            <span className="flex items-center gap-2">
              <Truck className="size-4" />
              {p.deliveryAvailable ? `Delivery ${p.deliveryFee > 0 ? formatINR(p.deliveryFee) : "free"}` : "Pickup only"}
            </span>
          </div>
          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-1 border-t border-border pt-4 text-xs text-muted-foreground">
            <span>Licence: {p.licenceNumber} ({p.licenceType})</span>
            {p.licenceVerifiedUntil && <span>Verified until {p.licenceVerifiedUntil}</span>}
            {p.minOrderValue > 0 && <span>Minimum order {formatINR(p.minOrderValue)}</span>}
          </div>
        </CardContent>
      </Card>

      <Callout tone="info">
        Demo pharmacy catalogue. Prescription-required products need an uploaded prescription reviewed by a registered pharmacist before you can pay.
      </Callout>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Catalogue</h2>
          <p className="text-sm text-muted-foreground">Prices include the pharmacy's listing price. Stock is managed by the pharmacy.</p>
        </div>
        <div className="relative sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={queryText} onChange={(event) => setQueryText(event.target.value)} placeholder="Search this pharmacy" className="pl-9" aria-label="Search this pharmacy's catalogue" />
        </div>
      </div>

      {products.isLoading && <LoadingList rows={4} />}
      {products.isError && <ErrorState error={products.error} onRetry={() => products.refetch()} />}
      {products.data &&
        (products.data.length === 0 ? (
          <EmptyState icon={Search} title="No products found" description={debounced ? "Try a different search term." : "This pharmacy has not published any products yet."} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {products.data.map((product) => (
              <Card key={product.id} className="flex h-full flex-col p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[15px] font-semibold leading-snug">{product.name}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {[product.strength, product.dosageForm, product.brand, product.manufacturer].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  {product.prescriptionRequired && <Badge tone="warning" className="shrink-0">Rx</Badge>}
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="tabular text-lg font-semibold">{formatINR(product.price)}</span>
                  {product.mrp > product.price && <span className="tabular text-xs text-muted-foreground line-through">{formatINR(product.mrp)}</span>}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {!product.inStock ? "Out of stock" : product.stock <= 5 ? `Only ${product.stock} left` : "In stock"}
                </p>
                <div className="mt-4 border-t border-border pt-3">
                  <Button className="w-full" size="sm" disabled={!product.inStock} onClick={() => addToCart(product)}>
                    <Plus /> {product.inStock ? "Add to cart" : "Unavailable"}
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        ))}

      {cart.count > 0 && (
        <div className="fixed inset-x-0 bottom-16 z-30 border-t border-border bg-surface/95 p-3 backdrop-blur md:bottom-0 md:left-64 md:px-6">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold">
                {cart.count} item{cart.count === 1 ? "" : "s"} · {formatINR(cart.subtotal)}
              </p>
              <p className="text-xs text-muted-foreground">{cart.cart.pharmacyName}</p>
            </div>
            <Button onClick={() => navigate("/app/cart")}>
              <ShoppingBag /> View cart
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

