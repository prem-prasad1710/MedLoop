import { useEffect, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { BadgeCheck, Clock, Crosshair, MapPin, Plus, Search, ShoppingBag, Store, Truck } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Callout, DemoBadge } from "@/components/ui/callout";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState, LoadingList } from "@/components/ui/query-state";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api } from "@/lib/api";
import { usePublicConfig } from "@/lib/hooks";
import { useCart } from "@/lib/cart";
import { formatINR } from "@/lib/date";
import type { Offer, Pharmacy, PharmacyProduct, ProductGroup, ProductSearchResponse } from "@/types/api";

export function PharmacyPage() {
  const { data: config } = usePublicConfig();
  const cart = useCart();
  const [queryText, setQueryText] = useState("");
  const [debounced, setDebounced] = useState("");
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [tab, setTab] = useState("pharmacies");

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(queryText.trim()), 350);
    return () => clearTimeout(timer);
  }, [queryText]);

  const pharmacies = useQuery({
    queryKey: ["pharmacies", debounced, coords?.lat, coords?.lng],
    queryFn: () => api.get<Pharmacy[]>("/pharmacies", { q: debounced || undefined, lat: coords?.lat, lng: coords?.lng }),
    placeholderData: keepPreviousData,
  });

  const products = useQuery({
    queryKey: ["product-search", debounced],
    queryFn: () => api.get<ProductSearchResponse>("/products/search", { q: debounced }),
    enabled: debounced.length >= 2,
    placeholderData: keepPreviousData,
  });

  function useMyLocation() {
    if (!navigator.geolocation) {
      toast.error("Location is not available in this browser");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoords({ lat: position.coords.latitude, lng: position.coords.longitude });
        setLocating(false);
        toast.success("Showing distance from your location");
      },
      () => {
        setLocating(false);
        toast.error("Could not get your location. You can still browse all verified pharmacies.");
      },
      { timeout: 8000 },
    );
  }

  const ordersDisabled = config && !config.compliance.pharmacyOrdersEnabled;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pharmacy"
        description="Discover licence-verified pharmacy partners and compare listings. Only verified pharmacies appear here."
        actions={
          cart.count > 0 ? (
            <Button asChild>
              <Link to="/app/cart">
                <ShoppingBag /> Cart ({cart.count}) · {formatINR(cart.subtotal)}
              </Link>
            </Button>
          ) : undefined
        }
      />

      {ordersDisabled && (
        <Callout tone="warning" title="Pharmacy ordering is currently unavailable">
          Ordering from pharmacy partners is switched off by the platform right now. You can still browse verified pharmacies.
        </Callout>
      )}

      <Callout tone="info" title="Demonstration marketplace">
        Pharmacies, licences and products in this environment are labelled <span className="font-medium">demo</span> and are simulated. Price comparison shows the full cost from verified partners — it is not a recommendation to use any particular medicine, and the cheapest option is not always the most appropriate one.
      </Callout>

      {/* Search */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={queryText}
            onChange={(event) => setQueryText(event.target.value)}
            placeholder="Search a medicine (e.g. Dolo 650) or a pharmacy name"
            className="pl-9"
            aria-label="Search pharmacies or medicines"
          />
        </div>
        <Button variant="outline" onClick={useMyLocation} disabled={locating}>
          <Crosshair /> {locating ? "Locating…" : coords ? "Location on" : "Use my location"}
        </Button>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="w-full sm:w-auto">
          <TabsTrigger value="pharmacies" className="flex-1 sm:flex-none">
            <Store /> Pharmacies {pharmacies.data ? `(${pharmacies.data.length})` : ""}
          </TabsTrigger>
          <TabsTrigger value="compare" className="flex-1 sm:flex-none">
            <Search /> Compare prices {debounced.length >= 2 && products.data ? `(${products.data.groups.length})` : ""}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="pharmacies">
          {pharmacies.isLoading && <LoadingList rows={3} />}
          {pharmacies.isError && <ErrorState error={pharmacies.error} onRetry={() => pharmacies.refetch()} />}
          {pharmacies.data &&
            (pharmacies.data.length === 0 ? (
              <EmptyState
                icon={Store}
                title="No verified pharmacies found"
                description={debounced ? "Try a different search term, or clear the search to see all verified pharmacies." : "There are no verified pharmacy partners available right now."}
                action={debounced ? <Button variant="outline" onClick={() => setQueryText("")}>Clear search</Button> : undefined}
              />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {pharmacies.data.map((pharmacy) => (
                  <Card key={pharmacy.id} className="flex flex-col p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link to={`/app/pharmacy/${pharmacy.id}`} className="text-[15px] font-semibold leading-snug hover:text-primary">
                          {pharmacy.name}
                        </Link>
                        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                          {pharmacy.addressLine}, {pharmacy.city}, {pharmacy.state} {pharmacy.pincode}
                        </p>
                      </div>
                      {pharmacy.demo && <DemoBadge />}
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Badge tone="success">
                        <BadgeCheck className="size-3.5" /> Licence verified
                      </Badge>
                      {pharmacy.deliveryAvailable ? (
                        <Badge tone="secondary">
                          <Truck className="size-3.5" /> Delivery {pharmacy.deliveryFee > 0 ? formatINR(pharmacy.deliveryFee) : "free"}
                        </Badge>
                      ) : (
                        <Badge tone="muted">Pickup only</Badge>
                      )}
                      {pharmacy.distanceKm !== null && (
                        <Badge tone="accent">
                          <MapPin className="size-3.5" /> {pharmacy.distanceKm} km away
                        </Badge>
                      )}
                    </div>
                    <div className="mt-3 space-y-1 text-xs text-muted-foreground">
                      {pharmacy.businessHours && (
                        <p className="flex items-center gap-2">
                          <Clock className="size-3.5" /> {pharmacy.businessHours}
                        </p>
                      )}
                      {pharmacy.minOrderValue > 0 && <p>Minimum order {formatINR(pharmacy.minOrderValue)}</p>}
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-border pt-4">
                      <span className="text-xs text-muted-foreground">Licence {pharmacy.licenceNumber}</span>
                      <Button asChild size="sm">
                        <Link to={`/app/pharmacy/${pharmacy.id}`}>View catalogue</Link>
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>
            ))}
        </TabsContent>

        <TabsContent value="compare">
          {debounced.length < 2 ? (
            <EmptyState icon={Search} title="Search for a medicine to compare" description="Enter at least two characters — for example “Dolo” or “Azithral” — to see listings from verified pharmacies side by side." />
          ) : products.isLoading ? (
            <LoadingList rows={3} />
          ) : products.isError ? (
            <ErrorState error={products.error} onRetry={() => products.refetch()} />
          ) : products.data && products.data.groups.length === 0 ? (
            <EmptyState icon={Search} title="No listings found" description="No verified pharmacy currently lists a medicine matching your search." />
          ) : (
            <div className="space-y-4">
              {products.data?.groups.map((group) => (
                <CompareGroup key={group.key} group={group} onAdd={cart.addItem} />
              ))}
              <p className="text-xs leading-relaxed text-muted-foreground">
                Listings are sorted by price. A lower price does not mean a medicine is more appropriate for you — prescription requirements and pharmacist advice still apply.
              </p>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function CompareGroup({
  group,
  onAdd,
}: {
  group: ProductGroup;
  onAdd: ReturnType<typeof useCart>["addItem"];
}) {
  function add(offer: Offer) {
    const product: PharmacyProduct = {
      id: offer.productId,
      pharmacyId: offer.pharmacyId,
      name: group.name,
      brand: group.brand,
      manufacturer: group.manufacturer,
      strength: group.strength,
      dosageForm: group.dosageForm,
      category: offer.category,
      prescriptionRequired: group.prescriptionRequired,
      price: offer.price,
      mrp: offer.mrp,
      stock: offer.inStock ? 20 : 0,
      inStock: offer.inStock,
      active: true,
      demo: offer.demo,
    };
    const added = onAdd(
      { id: offer.pharmacyId, name: offer.pharmacyName, deliveryFee: offer.deliveryFee, minOrderValue: 0, deliveryAvailable: offer.deliveryAvailable },
      product,
      1,
    );
    if (added) toast.success(`${group.name} added to cart`);
    else toast.error(`${group.name} is out of stock`);
  }

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border p-4 sm:px-5">
        <div>
          <p className="flex flex-wrap items-center gap-2 text-[15px] font-semibold">
            {group.name}
            {group.prescriptionRequired && <Badge tone="warning">Prescription required</Badge>}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {[group.strength, group.dosageForm, group.brand, group.manufacturer].filter(Boolean).join(" · ")}
          </p>
        </div>
        <span className="text-xs text-muted-foreground">{group.offers.length} listing(s)</span>
      </div>
      <ul className="divide-y divide-border">
        {group.offers.map((offer) => (
          <li key={offer.productId} className="flex flex-wrap items-center gap-3 p-4 sm:px-5">
            <div className="min-w-0 flex-1">
              <Link to={`/app/pharmacy/${offer.pharmacyId}`} className="flex items-center gap-2 text-sm font-medium hover:text-primary">
                <Store className="size-3.5 shrink-0 text-primary" /> {offer.pharmacyName}
              </Link>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {offer.inStock ? "In stock" : "Out of stock"} · {offer.deliveryAvailable ? (offer.deliveryFee > 0 ? `${formatINR(offer.deliveryFee)} delivery` : "Free delivery") : "Pickup only"}
                {offer.demo ? " · demo listing" : ""}
              </p>
            </div>
            <div className="text-right">
              <p className="tabular text-base font-semibold leading-none">{formatINR(offer.price)}</p>
              {offer.mrp > offer.price && <p className="tabular mt-1 text-xs text-muted-foreground line-through">{formatINR(offer.mrp)}</p>}
            </div>
            <Button size="sm" variant={offer.inStock ? "default" : "outline"} disabled={!offer.inStock} onClick={() => add(offer)}>
              <Plus /> {offer.inStock ? "Add" : "Unavailable"}
            </Button>
          </li>
        ))}
      </ul>
    </Card>
  );
}
