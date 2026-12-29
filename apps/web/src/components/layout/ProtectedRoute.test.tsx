import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Role, User } from "@/types/api";

const mockUseAuth = vi.fn();
vi.mock("@/lib/auth", () => ({ useAuth: () => mockUseAuth() }));

import { ProtectedRoute, RoleRoute } from "./ProtectedRoute";

function userWithRoles(roles: Role[]): User {
  return {
    id: "u1",
    fullName: "Test User",
    email: "test@example.com",
    phone: "9000000000",
    roles,
    enabled: true,
    phoneVerified: true,
    notificationPreferences: { expiryReminders: true, collectionUpdates: true, orderUpdates: true, rewardUpdates: true },
    demo: false,
    createdAt: "2026-01-01T00:00:00Z",
  };
}

describe("route guards", () => {
  beforeEach(() => mockUseAuth.mockReset());

  it("redirects unauthenticated visitors to /login", async () => {
    mockUseAuth.mockReturnValue({ user: null, loading: false, hasRole: () => false });
    render(
      <MemoryRouter initialEntries={["/app"]}>
        <Routes>
          <Route path="/login" element={<p>Login page</p>} />
          <Route path="/app" element={<ProtectedRoute><p>Secret</p></ProtectedRoute>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByText("Login page")).toBeInTheDocument();
    expect(screen.queryByText("Secret")).not.toBeInTheDocument();
  });

  it("shows a session check spinner while auth is loading", () => {
    mockUseAuth.mockReturnValue({ user: null, loading: true, hasRole: () => false });
    render(
      <MemoryRouter initialEntries={["/app"]}>
        <Routes>
          <Route path="/app" element={<ProtectedRoute><p>Secret</p></ProtectedRoute>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText(/Checking your session/i)).toBeInTheDocument();
  });

  it("blocks a consumer from operations/admin-only routes", () => {
    mockUseAuth.mockReturnValue({ user: userWithRoles(["CONSUMER"]), loading: false, hasRole: (...roles: Role[]) => roles.includes("CONSUMER") });
    render(
      <MemoryRouter initialEntries={["/admin"]}>
        <Routes>
          <Route path="/admin" element={<RoleRoute roles={["OPERATIONS_ADMIN", "SUPER_ADMIN"]}><p>Admin console</p></RoleRoute>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText("You don't have access to this area")).toBeInTheDocument();
    expect(screen.queryByText("Admin console")).not.toBeInTheDocument();
  });

  it("allows an operations admin into the console", () => {
    mockUseAuth.mockReturnValue({ user: userWithRoles(["OPERATIONS_ADMIN"]), loading: false, hasRole: (...roles: Role[]) => roles.includes("OPERATIONS_ADMIN") });
    render(
      <MemoryRouter initialEntries={["/admin"]}>
        <Routes>
          <Route path="/admin" element={<RoleRoute roles={["OPERATIONS_ADMIN", "SUPER_ADMIN"]}><p>Admin console</p></RoleRoute>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText("Admin console")).toBeInTheDocument();
  });
});
