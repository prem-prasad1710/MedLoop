import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight, ShoppingBag, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DemoBadge } from "@/components/ui/callout";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState, LoadingList } from "@/components/ui/query-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { api } from "@/lib/api";
import { formatDate, formatINR } from "@/lib/date";
import { ORDER_STATUS_META } from "@/lib/format";
import type { Order, OrderStatus, PageResponse } from "@/types/api";

const STATUS_OPTIONS = Object.keys(ORDER_STATUS_META) as OrderStatus[];

export function OrdersPage() {
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(0);

  const orders = useQuery({
    queryKey: ["orders", status, page],
    queryFn: () => api.get<PageResponse<Order>>("/orders", { status: status || undefined, page, size: 10 }),
    placeholderData: keepPreviousData,
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Orders"
        description="Medicines ordered from verified pharmacy partners."
        actions={
          <Button asChild variant="outline">
            <Link to="/app/pharmacy">
              <Store /> Find a pharmacy
            </Link>
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <Select
          value={status}
          onChange={(event) => {
            setStatus(event.target.value);
            setPage(0);
          }}
          aria-label="Filter orders by status"
          className="w-full sm:w-64"
        >
          <option value="">All statuses</option>
          {STATUS_OPTIONS.map((option) => (
            <option key={option} value={option}>
              {ORDER_STATUS_META[option].label}
            </option>
          ))}
        </Select>
        {orders.data && <p className="text-sm text-muted-foreground">{orders.data.totalElements} order(s)</p>}
      </div>

      {orders.isLoading && <LoadingList rows={3} />}
      {orders.isError && <ErrorState error={orders.error} onRetry={() => orders.refetch()} />}

      {orders.data && (
        <>
          {orders.data.content.length === 0 ? (
            <EmptyState
              icon={ShoppingBag}
              title={status ? "No orders with this status" : "No orders yet"}
              description="When you order from a verified pharmacy partner, your order and its delivery progress will appear here."
              action={
                <Button asChild>
                  <Link to="/app/pharmacy">Browse pharmacies</Link>
                </Button>
              }
            />
          ) : (
            <div className="space-y-3">
              {orders.data.content.map((order) => (
                <Link key={order.id} to={`/app/orders/${order.id}`} className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <Card className="p-4 transition-all hover:border-primary/40 hover:shadow-float sm:p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <p className="flex items-center gap-2 text-sm font-semibold">
                          {order.orderNumber}
                          {order.demo && <DemoBadge />}
                        </p>
                        <p className="text-sm text-muted-foreground">{order.pharmacyName}</p>
                      </div>
                      <StatusBadge kind="order" status={order.status} />
                    </div>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span>
                        {formatDate(order.placedAt)} · {order.items.reduce((sum, item) => sum + item.quantity, 0)} item(s)
                      </span>
                      <span className="tabular text-sm font-semibold text-foreground">{formatINR(order.total)}</span>
                    </div>
                  </Card>
                </Link>
              ))}
            </div>
          )}
          {orders.data.totalPages > 1 && (
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">
                Page {orders.data.page + 1} of {orders.data.totalPages}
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
          )}
        </>
      )}
    </div>
  );
}
