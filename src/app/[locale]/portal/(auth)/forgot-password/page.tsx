import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ForgotForm } from "@/components/portal/AuthForms";
import { asLocale } from "@/lib/portal/access";
import AuthCard from "../AuthCard";

export default async function ForgotPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = asLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "portal.auth" });
  return (
    <AuthCard title={t("forgotTitle")} lead={t("forgotLead")}>
      <ForgotForm locale={locale} />
      <p className="mt-6 text-center text-sm">
        <Link href={`/${locale}/portal/login`} className="underline underline-offset-4">{t("backToLogin")}</Link>
      </p>
    </AuthCard>
  );
}
