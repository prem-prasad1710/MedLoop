import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FullPageSpinner } from "@/components/ui/spinner";
import { homePathFor } from "@/components/layout/home-path";
import { useAuth } from "@/lib/auth";
import type { Role } from "@/types/api";

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <FullPageSpinner label="Checking your session…" />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return <>{children}</>;
}

export function RoleRoute({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (!roles.some((role) => user.roles.includes(role))) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center px-6 text-center">
        <div className="flex size-12 items-center justify-center rounded-xl bg-warning-soft text-warning-foreground">
          <ShieldAlert className="size-6" />
        </div>
        <h1 className="mt-4 text-xl font-semibold">You don't have access to this area</h1>
        <p className="mt-2 max-w-md text-sm text-muted-foreground">
          This section is limited to verified partner or operations accounts. If you believe this is a mistake, contact your MedLoop administrator.
        </p>
        <Button asChild className="mt-5">
          <a href={homePathFor(user)}>Go to my dashboard</a>
        </Button>
      </div>
    );
  }
  return <>{children}</>;
}
