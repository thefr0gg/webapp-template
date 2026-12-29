/**
 * Custom hooks
 */

import { useCallback, useEffect, useState } from "react";
import type { ChangeEvent, FocusEvent, FormEvent } from "react";
import { useNavigate } from "react-router";
import { useAuth } from "./auth";

export function useForm<T extends object>(
  initialValues: T,
  onSubmit: (values: T) => void | Promise<void>
) {
  const [values, setValues] = useState<T>(initialValues);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setValues((prev) => ({ ...prev, [name]: value }));
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await onSubmit(values);
    } finally {
      setIsSubmitting(false);
    }
  };

  return { values, isSubmitting, handleChange, handleSubmit };
}

/** For protected pages: redirects to /login once we know nobody is signed in. */
export function useAuthRequired() {
  const { user, status } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (status === "anonymous") navigate("/login", { replace: true });
  }, [status, navigate]);

  return { user, isChecking: status === "loading" || status === "anonymous" };
}
