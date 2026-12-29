import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { z } from "zod";
import { ArrowLeft, CheckCircle2, Info, PackageCheck, Recycle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FormField } from "@/components/ui/label";
import { Input, Select, Textarea } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState, LoadingList } from "@/components/ui/query-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { api, errorMessage } from "@/lib/api";
import { formatMonthYear } from "@/lib/date";
import { CATEGORY_LABELS, CONDITION_OPTIONS } from "@/lib/format";
import { usePrimaryHousehold, usePublicConfig } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import type { CollectionRequest, EligibilityResponse, Medicine, MedicineCondition, PageResponse } from "@/types/api";

const OTHER_STATES = [
  "ANDHRA PRADESH",
  "DELHI",
  "GOA",
  "GUJARAT",
  "KERALA",
  "MAHARASHTRA",
  "RAJASTHAN",
  "TAMIL NADU",
  "TELANGANA",
  "UTTAR PRADESH",
  "WEST BENGAL",
];

const addressSchema = z.object({
  line1: z.string().trim().min(3, "Enter the pickup address").max(160, "Address is too long"),
  line2: z.string().trim().max(160, "Address is too long").optional(),
  city: z.string().trim().min(2, "Enter the city").max(80, "City is too long"),
  state: z.string().min(1, "Choose a state"),
  pincode: z.string().trim().regex(/^[1-9]\d{5}$/, "Enter a valid 6-digit PIN code"),
  notes: z.string().trim().max(500, "Notes are too long").optional(),
});

type AddressValues = z.infer<typeof addressSchema>;

interface Selection {
  quantity: number;
  condition: MedicineCondition;
}

export function SafeCollectionPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preselect = searchParams.get("medicineId");
  const { household, isLoading: householdLoading } = usePrimaryHousehold();
  const householdId = household?.id;
  const { data: config } = usePublicConfig();
  const enabledStates = config?.compliance.collectionEnabledStates ?? [];

  const medicines = useQuery({
    queryKey: ["medicines", "collection-picker", householdId],
    queryFn: () => api.get<PageResponse<Medicine>>("/medicines", { householdId, size: 100, sort: "expiryDate,asc" }),
    enabled: !!householdId,
  });

  const [selected, setSelected] = useState<Record<string, Selection>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [preselected, setPreselected] = useState(false);

  const form = useForm<AddressValues>({
    resolver: zodResolver(addressSchema),
    defaultValues: { line1: "", line2: "", city: "", state: "", pincode: "", notes: "" },
  });
  const stateValue = form.watch("state");

  useEffect(() => {
    if (!form.getValues("state") && enabledStates.length > 0) {
      form.setValue("state", enabledStates[0]);
    }
  }, [enabledStates, form]);

  useEffect(() => {
    if (preselected || !preselect || !medicines.data) return;
    const medicine = medicines.data.content.find((m) => m.id === preselect);
    if (medicine) {
      setSelected({ [medicine.id]: { quantity: 1, condition: medicine.expiryStatus === "EXPIRED" ? "EXPIRED_OPENED" : "UNUSED_SEALED" } });
    }
    setPreselected(true);
  }, [preselect, medicines.data, preselected]);

  const selectedIds = useMemo(() => Object.keys(selected), [selected]);
  const eligibility = useQuery({
    queryKey: ["collection-eligibility", householdId, stateValue, selectedIds.join(",")],
    queryFn: () =>
      api.get<EligibilityResponse>("/collections/eligibility", {
        householdId,
        state: stateValue || undefined,
        medicineIds: selectedIds.join(","),
      }),
    enabled: !!householdId && !!stateValue,
  });

  const eligibilityByMedicine = useMemo(() => {
    const map = new Map<string, { eligible: boolean; reasons: string[]; handling: string }>();
    eligibility.data?.items.forEach((item) => map.set(item.medicineId, item));
    return map;
  }, [eligibility.data]);

  function toggle(medicine: Medicine) {
    setSelected((prev) => {
      const next = { ...prev };
      if (next[medicine.id]) {
        delete next[medicine.id];
      } else {
        next[medicine.id] = {
          quantity: 1,
          condition: medicine.expiryStatus === "EXPIRED" ? "EXPIRED_OPENED" : "UNUSED_SEALED",
        };
      }
      return next;
    });
  }

  function updateSelection(medicineId: string, patch: Partial<Selection>) {
    setSelected((prev) => (prev[medicineId] ? { ...prev, [medicineId]: { ...prev[medicineId], ...patch } } : prev));
  }

  const regionSupported = eligibility.data?.regionSupported ?? false;
  const collectionEnabled = eligibility.data?.collectionEnabled ?? config?.compliance.collectionEnabled ?? false;
  const selectedIneligible = selectedIds.filter((id) => {
    const item = eligibilityByMedicine.get(id);
    return item ? !item.eligible : false;
  });
  const eligibilityPending = eligibility.isFetching && selectedIds.length > 0;
  const canSubmit = selectedIds.length > 0 && regionSupported && collectionEnabled && selectedIneligible.length === 0 && !eligibilityPending;

  const submit = useMutation({
    mutationFn: (values: AddressValues) =>
      api.post<CollectionRequest>("/collections", {
        householdId,
        items: Object.entries(selected).map(([medicineId, selection]) => ({
          medicineId,
          quantity: selection.quantity,
          condition: selection.condition,
        })),
        pickupAddress: {
          line1: values.line1.trim(),
          line2: values.line2?.trim() || null,
          city: values.city.trim(),
          state: values.state,
          pincode: values.pincode.trim(),
        },
        notes: values.notes?.trim() || null,
      }),
    onSuccess: (created) => {
      toast.success("Collection request submitted");
      navigate(`/app/collections/${created.id}`);
    },
    onError: (error) => {
      const message = errorMessage(error);
      setSubmitError(message);
      toast.error(message);
    },
  });

  if (householdLoading) return <LoadingList rows={4} />;
  if (!household) return <ErrorState error={new Error("No household found")} />;

  const stateOptions = Array.from(new Set([...enabledStates, ...OTHER_STATES]));
  const list = medicines.data?.content ?? [];

  return (
    <div className="space-y-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link to="/app/collections">
          <ArrowLeft /> Collection tracking
        </Link>
      </Button>

      <PageHeader
        title="Request safe collection"
        description="Register unused or expired medicines for handover through an authorised collection partner — where collection is available for your state."
      />

      <Callout tone="info" title="A request is not a disposal">
        Submitting this form starts the process. Medicines stay in your cabinet until a partner confirms the physical handover, and disposal is recorded only after an authorised facility confirms receipt and operations verifies the final outcome.
      </Callout>

      {medicines.isLoading && <LoadingList rows={4} />}
      {medicines.isError && <ErrorState error={medicines.error} onRetry={() => medicines.refetch()} />}

      {medicines.data && (
        <div className="grid items-start gap-5 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="space-y-5">
            {/* Step 1 */}
            <Card>
              <CardHeader>
                <CardTitle>1 · Select medicines</CardTitle>
                <CardDescription>Choose the medicines you want to hand over, then confirm quantity and condition for each.</CardDescription>
              </CardHeader>
              <CardContent>
                {list.length === 0 ? (
                  <EmptyState
                    icon={PackageCheck}
                    title="Nothing in your cabinet to collect"
                    description="Add the medicines you no longer need to your cabinet first."
                    action={
                      <Button asChild size="sm">
                        <Link to="/app/medicines/new">Add a medicine</Link>
                      </Button>
                    }
                    className="border-0"
                  />
                ) : (
                  <div className="space-y-2.5">
                    {list.map((medicine) => {
                      const selection = selected[medicine.id];
                      const itemEligibility = eligibilityByMedicine.get(medicine.id);
                      const ineligible = !!selection && !!itemEligibility && !itemEligibility.eligible;
                      return (
                        <div
                          key={medicine.id}
                          className={cn(
                            "rounded-xl border p-3.5 transition-colors",
                            selection ? "border-primary/40 bg-accent/30" : "border-border bg-background/50",
                            ineligible && "border-destructive/40 bg-destructive-soft/40",
                          )}
                        >
                          <label className="flex cursor-pointer items-start gap-3">
                            <input
                              type="checkbox"
                              checked={!!selection}
                              onChange={() => toggle(medicine)}
                              className="mt-1 size-4 cursor-pointer accent-[var(--primary)]"
                              aria-label={`Select ${medicine.name}`}
                            />
                            <span className="min-w-0 flex-1">
                              <span className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-sm font-medium">{medicine.name}</span>
                                <StatusBadge kind="expiry" status={medicine.expiryStatus} />
                              </span>
                              <span className="mt-0.5 block text-xs text-muted-foreground">
                                {[medicine.strength, CATEGORY_LABELS[medicine.category], medicine.expiryDate ? `Expires ${formatMonthYear(medicine.expiryDate)}` : "Expiry missing"].filter(Boolean).join(" · ")}
                              </span>
                            </span>
                          </label>

                          {selection && (
                            <div className="mt-3 space-y-3 border-t border-border/70 pt-3 pl-7">
                              <div className="grid gap-3 sm:grid-cols-[120px_1fr]">
                                <div>
                                  <label htmlFor={`qty-${medicine.id}`} className="mb-1 block text-xs font-medium text-muted-foreground">
                                    Quantity (max {medicine.quantity})
                                  </label>
                                  <Input
                                    id={`qty-${medicine.id}`}
                                    type="number"
                                    min={1}
                                    max={medicine.quantity}
                                    value={selection.quantity}
                                    onChange={(event) =>
                                      updateSelection(medicine.id, {
                                        quantity: Math.max(1, Math.min(medicine.quantity, Number(event.target.value) || 1)),
                                      })
                                    }
                                  />
                                </div>
                                <div>
                                  <label htmlFor={`condition-${medicine.id}`} className="mb-1 block text-xs font-medium text-muted-foreground">
                                    Condition
                                  </label>
                                  <Select
                                    id={`condition-${medicine.id}`}
                                    value={selection.condition}
                                    onChange={(event) => updateSelection(medicine.id, { condition: event.target.value as MedicineCondition })}
                                  >
                                    {CONDITION_OPTIONS.map((option) => (
                                      <option key={option.value} value={option.value}>
                                        {option.label} — {option.description}
                                      </option>
                                    ))}
                                  </Select>
                                </div>
                              </div>
                              {itemEligibility && !itemEligibility.eligible && (
                                <p className="text-xs font-medium leading-relaxed text-destructive">
                                  Not eligible right now: {itemEligibility.reasons.join(" ")}
                                </p>
                              )}
                              {itemEligibility?.eligible && itemEligibility.reasons.length > 0 && (
                                <p className="text-xs leading-relaxed text-warning-foreground">{itemEligibility.reasons.join(" ")}</p>
                              )}
                              {itemEligibility?.eligible && itemEligibility.handling === "SPECIAL_HANDLING" && (
                                <p className="text-xs font-medium text-warning-foreground">Special handling required at handover.</p>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Step 2 */}
            <Card>
              <CardHeader>
                <CardTitle>2 · Pickup address</CardTitle>
                <CardDescription>Share where the authorised partner should collect the medicines.</CardDescription>
              </CardHeader>
              <CardContent>
                <form id="collection-form" onSubmit={form.handleSubmit((values) => { setSubmitError(null); submit.mutate(values); })} className="space-y-4" noValidate>
                  <FormField label="Address line 1" htmlFor="pickup-line1" error={form.formState.errors.line1?.message}>
                    <Input id="pickup-line1" placeholder="Flat / house number, street" aria-invalid={!!form.formState.errors.line1} {...form.register("line1")} />
                  </FormField>
                  <FormField label="Address line 2" htmlFor="pickup-line2" error={form.formState.errors.line2?.message} optional>
                    <Input id="pickup-line2" placeholder="Landmark, area" aria-invalid={!!form.formState.errors.line2} {...form.register("line2")} />
                  </FormField>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <FormField label="City" htmlFor="pickup-city" error={form.formState.errors.city?.message}>
                      <Input id="pickup-city" placeholder="Bengaluru" aria-invalid={!!form.formState.errors.city} {...form.register("city")} />
                    </FormField>
                    <FormField label="State" htmlFor="pickup-state" error={form.formState.errors.state?.message}>
                      <Select id="pickup-state" aria-invalid={!!form.formState.errors.state} {...form.register("state")}>
                        <option value="" disabled>
                          Choose a state
                        </option>
                        {stateOptions.map((state) => (
                          <option key={state} value={state}>
                            {state.replaceAll("_", " ")} {enabledStates.includes(state) ? "· enabled" : ""}
                          </option>
                        ))}
                      </Select>
                    </FormField>
                    <FormField label="PIN code" htmlFor="pickup-pincode" error={form.formState.errors.pincode?.message}>
                      <Input id="pickup-pincode" inputMode="numeric" maxLength={6} placeholder="560001" aria-invalid={!!form.formState.errors.pincode} {...form.register("pincode")} />
                    </FormField>
                  </div>
                  <FormField label="Notes for the partner" htmlFor="pickup-notes" error={form.formState.errors.notes?.message} optional>
                    <Textarea id="pickup-notes" rows={2} placeholder="e.g. Please call before arriving, gate code 2244" aria-invalid={!!form.formState.errors.notes} {...form.register("notes")} />
                  </FormField>
                </form>
              </CardContent>
            </Card>
          </div>

          {/* Summary */}
          <Card className="lg:sticky lg:top-20">
            <CardHeader>
              <CardTitle>3 · Review & submit</CardTitle>
              <CardDescription>Eligibility is checked against your state and each medicine's category.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {!stateValue && <Callout tone="info">Choose a pickup state to check collection availability.</Callout>}
              {stateValue && eligibility.isLoading && <Callout tone="info">Checking collection eligibility…</Callout>}
              {eligibility.isError && <ErrorState error={eligibility.error} onRetry={() => eligibility.refetch()} />}
              {eligibility.data && (
                <Callout
                  tone={!eligibility.data.collectionEnabled || !eligibility.data.regionSupported ? "warning" : "success"}
                  title={!eligibility.data.collectionEnabled ? "Collection is currently disabled" : eligibility.data.regionSupported ? "Collection is available for this state" : "Collection is not available in this state yet"}
                >
                  {eligibility.data.regionNote}
                </Callout>
              )}

              {selectedIds.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border p-4 text-center text-sm text-muted-foreground">
                  Select at least one medicine to see your request summary.
                </p>
              ) : (
                <ul className="space-y-2">
                  {selectedIds.map((id) => {
                    const medicine = list.find((m) => m.id === id);
                    if (!medicine) return null;
                    const itemEligibility = eligibilityByMedicine.get(id);
                    const selection = selected[id];
                    return (
                      <li key={id} className="rounded-xl border border-border bg-background/60 p-3 text-sm">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium">{medicine.name}</span>
                          {itemEligibility ? (
                            itemEligibility.eligible ? (
                              <span className="flex items-center gap-1 text-xs font-medium text-primary">
                                <CheckCircle2 className="size-3.5" /> Eligible
                              </span>
                            ) : (
                              <span className="text-xs font-medium text-destructive">Not eligible</span>
                            )
                          ) : (
                            <span className="text-xs text-muted-foreground">Checking…</span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {selection.quantity} {medicine.unit} · {CONDITION_OPTIONS.find((c) => c.value === selection.condition)?.label}
                        </p>
                      </li>
                    );
                  })}
                </ul>
              )}

              {eligibility.data && (
                <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
                  <Info className="mt-0.5 size-3.5 shrink-0" /> {eligibility.data.rulesNote}
                </p>
              )}
              {submitError && <Callout tone="danger">{submitError}</Callout>}

              <Button type="submit" form="collection-form" size="lg" className="w-full" disabled={!canSubmit || submit.isPending}>
                <Recycle /> {submit.isPending ? "Submitting…" : "Submit collection request"}
              </Button>
              {!collectionEnabled && <p className="text-center text-xs text-destructive">Safe collection is currently disabled by the platform.</p>}
              {collectionEnabled && stateValue && !regionSupported && (
                <p className="text-center text-xs text-muted-foreground">You can still review your cabinet — collection will become available when a partner operates in your state.</p>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
