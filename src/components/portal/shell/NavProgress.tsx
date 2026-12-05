"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * A thin bar at the top of the panel that starts the moment an in-app link is
 * clicked and finishes when the new route renders, so a click always gets
 * instant feedback even before the page skeleton arrives.
 */
export default function NavProgress() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const [progress, setProgress] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  // Route changed: finish the bar, then hide it.
  useEffect(() => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    setProgress((p) => (p === null ? null : 100));
    const hide = setTimeout(() => setProgress(null), 250);
    return () => clearTimeout(hide);
  }, [pathname, search]);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      // Runs in the capture phase, before next/link calls preventDefault on the same click.
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      // Same page (or only the #hash differs): nothing will load.
      if (url.pathname === location.pathname && url.search === location.search) return;
      if (timer.current) clearInterval(timer.current);
      setProgress(8);
      // Creep towards 90% until the route changes.
      timer.current = setInterval(() => setProgress((p) => (p === null ? null : p + (90 - p) * 0.12)), 200);
    }
    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      if (timer.current) clearInterval(timer.current);
    };
  }, []);

  if (progress === null) return null;
  // A block bar starts from the inline start, so it grows right-to-left on Persian pages.
  return (
    <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-0.5">
      <div className="h-full bg-primary transition-[width] duration-200 ease-out" style={{ width: `${progress}%` }} />
    </div>
  );
}
