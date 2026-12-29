import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { Household, PublicConfig } from "@/types/api";

export function usePublicConfig() {
  return useQuery({
    queryKey: ["public-config"],
    queryFn: () => api.get<PublicConfig>("/public/config"),
    staleTime: 5 * 60 * 1000,
  });
}

export function useHouseholds() {
  return useQuery({
    queryKey: ["households"],
    queryFn: () => api.get<Household[]>("/households"),
  });
}

/** The user's primary household (the one they administer, else the first one). */
export function usePrimaryHousehold() {
  const query = useHouseholds();
  const household: Household | undefined = query.data
    ? (query.data.find((h) => h.myRole === "ADMIN") ?? query.data[0])
    : undefined;
  return { ...query, household };
}

export function useUnreadNotifications() {
  return useQuery({
    queryKey: ["notifications", "unread"],
    queryFn: () => api.get<import("@/types/api").AppNotification[]>("/notifications", { unreadOnly: true }),
    refetchInterval: 60_000,
  });
}
