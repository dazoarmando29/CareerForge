"use client";

import { useEffect, useRef, useState } from "react";
import { Cloud, CloudOff } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Discreet offline-access indicator (PROJECT_SPEC §27).
 *
 * Registers /sw.js in production only — a service worker on `next dev` causes
 * confusing caching during development — and shows a small badge telling the
 * user when their saved materials are available offline. Never blocks content.
 *
 * Note: this lucide-react version has no CloudCheck icon, so the "ready" state
 * uses the plain Cloud glyph.
 */
export function OfflineIndicator() {
  const [supported, setSupported] = useState(false);
  const [online, setOnline] = useState(true);
  const [controlled, setControlled] = useState(false);
  const [faded, setFaded] = useState(false);
  const fadeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
      return; // no SW support -> renders nothing
    }
    setSupported(true);
    setOnline(navigator.onLine);
    setControlled(Boolean(navigator.serviceWorker.controller));

    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    const onControllerChange = () =>
      setControlled(Boolean(navigator.serviceWorker.controller));

    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);

    // Intentionally production-only (see note above).
    if (process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Registration failure is non-fatal: the app works without offline access.
      });
    }

    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
      navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
    };
  }, []);

  // The "ready" notice fades to just the icon after 6 seconds.
  useEffect(() => {
    if (!online || !controlled) {
      setFaded(false);
      return;
    }
    setFaded(false);
    fadeTimer.current = setTimeout(() => setFaded(true), 6000);
    return () => {
      if (fadeTimer.current) clearTimeout(fadeTimer.current);
    };
  }, [online, controlled]);

  if (!supported) return null;

  if (!online) {
    return (
      <div
        role="status"
        aria-live="polite"
        className={cn(
          "no-print fixed bottom-4 right-4 z-50 flex items-center gap-1.5",
          "rounded-full border border-warning/40 bg-warning/15 px-3 py-1.5",
          "text-xs text-warning shadow-sm backdrop-blur"
        )}
      >
        <CloudOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Offline — showing saved data</span>
      </div>
    );
  }

  if (controlled) {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-label="Offline access ready"
        className={cn(
          "no-print fixed bottom-4 right-4 z-50 flex items-center gap-1.5",
          "rounded-full border border-success/40 bg-success/15 px-2.5 py-1.5",
          "text-xs text-success shadow-sm backdrop-blur"
        )}
      >
        <Cloud className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        {!faded && <span>Offline access ready</span>}
      </div>
    );
  }

  return null;
}
