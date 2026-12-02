"use client";

import { Toaster as Sonner } from "sonner";

export function Toaster() {
  return (
    <Sonner
      position="top-center"
      closeButton
      richColors={false}
      toastOptions={{
        classNames: {
          toast:
            "rounded-xl border border-ink-100 bg-white text-ink-900 shadow-lift text-sm font-medium",
          description: "text-ink-500 text-xs",
          actionButton: "bg-ink-950 text-white",
          cancelButton: "bg-ink-100 text-ink-700",
          error: "border-red-200 bg-red-50 text-red-900",
          success: "border-volt-200 bg-volt-50 text-volt-900",
        },
      }}
    />
  );
}
