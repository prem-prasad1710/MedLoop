import type { Role, User } from "@/types/api";

/** Landing route for a signed-in user, based on their primary role. */
export function homePathFor(user: User | null): string {
  if (!user) return "/login";
  const has = (role: Role) => user.roles.includes(role);
  if (has("CONSUMER")) return "/app";
  if (has("PHARMACY_PARTNER") || has("PHARMACIST")) return "/app/partner/pharmacy";
  if (has("DELIVERY_PARTNER")) return "/app/partner/delivery";
  if (has("COLLECTION_PARTNER")) return "/app/collections";
  if (has("OPERATIONS_ADMIN") || has("SUPER_ADMIN")) return "/admin";
  return "/app/settings";
}
