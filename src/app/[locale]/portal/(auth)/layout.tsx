import { Suspense } from "react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Logomark } from "@/components/Logo";
import LocaleSwitch from "@/components/portal/LocaleSwitch";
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
    <div className="flex min-h-dvh flex-col bg-dots">
      <header className="container-x flex h-16 items-center justify-between">
        <Link href={`/${locale}`} className="flex items-center gap-2.5 font-semibold">
          <Logomark invert filled className="h-7 dark:[&_rect]:fill-white dark:[&_use]:stroke-white [&_rect]:fill-slate-950 [&_use]:stroke-slate-950" />
          <span className="text-sm font-bold">{t("title")}</span>
        </Link>
        <div className="flex items-center gap-1">
          <Suspense fallback={null}>
            <LocaleSwitch locale={locale} />
          </Suspense>
          <ThemeToggle />
        </div>
      </header>
      <main className="flex flex-1 items-start justify-center px-5 pb-16 pt-8 sm:pt-16">
        <div className="w-full max-w-md">{children}</div>
      </main>
    </div>
  );
}
