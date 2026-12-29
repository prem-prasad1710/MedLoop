import { useEffect, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { CalendarDays, ChevronLeft, ChevronRight, Pencil, Pill, Plus, ScanLine, Search, Trash2, User } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Callout, DemoBadge } from "@/components/ui/callout";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Select } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState, LoadingList } from "@/components/ui/query-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { api, errorMessage } from "@/lib/api";
import { formatMonthYear, formatRelativeDays } from "@/lib/date";
import { CATEGORY_LABELS, EXPIRY_META, MEDICINE_CATEGORIES } from "@/lib/format";
import { usePrimaryHousehold } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import type { ExpirySummary, Medicine, PageResponse } from "@/types/api";

const FILTERS: { value: string; label: string; key: keyof ExpirySummary | "total" }[] = [
  { value: "", label: "All", key: "total" },
  { value: "EXPIRING_SOON", label: "Expiring soon", key: "expiringSoon" },
  { value: "EXPIRED", label: "Expired", key: "expired" },
  { value: "SAFE", label: "Within recorded expiry", key: "safe" },
  { value: "UNKNOWN", label: "Expiry missing", key: "unknown" },
];

export function CabinetPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const statusParam = searchParams.get("status") ?? "";
  const { household, isLoading: householdLoading } = usePrimaryHousehold();
  const householdId = household?.id;
  const canWrite = !!household && household.myRole !== "VIEWER";
  const queryClient = useQueryClient();

  const [queryText, setQueryText] = useState("");
  const [debounced, setDebounced] = useState("");
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState("expiryDate,asc");
  const [page, setPage] = useState(0);
  const [deleting, setDeleting] = useState<Medicine | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(queryText.trim()), 300);
    return () => clearTimeout(timer);
  }, [queryText]);

  useEffect(() => {
    setPage(0);
  }, [debounced, statusParam, category, sort]);

  const medicines = useQuery({
    queryKey: ["medicines", householdId, debounced, statusParam, category, sort, page],
    queryFn: () =>
      api.get<PageResponse<Medicine>>("/medicines", {
        householdId,
        q: debounced || undefined,
        status: statusParam || undefined,
        category: category || undefined,
        page,
        size: 12,
        sort,
      }),
    enabled: !!householdId,
    placeholderData: keepPreviousData,
  });

  const summary = useQuery({
    queryKey: ["expiry-summary", householdId],
    queryFn: () => api.get<ExpirySummary>("/medicines/expiry-summary", { householdId }),
    enabled: !!householdId,
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/medicines/${id}`),
    onSuccess: () => {
      toast.success("Medicine removed from the cabinet");
      setDeleting(null);
      queryClient.invalidateQueries({ queryKey: ["medicines"] });
      queryClient.invalidateQueries({ queryKey: ["expiry-summary"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  function setStatus(value: string) {
    const next = new URLSearchParams(searchParams);
    if (value) next.set("status", value);
    else next.delete("status");
    setSearchParams(next, { replace: true });
  }

  const hasFilters = debounced !== "" || statusParam !== "" || category !== "";
  const isFirstLoad = medicines.isLoading || householdLoading;

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Medicines"
        description="Every medicine recorded in your household cabinet, with the expiry date you confirmed."
        actions={
          canWrite ? (
            <>
              <Button asChild variant="outline">
                <Link to="/app/scan">
                  <ScanLine /> Scan Medicine
                </Link>
              </Button>
              <Button asChild>
                <Link to="/app/medicines/new">
                  <Plus /> Add Medicine
                </Link>
              </Button>
            </>
          ) : undefined
        }
      />

      {household?.myRole === "VIEWER" && (
        <Callout tone="info">You have view-only access to this household. Ask a household admin if you need to change records.</Callout>
      )}

      {/* Filter chips */}
      <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {FILTERS.map((filter) => {
          const active = statusParam === filter.value;
          const count = summary.data ? summary.data[filter.key] : undefined;
          return (
            <button
              key={filter.value || "all"}
              type="button"
              onClick={() => setStatus(filter.value)}
              className={cn(
                "flex shrink-0 cursor-pointer items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface text-muted-foreground hover:text-foreground",
              )}
              aria-pressed={active}
            >
              {filter.label}
              {count !== undefined && (
                <span className={cn("tabular rounded-full px-1.5 text-xs", active ? "bg-white/20" : "bg-secondary")}>{count}</span>
              )}
            </button>
          );
        })}
      </div>

      {/* Search + filters */}
      <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={queryText}
            onChange={(event) => setQueryText(event.target.value)}
            placeholder="Search by name, brand, manufacturer or strength"
            className="pl-9"
            aria-label="Search medicines"
          />
        </div>
        <Select value={category} onChange={(event) => setCategory(event.target.value)} aria-label="Filter by category" className="sm:w-52">
          <option value="">All categories</option>
          {MEDICINE_CATEGORIES.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </Select>
        <Select value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Sort medicines" className="sm:w-48">
          <option value="expiryDate,asc">Expiry date (earliest)</option>
          <option value="name,asc">Name (A–Z)</option>
          <option value="createdAt,desc">Recently added</option>
          <option value="quantity,desc">Quantity (high to low)</option>
        </Select>
      </div>

      {isFirstLoad && <LoadingList rows={5} />}
      {medicines.isError && <ErrorState error={medicines.error} onRetry={() => medicines.refetch()} />}

      {medicines.data && (
        <>
          {medicines.data.content.length === 0 ? (
            hasFilters ? (
              <EmptyState
                icon={Search}
                title="No medicines match these filters"
                description="Try a different search term, category or expiry filter."
                action={
                  <Button
                    variant="outline"
                    onClick={() => {
                      setQueryText("");
                      setCategory("");
                      setStatus("");
                    }}
                  >
                    Clear filters
                  </Button>
                }
              />
            ) : (
              <EmptyState
                icon={Pill}
                title="Your medicine cabinet is empty"
                description="Add the medicines in your home to start tracking expiry dates, getting reminders and planning safe collection."
                action={
                  canWrite ? (
                    <>
                      <Button asChild>
                        <Link to="/app/medicines/new">
                          <Plus /> Add your first medicine
                        </Link>
                      </Button>
                      <Button asChild variant="outline">
                        <Link to="/app/scan">Scan a pack instead</Link>
                      </Button>
                    </>
                  ) : undefined
                }
              />
            )
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {medicines.data.content.map((medicine) => (
                <MedicineCard
                  key={medicine.id}
                  medicine={medicine}
                  canWrite={canWrite}
                  onDelete={() => setDeleting(medicine)}
                />
              ))}
            </div>
          )}

          {medicines.data.totalPages > 1 && (
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">
                Page {medicines.data.page + 1} of {medicines.data.totalPages} · {medicines.data.totalElements} medicine(s)
              </p>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>
                  <ChevronLeft /> Previous
                </Button>
                <Button variant="outline" size="sm" disabled={page + 1 >= medicines.data.totalPages} onClick={() => setPage((p) => p + 1)}>
                  Next <ChevronRight />
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Remove this medicine from the cabinet?"
        description={
          <>
            <span className="font-medium text-foreground">{deleting?.name}</span> will be removed from your household cabinet and will no longer receive expiry reminders. Its lifecycle passport history is kept for audit purposes.
          </>
        }
        confirmLabel="Remove medicine"
        destructive
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
      />
    </div>
  );
}

function MedicineCard({ medicine, canWrite, onDelete }: { medicine: Medicine; canWrite: boolean; onDelete: () => void }) {
  const meta = EXPIRY_META[medicine.expiryStatus];
  const subtitle = [medicine.strength, medicine.dosageForm ? medicine.dosageForm.toLowerCase() : null, medicine.brand].filter(Boolean).join(" · ");
  return (
    <Card className="flex h-full flex-col p-4 transition-shadow hover:shadow-float">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <Link to={`/app/medicines/${medicine.id}`} className="line-clamp-2 text-[15px] font-semibold leading-snug hover:text-primary">
            {medicine.name}
          </Link>
          {subtitle && <p className="mt-0.5 truncate text-xs text-muted-foreground">{subtitle}</p>}
        </div>
        <StatusBadge kind="expiry" status={medicine.expiryStatus} className="shrink-0" />
      </div>

      <div className="mt-4 space-y-2 text-sm">
        <p className="flex items-center gap-2 text-muted-foreground">
          <CalendarDays className="size-4 shrink-0" />
          {medicine.expiryDate ? (
            <span>
              Expires <span className="font-medium text-foreground">{formatMonthYear(medicine.expiryDate)}</span>
              {medicine.daysToExpiry !== null && <span className="text-xs"> · {formatRelativeDays(medicine.daysToExpiry)}</span>}
            </span>
          ) : (
            <span>No expiry date recorded</span>
          )}
        </p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span>
            {medicine.quantity} {medicine.unit}
          </span>
          <span>·</span>
          <span>{CATEGORY_LABELS[medicine.category]}</span>
          {medicine.assignedMemberName && (
            <>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <User className="size-3" /> {medicine.assignedMemberName}
              </span>
            </>
          )}
          {medicine.demo && <DemoBadge />}
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-border pt-3">
        <Link to={`/app/medicines/${medicine.id}`} className="text-sm font-medium text-primary underline-offset-4 hover:underline">
          Open details
        </Link>
        {canWrite && (
          <div className="flex items-center gap-1">
            <Button asChild variant="ghost" size="icon-sm" aria-label={`Edit ${medicine.name}`} title="Edit">
              <Link to={`/app/medicines/${medicine.id}/edit`}>
                <Pencil />
              </Link>
            </Button>
            <Button variant="ghost" size="icon-sm" onClick={onDelete} aria-label={`Remove ${medicine.name}`} title="Remove" className="text-destructive hover:bg-destructive-soft [&_svg]:text-destructive">
              <Trash2 />
            </Button>
          </div>
        )}
      </div>
      <span className="sr-only">{meta.label}</span>
    </Card>
  );
}
