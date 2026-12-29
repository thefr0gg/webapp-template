/**
 * Common UI Components
 */

import { AlertTriangle, CheckCircle2, Eye, EyeOff, Info, Loader2, XCircle } from "lucide-react";
import { useId, useState } from "react";
import { Link, type LinkProps } from "react-router";
import { cn } from "../lib/utils";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "danger";
  size?: "sm" | "md" | "lg";
  isLoading?: boolean;
}

const BUTTON_BASE =
  "focus-ring font-medium rounded-lg transition-colors duration-200 inline-flex items-center justify-center";

const BUTTON_VARIANTS = {
  primary: "bg-primary-600 text-white hover:bg-primary-700 disabled:bg-gray-400",
  secondary: "bg-gray-100 text-gray-900 hover:bg-gray-200 disabled:bg-gray-400",
  danger: "bg-red-600 text-white hover:bg-red-700 disabled:bg-gray-400",
};

const BUTTON_SIZES = {
  sm: "px-3 py-1.5 text-sm",
  md: "px-4 py-2 text-base",
  lg: "px-6 py-3 text-lg",
};

/** A react-router <Link> that looks like a Button (avoids nesting a button in a link). */
export function ButtonLink({
  variant = "primary",
  size = "md",
  className,
  ...props
}: LinkProps & Pick<ButtonProps, "variant" | "size">) {
  return (
    <Link
      className={cn(BUTTON_BASE, BUTTON_VARIANTS[variant], BUTTON_SIZES[size], className)}
      {...props}
    />
  );
}

export function Button({
  variant = "primary",
  size = "md",
  isLoading = false,
  className,
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(
        BUTTON_BASE,
        BUTTON_VARIANTS[variant],
        BUTTON_SIZES[size],
        isLoading && "opacity-50 cursor-not-allowed",
        className
      )}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading ? (
        <>
          <Spinner className="-ml-1 mr-2 h-4 w-4" />
          Loading...
        </>
      ) : (
        children
      )}
    </button>
  );
}

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export function Input({ label, error, className, id, type, ...props }: InputProps) {
  const generatedId = useId();
  const inputId = id || generatedId;
  const isPassword = type === "password";
  const [isRevealed, setIsRevealed] = useState(false);
  const toggleLabel = `${isRevealed ? "Hide" : "Show"} ${label?.toLowerCase() ?? "password"}`;

  return (
    <div className="w-full">
      {label && (
        <label htmlFor={inputId} className="block text-sm font-medium text-gray-700 mb-1">
          {label}
        </label>
      )}
      <div className="relative">
        <input
          id={inputId}
          type={isPassword && isRevealed ? "text" : type}
          className={cn(
            "w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500",
            error && "border-red-500 focus:ring-red-500",
            // Leave room for the toggle, and hide Edge's built-in one.
            isPassword && "pr-10 [&::-ms-reveal]:hidden",
            className
          )}
          {...props}
        />
        {isPassword && (
          <button
            type="button"
            aria-label={toggleLabel}
            aria-controls={inputId}
            onClick={() => setIsRevealed((revealed) => !revealed)}
            className="focus-ring absolute inset-y-0 right-0 flex items-center rounded-lg px-3 text-gray-500 hover:text-gray-700"
          >
            {isRevealed ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        )}
      </div>
      {error && <p className="text-red-500 text-sm mt-1">{error}</p>}
    </div>
  );
}

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

export function Card({ className, children, ...props }: CardProps) {
  return (
    <div
      className={cn("bg-white rounded-xl border border-gray-200 shadow-sm p-6", className)}
      {...props}
    >
      {children}
    </div>
  );
}

interface AlertProps extends React.HTMLAttributes<HTMLDivElement> {
  type?: "success" | "error" | "warning" | "info";
  children: React.ReactNode;
}

export function Alert({ type = "info", className, children, ...props }: AlertProps) {
  const typeStyles = {
    success: "bg-green-50 border-green-200 text-green-800",
    error: "bg-red-50 border-red-200 text-red-800",
    warning: "bg-yellow-50 border-yellow-200 text-yellow-800",
    info: "bg-blue-50 border-blue-200 text-blue-800",
  };

  const Icon = { success: CheckCircle2, error: XCircle, warning: AlertTriangle, info: Info }[type];

  return (
    <div
      role={type === "error" ? "alert" : "status"}
      className={cn("flex items-start gap-3 border rounded-lg p-4", typeStyles[type], className)}
      {...props}
    >
      <Icon className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}

interface LoaderProps {
  size?: "sm" | "md" | "lg";
}

export function Loader({ size = "md" }: LoaderProps) {
  const sizeClasses = {
    sm: "h-4 w-4",
    md: "h-8 w-8",
    lg: "h-12 w-12",
  };

  return <Spinner className={cn("text-primary-600", sizeClasses[size])} />;
}

function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn("animate-spin", className)} aria-hidden="true" />;
}
