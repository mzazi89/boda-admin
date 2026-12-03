"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, BellOff, Volume2 } from "lucide-react";

type RingKind = "request" | "update";

const SOUND_KEY = "boda:ring-enabled";

interface PulseDetail {
  unread: number;
  activeRide: { id: string; status: string } | null;
  rider: { offers: number; availability: string } | null;
}

/**
 * Audible ring for ride events.
 *
 * Riders get a repeating ring while requests are waiting; customers get a chime
 * whenever their ride changes state. Browsers only allow audio after a gesture,
 * so a small "Enable ring" button unlocks it once and the choice is remembered.
 */
export function RingController({ role }: { role: "rider" | "customer" }) {
  const [enabled, setEnabled] = useState(true);
  const [unlocked, setUnlocked] = useState(false);
  const [ringing, setRinging] = useState(false);

  const ctxRef = useRef<AudioContext | null>(null);
  const loopRef = useRef<number | null>(null);
  const lastStatus = useRef<string | null>(null);
  const lastOffers = useRef<number>(0);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(SOUND_KEY);
      if (stored === "off") setEnabled(false);
    } catch {
      /* ignore */
    }
  }, []);

  const beep = useCallback(
    (kind: RingKind) => {
      if (!enabled) return;
      const ctx = ctxRef.current;
      if (!ctx || ctx.state !== "running") return;

      const now = ctx.currentTime;
      const pattern = kind === "request" ? [0, 0.28, 0.56] : [0];

      pattern.forEach((offset, index) => {
        const oscillator = ctx.createOscillator();
        const gain = ctx.createGain();
        oscillator.type = "sine";
        oscillator.frequency.setValueAtTime(kind === "request" ? 880 : 660, now + offset);
        oscillator.frequency.exponentialRampToValueAtTime(kind === "request" ? 1320 : 990, now + offset + 0.15);
        gain.gain.setValueAtTime(0.0001, now + offset);
        gain.gain.exponentialRampToValueAtTime(index === 0 ? 0.32 : 0.22, now + offset + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.2);
        oscillator.connect(gain).connect(ctx.destination);
        oscillator.start(now + offset);
        oscillator.stop(now + offset + 0.22);
      });

      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate(kind === "request" ? [220, 90, 220] : [120]);
      }
    },
    [enabled],
  );

  const unlock = useCallback(async () => {
    try {
      if (!ctxRef.current) {
        const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        ctxRef.current = new Ctor();
      }
      await ctxRef.current?.resume();
      setUnlocked(true);
      if ("Notification" in window && Notification.permission === "default") {
        void Notification.requestPermission();
      }
    } catch {
      /* audio unsupported */
    }
  }, []);

  const stopRing = useCallback(() => {
    if (loopRef.current) {
      window.clearInterval(loopRef.current);
      loopRef.current = null;
    }
    setRinging(false);
  }, []);

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<PulseDetail>).detail;
      if (!detail) return;

      if (role === "rider") {
        const offers = detail.rider?.offers ?? 0;
        const grew = offers > lastOffers.current;
        lastOffers.current = offers;

        if (offers > 0) {
          if (grew || !loopRef.current) {
            beep("request");
            setRinging(true);
            if (loopRef.current) window.clearInterval(loopRef.current);
            loopRef.current = window.setInterval(() => beep("request"), 4500);
          }
        } else {
          stopRing();
        }
        return;
      }

      const status = detail.activeRide?.status ?? null;
      if (status && status !== lastStatus.current) {
        if (lastStatus.current) beep("update");
        lastStatus.current = status;
      }
    };

    window.addEventListener("boda:pulse-data", handler);
    return () => {
      window.removeEventListener("boda:pulse-data", handler);
      stopRing();
    };
  }, [role, beep, stopRing]);

  const toggle = () => {
    const next = !enabled;
    setEnabled(next);
    try {
      localStorage.setItem(SOUND_KEY, next ? "on" : "off");
    } catch {
      /* ignore */
    }
    if (!next) stopRing();
    else void unlock();
  };

  if (!unlocked) {
    return (
      <button
        type="button"
        onClick={() => void unlock()}
        className="fixed bottom-[calc(env(safe-area-inset-bottom,0px)+4.75rem)] left-3 z-40 inline-flex items-center gap-1.5 rounded-full bg-ink-950 px-3 py-2 text-[11.5px] font-semibold text-white shadow-lg sm:bottom-4 sm:left-auto sm:right-4"
      >
        <Volume2 className="h-3.5 w-3.5 text-volt-400" />
        {role === "rider" ? "Enable ride ring" : "Enable ride alerts"}
      </button>
    );
  }

  return (
    <div className="fixed bottom-[calc(env(safe-area-inset-bottom,0px)+4.75rem)] left-3 z-40 flex flex-col gap-1.5 sm:bottom-4 sm:left-auto sm:right-4 sm:items-end">
      {ringing && role === "rider" ? (
        <button
          type="button"
          onClick={stopRing}
          className="inline-flex items-center gap-1.5 rounded-full bg-volt-500 px-3 py-1.5 text-[11px] font-bold text-ink-950 shadow-lg"
        >
          <Bell className="h-3.5 w-3.5 animate-bounce" /> New request ringing · tap to stop
        </button>
      ) : null}
      <button
        type="button"
        onClick={toggle}
        aria-label={enabled ? "Turn ride sound off" : "Turn ride sound on"}
        className="inline-flex h-9 w-9 items-center justify-center self-end rounded-full border border-ink-200 bg-white text-ink-600 shadow-sm"
      >
        {enabled ? <Volume2 className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
      </button>
    </div>
  );
}
