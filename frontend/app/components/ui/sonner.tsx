/**
 * Toasts (Sonner, as in shadcn/ui), styled to our palette.
 *
 * Mount <Toaster /> once (root.tsx) and call `toast.success("Saved.")` anywhere.
 * Use toasts for transient confirmations of something the user just did.
 * Errors and anything that needs action stay inline in an <Alert>.
 */

import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import { Toaster as Sonner, toast, type ToasterProps } from "sonner";

export { toast };

const ICON = "h-5 w-5 shrink-0";

export function Toaster(props: ToasterProps) {
  return (
    <Sonner
      theme="light"
      position="bottom-right"
      closeButton
      icons={{
        success: <CheckCircle2 className={`${ICON} text-green-600`} aria-hidden="true" />,
        error: <XCircle className={`${ICON} text-red-600`} aria-hidden="true" />,
        warning: <AlertTriangle className={`${ICON} text-yellow-600`} aria-hidden="true" />,
        info: <Info className={`${ICON} text-blue-600`} aria-hidden="true" />,
      }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            "flex w-full items-start gap-3 rounded-xl border border-gray-200 bg-white p-4 text-sm shadow-xl sm:w-90",
          title: "font-medium text-gray-900",
          description: "text-gray-600",
          // Unstyled toasts are a flex row; Sonner renders the close button first, so
          // `order-last` moves it to the right-hand end.
          closeButton: [
            "focus-ring order-last ml-auto shrink-0 rounded-lg p-1 text-gray-500",
            "transition-colors duration-200 hover:bg-gray-100 hover:text-gray-900",
          ].join(" "),
        },
      }}
      {...props}
    />
  );
}
