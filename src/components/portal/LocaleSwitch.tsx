"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

/** Switches language and stays on the same portal page. */
export default function LocaleSwitch({ locale }: { locale: string }) {
  const pathname = usePathname();
  const search = useSearchParams();
  const other = locale === "fa" ? "en" : "fa";
  const path = pathname.replace(/^\/(fa|en)(?=\/|$)/, `/${other}`);
  const qs = search.toString();
  return (
    <Link
      href={qs ? `${path}?${qs}` : path}
      hrefLang={other}
      className="inline-flex h-9 items-center rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
    >
      {other === "fa" ? "فا" : "EN"}
    </Link>
  );
}
