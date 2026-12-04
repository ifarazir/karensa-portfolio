import { Suspense } from "react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Logomark } from "@/components/Logo";
import LocaleSwitch from "@/components/portal/LocaleSwitch";
import Providers from "@/components/portal/shell/Providers";
import ThemeToggle from "@/components/ThemeToggle";
import { asLocale } from "@/lib/portal/access";

export default async function AuthLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const locale = asLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "portal" });
  return (
    <Providers dir={locale === "fa" ? "rtl" : "ltr"}>
      <div className="relative flex min-h-svh flex-col items-center justify-center gap-6 bg-muted p-6 md:p-10">
        <div className="absolute end-4 top-4 flex items-center gap-1">
          <Suspense fallback={null}>
            <LocaleSwitch locale={locale} />
          </Suspense>
          <ThemeToggle />
        </div>
        <div className="flex w-full max-w-sm flex-col gap-6">
          <Link href={`/${locale}`} className="flex items-center gap-2 self-center font-medium">
            <div className="flex size-7 items-center justify-center rounded-md bg-primary">
              <Logomark invert filled className="size-4 [&_rect]:fill-primary-foreground [&_use]:stroke-primary-foreground" />
            </div>
            <span className="text-sm font-bold">{locale === "fa" ? "استودیو کارنسا" : "Karensa Studio"}</span>
            <span className="sr-only">{t("title")}</span>
          </Link>
          {children}
        </div>
      </div>
    </Providers>
  );
}
