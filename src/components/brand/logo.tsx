import Link from "next/link";
import { cn } from "@/lib/utils";
import { SITE } from "@/lib/site";

export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "relative inline-flex h-9 w-9 items-center justify-center overflow-hidden rounded-xl bg-ink-950 text-volt-400",
        className,
      )}
      aria-hidden
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
        <path
          d="M13.5 2 4 13.2h5.2L8.6 22 20 10.4h-5.6L13.5 2Z"
          fill="currentColor"
          stroke="currentColor"
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
      </svg>
      <span className="absolute -right-2 -top-2 h-4 w-4 rounded-full bg-electric-500/70 blur-[6px]" />
    </span>
  );
}

export function Logo({
  className,
  name = SITE.name,
  tone = "dark",
  href = "/",
}: {
  className?: string;
  name?: string;
  tone?: "dark" | "light";
  href?: string;
}) {
  return (
    <Link href={href} className={cn("group inline-flex items-center gap-2.5", className)}>
      <LogoMark />
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            "font-display text-[17px] font-extrabold tracking-tight",
            tone === "light" ? "text-white" : "text-ink-950",
          )}
        >
          {name}
        </span>
        <span
          className={cn(
            "mt-0.5 text-[10px] font-semibold uppercase tracking-[0.18em]",
            tone === "light" ? "text-white/50" : "text-ink-400",
          )}
        >
          Boda hailing
        </span>
      </span>
    </Link>
  );
}
