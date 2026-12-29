import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCheck } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { api } from "@/lib/api";
import { formatRelativeTime } from "@/lib/time";
import { useUnreadNotifications } from "@/lib/hooks";
import type { AppNotification } from "@/types/api";
import { cn } from "@/lib/utils";

export function NotificationBell() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: notifications = [] } = useUnreadNotifications();

  const markAll = useMutation({
    mutationFn: () => api.post("/notifications/read-all"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });

  async function openNotification(notification: AppNotification) {
    try {
      await api.post(`/notifications/${notification.id}/read`);
    } catch {
      // Non-blocking: navigation continues even if marking read fails.
    }
    queryClient.invalidateQueries({ queryKey: ["notifications"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    if (notification.collectionId) navigate(`/app/collections/${notification.collectionId}`);
    else if (notification.orderId) navigate(`/app/orders/${notification.orderId}`);
    else if (notification.medicineId) navigate(`/app/medicines/${notification.medicineId}`);
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={`Notifications${notifications.length ? `, ${notifications.length} unread` : ""}`}>
          <Bell />
          {notifications.length > 0 && (
            <span className="absolute right-1.5 top-1.5 flex min-w-[18px] items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold leading-[18px] text-destructive-foreground">
              {notifications.length > 9 ? "9+" : notifications.length}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-[min(92vw,360px)] p-0">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div>
            <p className="text-sm font-semibold">Notifications</p>
            <p className="text-xs text-muted-foreground">{notifications.length} unread</p>
          </div>
          {notifications.length > 0 && (
            <Button variant="ghost" size="sm" onClick={() => markAll.mutate()} disabled={markAll.isPending}>
              <CheckCheck /> Mark all read
            </Button>
          )}
        </div>
        <div className="max-h-[70vh] overflow-y-auto">
          {notifications.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-muted-foreground">
              You're all caught up. Expiry reminders and updates will appear here.
            </div>
          ) : (
            notifications.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => openNotification(n)}
                className={cn("block w-full cursor-pointer border-b border-border px-4 py-3 text-left transition-colors last:border-0 hover:bg-secondary focus-visible:outline-none focus-visible:bg-secondary")}
              >
                <p className="text-sm font-medium leading-snug">{n.title}</p>
                <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">{n.message}</p>
                <p className="mt-1.5 text-[11px] text-muted-foreground/80">{formatRelativeTime(n.createdAt)}</p>
              </button>
            ))
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
