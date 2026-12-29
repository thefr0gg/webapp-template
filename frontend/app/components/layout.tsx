/**
 * Header / Footer
 */

import { Link, NavLink, useNavigate } from "react-router";
import { useAuth } from "~/lib/auth";
import { Button } from "./common";

const navLink = ({ isActive }: { isActive: boolean }) =>
  `font-medium ${isActive ? "text-primary-600" : "text-gray-700 hover:text-gray-900"}`;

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
        <Link to="/" className="text-2xl font-bold text-primary-600">
          webapp-template
        </Link>

        <div className="flex items-center gap-4 min-h-9">
          {status === "authenticated" && (
            <>
              <NavLink to="/dashboard" className={navLink}>
                Dashboard
              </NavLink>
              <Button onClick={handleLogout} variant="secondary" size="sm">
                Logout
              </Button>
            </>
          )}
          {status === "anonymous" && (
            <>
              <NavLink to="/login" className={navLink}>
                Login
              </NavLink>
              <NavLink to="/register" className={navLink}>
                Register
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
