/**
 * Header / Footer
 */

import { LayoutDashboard, LogIn, LogOut, UserPlus } from "lucide-react";
import { Link, NavLink, useNavigate } from "react-router";
import { useAuth } from "~/lib/auth";
import { Button } from "./common";

const navLink = ({ isActive }: { isActive: boolean }) =>
  `focus-ring rounded inline-flex items-center gap-1.5 font-medium ${isActive ? "text-primary-600" : "text-gray-700 hover:text-gray-900"}`;

export function Header() {
  const { status, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <header className="bg-white shadow-sm">
      <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between">
        <Link to="/" className="focus-ring rounded text-2xl font-bold text-primary-600">
          webapp-template
        </Link>

        <div className="flex items-center gap-4 min-h-9">
          {status === "authenticated" && (
            <>
              <NavLink to="/dashboard" className={navLink}>
                <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                Dashboard
              </NavLink>
              <Button onClick={handleLogout} variant="secondary" size="sm">
                <LogOut className="h-4 w-4 mr-1.5" aria-hidden="true" />
                Sign out
              </Button>
            </>
          )}
          {status === "anonymous" && (
            <>
              <NavLink to="/login" className={navLink}>
                <LogIn className="h-4 w-4" aria-hidden="true" />
                Sign in
              </NavLink>
              <NavLink to="/register" className={navLink}>
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                Create account
              </NavLink>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="bg-gray-100 py-8 mt-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <p className="text-gray-600 text-sm text-center">
          © {new Date().getFullYear()} webapp-template. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
