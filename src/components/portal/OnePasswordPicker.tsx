"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { KeyRound, Loader2, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { onePasswordItems } from "@/lib/portal/actions/resources";
import type { OnePasswordItem } from "@/lib/portal/onepassword";
import { cn } from "@/lib/utils";

/** Lists the 1Password vault's items to pick one; the choice posts as `opItemId`. */
export default function OnePasswordPicker() {
  const t = useTranslations("portal.resource.op");
  const [items, setItems] = useState<OnePasswordItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState("");

  useEffect(() => {
    let live = true;
    onePasswordItems().then((res) => {
      if (!live) return;
      if ("items" in res) setItems(res.items);
      else setFailed(true);
    });
    return () => {
      live = false;
    };
  }, []);

  // The picked item stays listed whatever the search, so what posts is always visible.
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!items || !q) return items ?? [];
    return items.filter((i) => i.id === picked || i.title.toLowerCase().includes(q) || i.host?.includes(q));
  }, [items, query, picked]);

  if (failed) {
    return <p className="rounded-md border border-dashed px-3 py-4 text-sm text-muted-foreground">{t("loadFailed")}</p>;
  }
  if (!items) {
    return (
      <p className="flex items-center gap-2 px-1 py-4 text-sm text-muted-foreground" role="status">
        <Loader2 className="size-4 animate-spin" aria-hidden />
        {t("loading")}
      </p>
    );
  }
  if (items.length === 0) {
    return <p className="rounded-md border border-dashed px-3 py-4 text-sm text-muted-foreground">{t("emptyVault")}</p>;
  }

  return (
    <fieldset className="grid gap-2">
      <legend className="mb-2 text-sm font-medium">{t("pick")}</legend>
      <div className="relative">
        <Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("search")}
          aria-label={t("search")}
          className="ps-8"
          dir="auto"
        />
      </div>
      {/* Native radios: one tab stop, arrow keys, and the choice posts as opItemId. */}
      <div className="max-h-60 overflow-y-auto rounded-md border">
        {shown.map((item) => (
          <label
            key={item.id}
            className={cn(
              "flex min-w-0 cursor-pointer items-center gap-3 border-b px-3 py-2.5 text-sm transition-colors last:border-b-0 hover:bg-accent has-[:focus-visible]:bg-accent",
              picked === item.id && "bg-accent",
            )}
          >
            <input
              type="radio"
              name="opItemId"
              value={item.id}
              checked={picked === item.id}
              onChange={() => setPicked(item.id)}
              className="size-4 shrink-0 accent-primary"
            />
            <KeyRound className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium" dir="auto">{item.title}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {t.has(`category.${item.category}`) ? t(`category.${item.category}`) : t("category.other")}
                {item.host && <span dir="ltr"> · {item.host}</span>}
              </span>
            </span>
          </label>
        ))}
        {shown.length === 0 && <p className="px-3 py-4 text-center text-sm text-muted-foreground">{t("noMatch")}</p>}
      </div>
    </fieldset>
  );
}
