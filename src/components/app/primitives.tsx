import Link from "next/link";
import { ArrowUpRight, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { STATUS_META, type BookingStatus } from "@/lib/bookings/status";
import { Skeleton } from "@/components/ui/misc";

export function PageHeader({
  title,
  description,
  eyebrow,
  actions,
  className,
}: {
  title: string;
  description?: string;
  eyebrow?: string;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="min-w-0">
        {eyebrow ? <p className="label-xs mb-1.5">{eyebrow}</p> : null}
        <h1 className="font-display text-[22px] font-extrabold leading-tight tracking-tight text-ink-950 sm:text-[26px]">
          {title}
        </h1>
        {description ? (
          <p className="mt-1 max-w-2xl text-[13.5px] leading-relaxed text-ink-500">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  href,
  tone = "default",
  className,
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon?: LucideIcon;
  href?: string;
  tone?: "default" | "electric" | "volt" | "amber" | "dark";
  className?: string;
}) {
  const tones = {
    default: "bg-white border-ink-100",
    electric: "bg-electric-50 border-electric-100",
    volt: "bg-volt-50 border-volt-100",
    amber: "bg-amber-50 border-amber-100",
    dark: "bg-ink-950 border-ink-900 text-white",
  } as const;

  const iconTones = {
    default: "bg-ink-100 text-ink-700",
    electric: "bg-electric-600 text-white",
    volt: "bg-volt-500 text-ink-950",
    amber: "bg-amber-500 text-white",
    dark: "bg-white/10 text-volt-400",
  } as const;

  const content = (
    <div
      className={cn(
        "group relative flex h-full flex-col justify-between overflow-hidden rounded-2xl border p-4 shadow-soft transition-all sm:p-5",
        tones[tone],
        href && "hover:-translate-y-0.5 hover:shadow-lift",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p
          className={cn(
            "text-[11px] font-semibold uppercase tracking-[0.12em]",
            tone === "dark" ? "text-white/50" : "text-ink-500",
          )}
        >
          {label}
        </p>
        {Icon ? (
          <span className={cn("flex h-8 w-8 items-center justify-center rounded-xl", iconTones[tone])}>
            <Icon className="h-4 w-4" />
          </span>
        ) : null}
      </div>
      <div className="mt-3">
        <p
          className={cn(
            "font-display text-[26px] font-bold leading-none tracking-tight tabular",
            tone === "dark" ? "text-white" : "text-ink-950",
          )}
        >
          {value}
        </p>
        {hint ? (
          <p className={cn("mt-1.5 text-[11.5px]", tone === "dark" ? "text-white/50" : "text-ink-500")}>
            {hint}
          </p>
        ) : null}
      </div>
      {href ? (
        <ArrowUpRight className="absolute bottom-3 right-3 h-3.5 w-3.5 text-ink-300 transition group-hover:text-electric-600" />
      ) : null}
    </div>
  );

  return href ? <Link href={href}>{content}</Link> : content;
}

export function StatusPill({
  status,
  className,
  dot = true,
}: {
  status: BookingStatus;
  className?: string;
  dot?: boolean;
}) {
  const meta = STATUS_META[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset",
        meta.tone,
        className,
      )}
    >
      {dot ? (
        <span
          className={cn(
            "h-1.5 w-1.5 rounded-full bg-current",
            status === "SEARCHING" && "animate-pulse",
          )}
        />
      ) : null}
      {meta.label}
    </span>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-2xl border border-dashed border-ink-200 bg-ink-50/40 px-6 py-12 text-center",
        className,
      )}
    >
      {Icon ? (
        <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-ink-400 shadow-soft">
          <Icon className="h-5 w-5" />
        </span>
      ) : null}
      <p className="font-display text-[15px] font-semibold text-ink-900">{title}</p>
      {description ? (
        <p className="mt-1 max-w-sm text-[13px] leading-relaxed text-ink-500">{description}</p>
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function LoadingRows({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="flex items-center gap-4 rounded-xl border border-ink-100 p-4">
          <Skeleton className="h-10 w-10 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3 w-1/3" />
            <Skeleton className="h-3 w-1/2" />
          </div>
          <Skeleton className="h-6 w-16" />
        </div>
      ))}
    </div>
  );
}

export function SectionCard({
  title,
  description,
  action,
  children,
  className,
  bodyClassName,
}: {
  title?: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn("overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-soft", className)}>
      {title ? (
        <header className="flex items-start justify-between gap-3 border-b border-ink-100 px-4 py-3.5 sm:px-5">
          <div>
            <h2 className="font-display text-[14px] font-semibold text-ink-950">{title}</h2>
            {description ? <p className="mt-0.5 text-[12px] text-ink-500">{description}</p> : null}
          </div>
          {action}
        </header>
      ) : null}
      <div className={cn("p-4 sm:p-5", bodyClassName)}>{children}</div>
    </section>
  );
}

export function DataRow({
  label,
  value,
  className,
}: {
  label: string;
  value: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-start justify-between gap-4 py-2.5", className)}>
      <span className="text-[12.5px] text-ink-500">{label}</span>
      <span className="text-right text-[13px] font-semibold text-ink-900">{value}</span>
    </div>
  );
}
