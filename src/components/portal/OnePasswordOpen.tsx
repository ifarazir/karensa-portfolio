"use client";

import { useTransition } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { onePasswordLink } from "@/lib/portal/actions/resources";

/**
 * The title of a 1Password resource, as a button: asks the server for a fresh
 * share link and opens it in a new tab. The tab is opened right away, before
 * the request, so the browser doesn't block it as a pop-up.
 */
export default function OnePasswordOpen({
  resourceId,
  className,
  children,
}: {
  resourceId: string;
  className?: string;
  children: React.ReactNode;
}) {
  const t = useTranslations("portal.resource.op");
  const [pending, start] = useTransition();

  return (
    <button
      type="button"
      className={className}
      disabled={pending}
      aria-busy={pending}
      onClick={() => {
        const tab = window.open("", "_blank");
        start(async () => {
          let res: Awaited<ReturnType<typeof onePasswordLink>>;
          try {
            res = await onePasswordLink(resourceId);
          } catch {
            res = { error: "unavailable" };
          }
          if ("url" in res) {
            if (tab) {
              tab.opener = null;
              tab.location.href = res.url;
            } else {
              window.location.href = res.url;
            }
            toast.success(t("opened"));
            return;
          }
          tab?.close();
          toast.error(t(`errors.${res.error}`));
        });
      }}
    >
      {children}
      {pending && <Loader2 className="ms-1.5 inline size-3.5 animate-spin align-[-2px]" aria-hidden />}
    </button>
  );
}
