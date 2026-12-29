import { useEffect, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState, LoadingList } from "@/components/ui/query-state";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { formatDateTime } from "@/lib/date";
import type { AuditLogEntry, PageResponse } from "@/types/api";

export function AdminAuditPage() {
  const [queryText, setQueryText] = useState("");
  const [debounced, setDebounced] = useState("");
  const [page, setPage] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(queryText.trim()), 300);
    return () => clearTimeout(timer);
  }, [queryText]);

  useEffect(() => setPage(0), [debounced]);

  const logs = useQuery({
    queryKey: ["admin-audit", debounced, page],
    queryFn: () => api.get<PageResponse<AuditLogEntry>>("/admin/audit-logs", { action: debounced || undefined, page, size: 20 }),
    placeholderData: keepPreviousData,
  });

  return (
    <div className="space-y-6">
      <PageHeader title="Audit logs" description="Append-only record of sensitive operations: partner verification, user status, compliance gates, disposal outcomes and prescription access." />

      <div className="relative sm:max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={queryText} onChange={(event) => setQueryText(event.target.value)} placeholder="Filter by action, e.g. PARTNER_ or COMPLIANCE" className="pl-9" aria-label="Filter audit logs by action" />
      </div>

      {logs.isLoading && <LoadingList rows={5} />}
      {logs.isError && <ErrorState error={logs.error} onRetry={() => logs.refetch()} />}

      {logs.data && (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>When</TableHead>
                  <TableHead>Actor</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Target</TableHead>
                  <TableHead>Summary</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.data.content.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{formatDateTime(log.createdAt)}</TableCell>
                    <TableCell>
                      <p className="text-sm font-medium">{log.actorEmail ?? log.actorRole ?? "system"}</p>
                      <p className="text-xs text-muted-foreground">{log.actorRole ?? "—"}</p>
                    </TableCell>
                    <TableCell>
                      <Badge tone="secondary">{log.action}</Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {log.targetType ?? "—"}
                      {log.targetId ? <span className="block font-mono">{log.targetId.slice(0, 12)}</span> : null}
                    </TableCell>
                    <TableCell className="max-w-md text-sm leading-relaxed">{log.summary}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {logs.data.content.length === 0 && <p className="p-8 text-center text-sm text-muted-foreground">No audit entries match this filter.</p>}
            <div className="flex items-center justify-between gap-3 border-t border-border p-3 sm:px-5">
              <p className="text-xs text-muted-foreground">
                {logs.data.totalElements} entr{logs.data.totalElements === 1 ? "y" : "ies"} · Page {logs.data.page + 1} of {Math.max(logs.data.totalPages, 1)}
              </p>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>
                  <ChevronLeft /> Previous
                </Button>
                <Button variant="outline" size="sm" disabled={page + 1 >= logs.data.totalPages} onClick={() => setPage((p) => p + 1)}>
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
