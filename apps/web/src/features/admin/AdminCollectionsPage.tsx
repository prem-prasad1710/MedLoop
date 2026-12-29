import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DemoBadge } from "@/components/ui/callout";
import { Select } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState, LoadingList } from "@/components/ui/query-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/date";
import { COLLECTION_STATUS_META } from "@/lib/format";
import type { CollectionRequest, CollectionStatus, PageResponse } from "@/types/api";

const STATUSES = Object.keys(COLLECTION_STATUS_META) as CollectionStatus[];

export function AdminCollectionsPage() {
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(0);

  const collections = useQuery({
    queryKey: ["admin-collections", status, page],
    queryFn: () => api.get<PageResponse<CollectionRequest>>("/admin/collections", { status: status || undefined, page, size: 15 }),
    placeholderData: keepPreviousData,
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Collections"
        description="Monitor collection requests. Open a request to review its timeline and verify the final disposal outcome once a facility confirms receipt."
      />

      <Select
        value={status}
        onChange={(event) => {
          setStatus(event.target.value);
          setPage(0);
        }}
        className="w-full sm:w-64"
        aria-label="Filter collections by status"
      >
        <option value="">All statuses</option>
        {STATUSES.map((s) => (
          <option key={s} value={s}>
            {COLLECTION_STATUS_META[s].label}
          </option>
        ))}
      </Select>

      {collections.isLoading && <LoadingList rows={5} />}
      {collections.isError && <ErrorState error={collections.error} onRetry={() => collections.refetch()} />}

      {collections.data && (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Request</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead>Partner</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Requested</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {collections.data.content.map((request) => (
                  <TableRow key={request.id}>
                    <TableCell>
                      <p className="flex items-center gap-2 font-medium">
                        #{request.id.slice(-6).toUpperCase()} {request.partner?.demo && <DemoBadge />}
                      </p>
                      <p className="text-xs text-muted-foreground">Household {request.householdId.slice(-6).toUpperCase()} · {request.pickupAddress.state}</p>
                    </TableCell>
                    <TableCell className="max-w-[260px]">
                      <p className="truncate text-sm">{request.items.map((item) => `${item.medicineName} × ${item.quantity}`).join(", ")}</p>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{request.partner?.name ?? "—"}</TableCell>
                    <TableCell>
                      <StatusBadge kind="collection" status={request.status} />
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-sm text-muted-foreground">{formatDate(request.createdAt)}</TableCell>
                    <TableCell className="text-right">
                      <Button asChild size="sm" variant="outline">
                        <Link to={`/app/collections/${request.id}`}>
                          Open <ArrowRight />
                        </Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {collections.data.content.length === 0 && <p className="p-8 text-center text-sm text-muted-foreground">No collection requests match this filter.</p>}
            <div className="flex items-center justify-between gap-3 border-t border-border p-3 sm:px-5">
              <p className="text-xs text-muted-foreground">
                {collections.data.totalElements} request(s) · Page {collections.data.page + 1} of {Math.max(collections.data.totalPages, 1)}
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
          </CardContent>
        </Card>
      )}
    </div>
  );
}
