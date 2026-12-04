import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ResetForm } from "@/components/portal/AuthForms";
import { Button } from "@/components/ui/button";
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
        <p className="text-center text-sm leading-7 text-muted-foreground">{t("resetInvalid")}</p>
        <Button asChild className="mt-5 w-full">
          <Link href={`/${locale}/portal/forgot-password`}>{t("sendLink")}</Link>
        </Button>
      </AuthCard>
    );
  }

  return (
    <AuthCard title={t("resetTitle")}>
      <ResetForm locale={locale} token={token} />
    </AuthCard>
  );
}
