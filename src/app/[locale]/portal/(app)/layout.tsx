import { Suspense } from "react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Logomark } from "@/components/Logo";
import ThemeToggle from "@/components/ThemeToggle";
import LocaleSwitch from "@/components/portal/LocaleSwitch";
import NavLinks from "@/components/portal/NavLinks";
import SignOutButton from "@/components/portal/SignOutButton";
import { asLocale, requireUser } from "@/lib/portal/access";

export default async function AppLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const locale = asLocale((await params).locale);
  const user = await requireUser(locale);
  const t = await getTranslations({ locale, namespace: "portal" });

  const links = [{ href: `/${locale}/portal`, label: t("nav.dashboard"), exact: true }];
  if (user.role === "admin") {
    links.push(
      { href: `/${locale}/portal/admin/projects`, label: t("nav.projects"), exact: false },
      { href: `/${locale}/portal/admin/users`, label: t("nav.users"), exact: false },
    );
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-md">
        <div className="container-x flex h-14 items-center gap-4">
          <Link href={`/${locale}/portal`} className="flex shrink-0 items-center gap-2 font-semibold">
            <Logomark invert filled className="h-6 dark:[&_rect]:fill-white dark:[&_use]:stroke-white [&_rect]:fill-slate-950 [&_use]:stroke-slate-950" />
            <span className="hidden text-sm font-bold sm:inline">{t("title")}</span>
          </Link>
          <NavLinks links={links} />
          <div className="ms-auto flex items-center gap-1">
            <span className="hidden max-w-[12rem] truncate px-2 text-sm text-muted-foreground md:inline">
              {user.name} · {t(`role.${user.role}`)}
            </span>
            <Suspense fallback={null}>
            <LocaleSwitch locale={locale} />
          </Suspense>
            <ThemeToggle />
            <SignOutButton locale={locale} label={t("nav.signOut")} />
          </div>
        </div>
      </header>
      <main className="container-x flex-1 py-8 sm:py-10">{children}</main>
    </div>
  );
}
