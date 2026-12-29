import { useEffect, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Search, UserX, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DemoBadge } from "@/components/ui/callout";
import { Input, Select } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState, LoadingList } from "@/components/ui/query-state";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate } from "@/lib/date";
import { ROLE_LABELS } from "@/lib/format";
import type { PageResponse, Role, User } from "@/types/api";

const ROLES = Object.keys(ROLE_LABELS) as Role[];

export function AdminUsersPage() {
  const { user: me } = useAuth();
  const queryClient = useQueryClient();
  const [queryText, setQueryText] = useState("");
  const [debounced, setDebounced] = useState("");
  const [role, setRole] = useState("");
  const [page, setPage] = useState(0);
  const [target, setTarget] = useState<User | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(queryText.trim()), 300);
    return () => clearTimeout(timer);
  }, [queryText]);

  useEffect(() => setPage(0), [debounced, role]);

  const users = useQuery({
    queryKey: ["admin-users", debounced, role, page],
    queryFn: () => api.get<PageResponse<User>>("/admin/users", { q: debounced || undefined, role: role || undefined, page, size: 15 }),
    placeholderData: keepPreviousData,
  });

  const setStatus = useMutation({
    mutationFn: (target: User) => api.patch<User>(`/admin/users/${target.id}/status`, { enabled: !target.enabled, reason: target.enabled ? "Disabled by operations" : "Re-enabled by operations" }),
    onSuccess: (updated) => {
      toast.success(updated.enabled ? "User enabled" : "User disabled");
      setTarget(null);
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  return (
    <div className="space-y-6">
      <PageHeader title="Users" description="Search accounts and enable or disable access. Every status change is audited." />

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={queryText} onChange={(event) => setQueryText(event.target.value)} placeholder="Search by name, email or phone" className="pl-9" aria-label="Search users" />
        </div>
        <Select value={role} onChange={(event) => setRole(event.target.value)} className="sm:w-56" aria-label="Filter by role">
          <option value="">All roles</option>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {ROLE_LABELS[r]}
            </option>
          ))}
        </Select>
      </div>

      {users.isLoading && <LoadingList rows={5} />}
      {users.isError && <ErrorState error={users.error} onRetry={() => users.refetch()} />}

      {users.data && (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Roles</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Joined</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.data.content.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell>
                      <p className="flex items-center gap-2 font-medium">
                        {user.fullName} {user.demo && <DemoBadge />}
                      </p>
                      <p className="text-xs text-muted-foreground">{user.email}</p>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">{user.phone}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {user.roles.map((r) => (
                          <Badge key={r} tone="secondary">
                            {ROLE_LABELS[r] ?? r}
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col items-start gap-1">
                        <Badge tone={user.enabled ? "success" : "danger"}>{user.enabled ? "Enabled" : "Disabled"}</Badge>
                        {!user.phoneVerified && <span className="text-[11px] text-muted-foreground">Phone unverified</span>}
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">{formatDate(user.createdAt)}</TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={user.id === me?.id}
                        onClick={() => setTarget(user)}
                      >
                        {user.enabled ? <UserX /> : <UserCheck />} {user.enabled ? "Disable" : "Enable"}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {users.data.content.length === 0 && <p className="p-8 text-center text-sm text-muted-foreground">No users match these filters.</p>}
            <div className="flex items-center justify-between gap-3 border-t border-border p-3 sm:px-5">
              <p className="text-xs text-muted-foreground">
                {users.data.totalElements} user(s) · Page {users.data.page + 1} of {Math.max(users.data.totalPages, 1)}
              </p>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>
                  <ChevronLeft /> Previous
                </Button>
                <Button variant="outline" size="sm" disabled={page + 1 >= users.data.totalPages} onClick={() => setPage((p) => p + 1)}>
                  Next <ChevronRight />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <ConfirmDialog
        open={!!target}
        onOpenChange={(open) => !open && setTarget(null)}
        title={target?.enabled ? "Disable this account?" : "Re-enable this account?"}
        description={
          target?.enabled ? (
            <>
              <span className="font-medium text-foreground">{target.fullName}</span> ({target.email}) will no longer be able to sign in or use MedLoop until re-enabled.
            </>
          ) : (
            <>
              <span className="font-medium text-foreground">{target?.fullName}</span> ({target?.email}) will be able to sign in again.
            </>
          )
        }
        confirmLabel={target?.enabled ? "Disable account" : "Enable account"}
        destructive={!!target?.enabled}
        loading={setStatus.isPending}
        onConfirm={() => target && setStatus.mutate(target)}
      />
    </div>
  );
}
