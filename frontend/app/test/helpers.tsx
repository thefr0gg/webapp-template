import { render } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { Toaster } from "~/components/ui/sonner";
import { AuthProvider } from "~/lib/auth";
import type { User } from "~/lib/types";

export const USER: User = {
  id: "u1",
  email: "me@example.com",
  is_active: true,
  created_at: "2026-01-01T00:00:00Z",
};

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export function LocationDisplay() {
  return <div data-testid="location">{useLocation().pathname}</div>;
}

/** Render `ui` at `path` inside a router + AuthProvider, with a location probe. */
export function renderApp(ui: React.ReactNode, { path = "/" } = {}) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <Routes>
          <Route path="*" element={ui} />
        </Routes>
        <LocationDisplay />
        <Toaster />
      </AuthProvider>
    </MemoryRouter>
  );
}

export function signedIn() {
  localStorage.setItem("access_token", "a1");
  localStorage.setItem("refresh_token", "r1");
}
