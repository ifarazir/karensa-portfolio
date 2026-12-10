"use client";

import PortalError from "@/components/portal/PortalError";

/** Catches what the panel's own layout (sidebar, session) throws. */
export default function PortalLayoutError(props: { error: Error & { digest?: string }; reset: () => void }) {
  return <PortalError {...props} fullPage />;
}
