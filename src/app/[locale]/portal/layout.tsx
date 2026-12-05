import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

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

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return children;
}
