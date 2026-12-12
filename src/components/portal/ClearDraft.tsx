"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { removeDraftById } from "@/lib/portal/drafts";

/**
 * Rendered on the page a successful submit redirects to (`?draft=<id>`):
 * removes the draft that was sent, then drops the parameter from the URL.
 */
export default function ClearDraft({ id }: { id: string }) {
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    removeDraftById(id);
    router.replace(pathname, { scroll: false });
  }, [id, pathname, router]);
  return null;
}
