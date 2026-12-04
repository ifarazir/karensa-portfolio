import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ResetForm } from "@/components/portal/AuthForms";
import { asLocale } from "@/lib/portal/access";
import AuthCard from "../AuthCard";

export default async function ResetPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ token?: string; error?: string }>;
}) {
  const locale = asLocale((await params).locale);
  const { token, error } = await searchParams;
  const t = await getTranslations({ locale, namespace: "portal.auth" });

  if (!token || error) {
    return (
      <AuthCard title={t("resetTitle")}>
        <p className="text-sm leading-7">{t("resetInvalid")}</p>
        <Link href={`/${locale}/portal/forgot-password`} className="p-btn mt-5 w-full">{t("sendLink")}</Link>
      </AuthCard>
    );
  }

  return (
    <AuthCard title={t("resetTitle")}>
      <ResetForm locale={locale} token={token} />
    </AuthCard>
  );
}
