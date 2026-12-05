import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import MiniAppShell from "@/components/portal/MiniAppShell";
import { asLocale } from "@/lib/portal/access";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "portal" });
  return {
    title: t("title"),
    robots: { index: false, follow: false },
    manifest: `/${locale === "en" ? "en" : "fa"}/portal/manifest.webmanifest`,
    appleWebApp: { capable: true, title: locale === "en" ? "Karensa" : "کارنسا", statusBarStyle: "default" },
  };
}

export default async function PortalLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const locale = asLocale((await params).locale);
  return (
    <>
      {children}
      <MiniAppShell locale={locale} />
    </>
  );
}
