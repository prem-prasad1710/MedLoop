import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { CalendarDays, ChevronLeft, ChevronRight, ClipboardList, Plus, Recycle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Callout, DemoBadge } from "@/components/ui/callout";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState, LoadingList } from "@/components/ui/query-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/date";
import { COLLECTION_STATUS_META } from "@/lib/format";
import { useAuth } from "@/lib/auth";
import type { CollectionRequest, CollectionStatus, PageResponse } from "@/types/api";

const STATUS_OPTIONS = Object.keys(COLLECTION_STATUS_META) as CollectionStatus[];

export function CollectionsPage() {
  const { hasRole } = useAuth();
  const isConsumer = hasRole("CONSUMER");
  const isCollectorOnly = !isConsumer && hasRole("COLLECTION_PARTNER");
  const isAdmin = hasRole("OPERATIONS_ADMIN", "SUPER_ADMIN");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(0);

  const collections = useQuery({
    queryKey: ["collections", status, page],
    queryFn: () =>
      api.get<PageResponse<CollectionRequest>>("/collections", {
        status: status || undefined,
        page,
        size: 10,
      }),
    placeholderData: keepPreviousData,
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title={isCollectorOnly ? "Collection portal" : isConsumer ? "Collection tracking" : "Collections"}
        description={
          isCollectorOnly
            ? "Assigned collection requests. Schedule pickups, confirm handovers and record facility receipt."
            : "Follow every collection request from submission to a verified disposal outcome."
        }
        actions={
          isConsumer ? (
            <Button asChild>
              <Link to="/app/collection">
                <Plus /> New request
              </Link>
            </Button>
          ) : undefined
        }
      />

      {isCollectorOnly && (
        <Callout tone="info" title="Your role is limited to authorised logistics">
          As a collection partner you schedule pickups, confirm the physical handover and record receipt at an authorised facility. Only operations admins verify the final disposal outcome.
        </Callout>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Select
          value={status}
          onChange={(event) => {
            setStatus(event.target.value);
            setPage(0);
          }}
          aria-label="Filter by status"
          className="w-full sm:w-64"
        >
          <option value="">All statuses</option>
          {STATUS_OPTIONS.map((option) => (
            <option key={option} value={option}>
              {COLLECTION_STATUS_META[option].label}
            </option>
          ))}
        </Select>
        {collections.data && <p className="text-sm text-muted-foreground">{collections.data.totalElements} request(s)</p>}
      </div>

      {collections.isLoading && <LoadingList rows={4} />}
      {collections.isError && <ErrorState error={collections.error} onRetry={() => collections.refetch()} />}

      {collections.data && (
        <>
          {collections.data.content.length === 0 ? (
            <EmptyState
              icon={isCollectorOnly ? ClipboardList : Recycle}
              title={isCollectorOnly ? "No assigned collections" : "No collection requests yet"}
              description={
                isCollectorOnly
                  ? "When a household requests collection in a state you cover, it will appear here."
                  : "Register unused or expired medicines from your cabinet for collection through an authorised partner — where collection is available for your state."
              }
              action={
                isConsumer ? (
                  <Button asChild>
                    <Link to="/app/collection">
                      <Plus /> Request safe collection
                    </Link>
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="space-y-3">
              {collections.data.content.map((request) => (
                <Link key={request.id} to={`/app/collections/${request.id}`} className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <Card className="p-4 transition-all hover:border-primary/40 hover:shadow-float sm:p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <p className="flex items-center gap-2 text-sm font-semibold">
                          Request #{request.id.slice(-6).toUpperCase()}
                          {request.partner?.demo && <DemoBadge />}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {request.items.map((item) => `${item.medicineName} × ${item.quantity}`).join(", ")}
                        </p>
                      </div>
                      <StatusBadge kind="collection" status={request.status} />
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarDays className="size-3.5" /> Requested {formatDate(request.createdAt)}
                      </span>
                      <span>
                        {request.partner ? `Partner: ${request.partner.name}` : "Awaiting an authorised partner"}
                      </span>
                      {request.scheduledFor && (
                        <span>
                          Pickup: {formatDate(request.scheduledFor)} · {request.scheduledSlot}
                        </span>
                      )}
                      {isAdmin && <span>Household: {request.householdId.slice(-6).toUpperCase()}</span>}
                    </div>
                  </Card>
                </Link>
              ))}
            </div>
          )}

          {collections.data.totalPages > 1 && (
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">
                Page {collections.data.page + 1} of {collections.data.totalPages}
              </p>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>
                  <ChevronLeft /> Previous
                </Button>
                <Button variant="outline" size="sm" disabled={page + 1 >= collections.data.totalPages} onClick={() => setPage((p) => p + 1)}>
                  Next <ChevronRight />
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
