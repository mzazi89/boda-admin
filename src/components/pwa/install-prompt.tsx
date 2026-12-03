"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, Loader2, Share, Smartphone, X } from "lucide-react";

interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "boda:install-dismissed-at";
const DISMISS_DAYS = 7;

function isStandalone() {
  if (typeof window === "undefined") return false;
  const iosStandalone = (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  return window.matchMedia("(display-mode: standalone)").matches || iosStandalone;
}

function isIos() {
  if (typeof navigator === "undefined") return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

function recentlyDismissed() {
  try {
    const at = Number(localStorage.getItem(DISMISS_KEY) ?? 0);
    return at > 0 && Date.now() - at < DISMISS_DAYS * 24 * 60 * 60 * 1000;
  } catch {
    return false;
  }
}

/**
 * Captures the browser install prompt and shows a branded card.
 * iOS Safari has no programmatic prompt, so we show the Share → Add to Home Screen steps instead.
 */
export function InstallPrompt() {
  const [deferred, setDeferred] = useState<InstallEvent | null>(null);
  const [visible, setVisible] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [iosSheet, setIosSheet] = useState(false);

  useEffect(() => {
    if (isStandalone() || recentlyDismissed()) return;

    const onPrompt = (event: Event) => {
      event.preventDefault();
      setDeferred(event as InstallEvent);
      window.setTimeout(() => setVisible(true), 1800);
    };
    const onInstalled = () => {
      setVisible(false);
      setIosSheet(false);
      try {
        localStorage.setItem(DISMISS_KEY, String(Date.now()));
      } catch {
        /* ignore */
      }
    };

    const onManualRequest = () => setVisible(true);

    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    window.addEventListener("boda:install-request", onManualRequest);

    let iosTimer: number | undefined;
    if (isIos() && !isStandalone()) {
      iosTimer = window.setTimeout(() => setVisible(true), 4000);
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
      window.removeEventListener("boda:install-request", onManualRequest);
      if (iosTimer) window.clearTimeout(iosTimer);
    };
  }, []);

  const dismiss = useCallback(() => {
    setVisible(false);
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      /* ignore */
    }
  }, []);

  const install = useCallback(async () => {
    if (deferred) {
      setInstalling(true);
      try {
        await deferred.prompt();
        const choice = await deferred.userChoice;
        if (choice.outcome === "accepted") dismiss();
      } finally {
        setInstalling(false);
      }
      return;
    }
    setIosSheet(true);
  }, [deferred, dismiss]);

  if (!visible && !iosSheet) return null;

  return (
    <>
      {visible ? (
        <div className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom,0px)+4.75rem)] z-50 px-3 sm:bottom-4 sm:right-4 sm:left-auto sm:max-w-sm sm:px-0">
          <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-ink-950 p-3 text-white shadow-xl">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ink-900">
              <Smartphone className="h-5 w-5 text-volt-400" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[12.5px] font-semibold">Install BodaGo</p>
              <p className="text-[10.5px] leading-snug text-white/55">Faster booking, opens like an app.</p>
            </div>
            <button
              type="button"
              onClick={install}
              disabled={installing}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-volt-500 px-3 text-[12px] font-bold text-ink-950 disabled:opacity-60"
            >
              {installing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
              Install
            </button>
            <button type="button" onClick={dismiss} aria-label="Dismiss" className="shrink-0 rounded-lg p-1 text-white/40 hover:text-white">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : null}

      {iosSheet ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 sm:items-center" role="dialog" aria-modal="true">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5">
            <div className="flex items-start justify-between">
              <h2 className="font-display text-[16px] font-bold text-ink-950">Add to Home Screen</h2>
              <button type="button" onClick={() => setIosSheet(false)} aria-label="Close" className="text-ink-400">
                <X className="h-4 w-4" />
              </button>
            </div>
            <ol className="mt-3 space-y-2.5 text-[12.5px] text-ink-600">
              <li className="flex gap-2">
                <span className="font-semibold text-ink-950">1.</span>
                <span className="flex flex-wrap items-center gap-1">
                  Tap the Share button <Share className="inline h-3.5 w-3.5 text-electric-600" /> in Safari.
                </span>
              </li>
              <li className="flex gap-2">
                <span className="font-semibold text-ink-950">2.</span>
                <span>Scroll and choose “Add to Home Screen”.</span>
              </li>
              <li className="flex gap-2">
                <span className="font-semibold text-ink-950">3.</span>
                <span>Tap “Add”. BodaGo opens full screen, just like an app.</span>
              </li>
            </ol>
            <button
              type="button"
              onClick={() => {
                setIosSheet(false);
                dismiss();
              }}
              className="mt-4 h-11 w-full rounded-xl bg-ink-950 text-[13px] font-semibold text-white"
            >
              Got it
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}

/** Lets any page open the install flow again after the card was dismissed. */
export function InstallAppButton({ className = "" }: { className?: string }) {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event("boda:install-request"))}
      className={`inline-flex items-center gap-1.5 rounded-xl border border-ink-200 bg-white px-3 py-2 text-[12px] font-semibold text-ink-900 ${className}`}
    >
      <Download className="h-3.5 w-3.5 text-electric-600" /> Install app
    </button>
  );
}
