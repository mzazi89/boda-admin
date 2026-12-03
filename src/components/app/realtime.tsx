"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, BellRing, CheckCheck, Inbox } from "lucide-react";
import { toast } from "sonner";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { markNotificationsReadAction } from "@/actions/profile.actions";
import { timeAgo } from "@/lib/utils";

interface PulseNotification {
  id: string;
  title: string;
  body: string;
  type: string;
  href: string | null;
  createdAt: string;
}

interface PulsePayload {
  serverTime: string;
  role: string;
  activeRide: { id: string; status: string; updatedAt: string } | null;
  unread: number;
  notifications: PulseNotification[];
  rider: { availability: string; status: string; offers: number } | null;
}

export interface PulseState {
  unread: number;
  activeRideStatus: string | null;
  activeRideId: string | null;
  offers: number;
  availability: string | null;
}

const EVENT = "boda:pulse";

/**
 * Shared polling loop.
 *
 * Neon does not provide application-level WebSocket notifications, so the UI
 * polls a small JSON endpoint. The loop pauses while the tab is hidden and
 * resumes (with an immediate fetch) on focus, keeping load low.
 */
export function usePulse(onEvent?: (payload: PulsePayload) => void) {
  const [state, setState] = React.useState<PulseState | null>(null);
  const sinceRef = React.useRef<string>(new Date().toISOString());
  const seenRef = React.useRef<Set<string>>(new Set());
  const mounted = React.useRef(true);

  const handlerRef = React.useRef(onEvent);
  handlerRef.current = onEvent;

  React.useEffect(() => {
    mounted.current = true;
    let timer: ReturnType<typeof setInterval> | null = null;

    const tick = async () => {
      if (typeof document !== "undefined" && document.hidden) return;
      try {
        const response = await fetch(`/api/pulse?since=${encodeURIComponent(sinceRef.current)}`, {
          cache: "no-store",
        });
        if (!response.ok) return;
        const payload = (await response.json()) as PulsePayload;
        if (!mounted.current) return;

        setState({
          unread: payload.unread,
          activeRideStatus: payload.activeRide?.status ?? null,
          activeRideId: payload.activeRide?.id ?? null,
          offers: payload.rider?.offers ?? 0,
          availability: payload.rider?.availability ?? null,
        });

        const fresh = payload.notifications.filter((item) => !seenRef.current.has(item.id));
        for (const item of fresh) {
          seenRef.current.add(item.id);
          if (document.hidden && "Notification" in window && Notification.permission === "granted") {
            new Notification(item.title, { body: item.body, tag: item.id });
          }
        }
        sinceRef.current = payload.serverTime;
        handlerRef.current?.(payload);
      } catch {
        // network hiccup - next tick retries
      }
    };

    void tick();
    timer = setInterval(tick, 6000);

    const onVisible = () => {
      if (!document.hidden) void tick();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      mounted.current = false;
      if (timer) clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  return state;
}

/** Refreshes the current server components when ride state or inbox changes. */
export function PulseRefresher({
  watchRide = true,
  watchNotifications = true,
}: {
  watchRide?: boolean;
  watchNotifications?: boolean;
}) {
  const router = useRouter();
  const last = React.useRef<string>("");
  const [ready, setReady] = React.useState(false);

  const state = usePulse((payload) => {
    // Fan the poll out to ring tones and any other listener without extra network calls.
    window.dispatchEvent(new CustomEvent("boda:pulse-data", { detail: payload }));
  });

  React.useEffect(() => {
    if (!state) return;
    const signature = `${state.activeRideStatus ?? "-"}:${watchNotifications ? state.unread : "-"}`;
    if (!ready) {
      last.current = signature;
      setReady(true);
      return;
    }
    if (signature !== last.current) {
      const previousRide = last.current.split(":")[0];
      if (watchRide && state.activeRideStatus && previousRide !== state.activeRideStatus) {
        const messages: Record<string, string> = {
          RIDER_ASSIGNED: "A rider accepted your request.",
          RIDER_ARRIVING: "Your rider is on the way.",
          RIDER_ARRIVED: "Your rider has arrived.",
          TRIP_STARTED: "Your trip has started.",
          TRIP_COMPLETED: "Trip completed.",
          CANCELLED: "This ride was cancelled.",
        };
        const message = messages[state.activeRideStatus];
        if (message) toast.info(message);
      }
      last.current = signature;
      router.refresh();
    }
  }, [state, ready, router, watchRide, watchNotifications]);

  React.useEffect(() => {
    const handler = () => router.refresh();
    window.addEventListener(EVENT, handler);
    return () => window.removeEventListener(EVENT, handler);
  }, [router]);

  return null;
}

export function NotificationBell({ initialUnread = 0 }: { initialUnread?: number }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [items, setItems] = React.useState<PulseNotification[]>([]);
  const [unread, setUnread] = React.useState(initialUnread);
  const [permission, setPermission] = React.useState<NotificationPermission | "unsupported">(
    "default",
  );
  const [loaded, setLoaded] = React.useState(false);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("Notification" in window)) setPermission("unsupported");
    else setPermission(Notification.permission);
  }, []);

  const load = React.useCallback(async () => {
    try {
      const response = await fetch("/api/notifications", { cache: "no-store" });
      if (!response.ok) return;
      const payload = (await response.json()) as {
        notifications: PulseNotification[];
        unread: number;
      };
      setItems(payload.notifications);
      setUnread(payload.unread);
      setLoaded(true);
    } catch {
      setLoaded(true);
    }
  }, []);

  const state = usePulse();
  React.useEffect(() => {
    if (state) setUnread(state.unread);
  }, [state]);

  React.useEffect(() => {
    if (open) void load();
  }, [open, load]);

  async function enablePush() {
    if (permission === "unsupported") return;
    const result = await Notification.requestPermission();
    setPermission(result);
    if (result === "granted") {
      toast.success("Browser alerts enabled for ride updates.");
    }
  }

  async function markRead() {
    await markNotificationsReadAction();
    setUnread(0);
    setItems((current) => current.map((item) => ({ ...item, createdAt: item.createdAt })));
    router.refresh();
  }

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <button
          className="relative inline-flex h-9 w-9 items-center justify-center rounded-full text-ink-600 transition hover:bg-ink-100 hover:text-ink-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={`Notifications${unread > 0 ? `, ${unread} unread` : ""}`}
        >
          {unread > 0 ? <BellRing className="h-[18px] w-[18px]" /> : <Bell className="h-[18px] w-[18px]" />}
          {unread > 0 ? (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white">
              {unread > 9 ? "9+" : unread}
            </span>
          ) : null}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[min(92vw,22rem)] p-0">
        <div className="flex items-center justify-between px-3.5 py-2.5">
          <DropdownMenuLabel className="p-0">Notifications</DropdownMenuLabel>
          {unread > 0 ? (
            <button
              onClick={markRead}
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] font-semibold text-electric-600 hover:bg-electric-50"
            >
              <CheckCheck className="h-3 w-3" /> Mark all read
            </button>
          ) : null}
        </div>
        <DropdownMenuSeparator className="my-0" />
        <div className="max-h-[320px] overflow-y-auto scrollbar-thin">
          {!loaded ? (
            <p className="px-4 py-6 text-center text-xs text-ink-400">Loading…</p>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center px-4 py-8 text-center">
              <Inbox className="mb-2 h-6 w-6 text-ink-300" />
              <p className="text-[13px] font-medium text-ink-600">You are all caught up</p>
              <p className="text-[11.5px] text-ink-400">Ride updates will show up here.</p>
            </div>
          ) : (
            items.map((item) => {
              const content = (
                <div className="flex gap-2.5 px-3.5 py-3 transition hover:bg-ink-50">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-electric-500" />
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-semibold text-ink-900">{item.title}</p>
                    <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-relaxed text-ink-500">
                      {item.body}
                    </p>
                    <p className="mt-1 text-[10.5px] text-ink-400">{timeAgo(item.createdAt)}</p>
                  </div>
                </div>
              );
              return item.href ? (
                <Link key={item.id} href={item.href} onClick={() => setOpen(false)}>
                  {content}
                </Link>
              ) : (
                <div key={item.id}>{content}</div>
              );
            })
          )}
        </div>
        <DropdownMenuSeparator className="my-0" />
        <div className="flex items-center justify-between px-3.5 py-2">
          <p className="text-[11px] text-ink-400">
            {permission === "granted"
              ? "Browser alerts on"
              : permission === "unsupported"
                ? "Alerts not supported"
                : "Get alerts when this tab is hidden"}
          </p>
          {permission !== "granted" && permission !== "unsupported" ? (
            <button
              onClick={enablePush}
              className="rounded-md bg-ink-950 px-2 py-1 text-[10.5px] font-semibold text-white"
            >
              Enable
            </button>
          ) : null}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
