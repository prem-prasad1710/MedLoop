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
import { formatDateTime, formatINR } from "@/lib/date";
import { ORDER_STATUS_META } from "@/lib/format";
import type { Order, OrderStatus, PageResponse } from "@/types/api";

const STATUSES = Object.keys(ORDER_STATUS_META) as OrderStatus[];

export function AdminOrdersPage() {
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(0);

  const orders = useQuery({
    queryKey: ["admin-orders", status, page],
    queryFn: () => api.get<PageResponse<Order>>("/admin/orders", { status: status || undefined, page, size: 15 }),
    placeholderData: keepPreviousData,
  });

  return (
    <div className="space-y-6">
      <PageHeader title="Orders" description="Monitor orders placed with verified pharmacy partners, including prescription and payment state." />

      <Select
        value={status}
        onChange={(event) => {
          setStatus(event.target.value);
          setPage(0);
        }}
        className="w-full sm:w-64"
        aria-label="Filter orders by status"
      >
        <option value="">All statuses</option>
        {STATUSES.map((s) => (
          <option key={s} value={s}>
            {ORDER_STATUS_META[s].label}
          </option>
        ))}
      </Select>

      {orders.isLoading && <LoadingList rows={5} />}
      {orders.isError && <ErrorState error={orders.error} onRetry={() => orders.refetch()} />}

      {orders.data && (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order</TableHead>
                  <TableHead>Pharmacy</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Placed</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.data.content.map((order) => (
                  <TableRow key={order.id}>
                    <TableCell>
                      <p className="flex items-center gap-2 font-medium">
                        {order.orderNumber} {order.demo && <DemoBadge />}
                      </p>
                      <p className="text-xs text-muted-foreground">Payment: {order.payment?.status ?? "—"}</p>
                    </TableCell>
                    <TableCell className="text-sm">{order.pharmacyName}</TableCell>
                    <TableCell className="max-w-[240px]">
                      <p className="truncate text-sm">{order.items.map((item) => `${item.name} × ${item.quantity}`).join(", ")}</p>
                    </TableCell>
                    <TableCell className="tabular whitespace-nowrap text-sm font-medium">{formatINR(order.total)}</TableCell>
                    <TableCell>
                      <StatusBadge kind="order" status={order.status} />
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-sm text-muted-foreground">{formatDateTime(order.placedAt)}</TableCell>
                    <TableCell className="text-right">
                      <Button asChild size="sm" variant="outline">
                        <Link to={`/app/orders/${order.id}`}>
                          Open <ArrowRight />
                        </Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {orders.data.content.length === 0 && <p className="p-8 text-center text-sm text-muted-foreground">No orders match this filter.</p>}
            <div className="flex items-center justify-between gap-3 border-t border-border p-3 sm:px-5">
              <p className="text-xs text-muted-foreground">
                {orders.data.totalElements} order(s) · Page {orders.data.page + 1} of {Math.max(orders.data.totalPages, 1)}
              </p>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>
                  <ChevronLeft /> Previous
                </Button>
                <Button variant="outline" size="sm" disabled={page + 1 >= orders.data.totalPages} onClick={() => setPage((p) => p + 1)}>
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
