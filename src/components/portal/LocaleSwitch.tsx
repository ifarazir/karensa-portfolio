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
      className="rounded-lg px-2.5 py-1.5 text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-foreground"
    >
      {other === "fa" ? "فا" : "EN"}
    </Link>
  );
}
