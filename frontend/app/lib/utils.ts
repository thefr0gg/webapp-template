/**
 * Utility helpers
 */

import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function formatError(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "string") return error;
  return "Something went wrong. Please try again.";
}

export interface PasswordStrength {
  isStrong: boolean;
  feedback: string[];
}

export function validatePasswordStrength(password: string): PasswordStrength {
  const feedback: string[] = [];
  if (password.length < 8) feedback.push("Use at least 8 characters.");
  if (!/[a-z]/.test(password)) feedback.push("Add a lowercase letter.");
  if (!/[A-Z]/.test(password)) feedback.push("Add an uppercase letter.");
  if (!/[0-9]/.test(password)) feedback.push("Add a number.");
  return { isStrong: feedback.length === 0, feedback };
}
