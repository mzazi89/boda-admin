import * as React from "react";
import { cn } from "@/lib/utils";

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

const Input = React.forwardRef<HTMLInputElement, InputProps>(({ className, type, ...props }, ref) => {
  return (
    <input
      type={type}
      className={cn(
        "flex h-11 w-full rounded-xl border border-ink-200 bg-white px-3.5 py-2 text-sm text-ink-950 shadow-[0_1px_0_rgba(11,13,18,0.02)] transition-colors placeholder:text-ink-400 focus-visible:border-electric-500 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-electric-500/10 disabled:cursor-not-allowed disabled:bg-ink-50 disabled:opacity-70",
        "file:border-0 file:bg-transparent file:text-sm file:font-medium",
        className,
      )}
      ref={ref}
      {...props}
    />
  );
});
Input.displayName = "Input";

export { Input };
