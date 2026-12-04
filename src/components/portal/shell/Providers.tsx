"use client";

import { useEffect } from "react";
import { DirectionProvider } from "@radix-ui/react-direction";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";

/** Radix direction (menus, tabs, keyboard arrows), tooltips and toasts for the panel. */
export default function Providers({ dir, children }: { dir: "rtl" | "ltr"; children: React.ReactNode }) {
  // Marks the page as the panel; globals.css hides the site's chat widget here,
  // where it would cover the account menu.
  useEffect(() => {
    document.documentElement.dataset.portal = "";
    return () => {
      delete document.documentElement.dataset.portal;
    };
  }, []);

  return (
    <DirectionProvider dir={dir}>
      <TooltipProvider delayDuration={0}>
        {children}
        <Toaster position={dir === "rtl" ? "bottom-left" : "bottom-right"} dir={dir} richColors={false} />
      </TooltipProvider>
    </DirectionProvider>
  );
}
