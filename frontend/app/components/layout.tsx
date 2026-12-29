/**
 * Header / Footer
 */

import { ChevronDown, LayoutDashboard, LogIn, LogOut, User, UserPlus } from "lucide-react";
import { Link, NavLink, useLocation, useNavigate } from "react-router";
import { useAuth } from "~/lib/auth";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";

// Sign-in and registration are full-height pages without the navbar.
const useIsAuthPage = () => /^\/(login|register)\/?$/i.test(useLocation().pathname);

const navLink = ({ isActive }: { isActive: boolean }) =>
  `focus-ring rounded inline-flex items-center gap-1.5 font-medium ${isActive ? "text-primary-600" : "text-gray-700 hover:text-gray-900"}`;

export function Header() {
  const { status, user, logout } = useAuth();
  const navigate = useNavigate();
  const onAuthPage = useIsAuthPage();

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  if (onAuthPage) return null;

  return (
    <header className="bg-white shadow-sm">
      <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between">
        <Link to="/" className="focus-ring rounded text-2xl font-bold text-primary-600">
          webapp-template
        </Link>

        <div className="flex items-center gap-4 min-h-9">
          {status === "authenticated" && (
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label="Account menu"
                className="focus-ring inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium text-gray-700 transition-colors duration-200 hover:bg-gray-100 hover:text-gray-900"
              >
                <User className="h-4 w-4" aria-hidden="true" />
                <span className="hidden max-w-48 truncate sm:inline">{user?.email}</span>
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuLabel>Signed in as {user?.email}</DropdownMenuLabel>
                <DropdownMenuItem asChild>
                  <Link to="/dashboard">
                    <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                    Dashboard
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={handleLogout}>
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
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
  const onAuthPage = useIsAuthPage();

  return (
    <footer className={`bg-gray-100 py-8 ${onAuthPage ? "" : "mt-12"}`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <p className="text-gray-600 text-sm text-center">
          © {new Date().getFullYear()} webapp-template. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
