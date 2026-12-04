import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { LoginForm } from "@/components/portal/AuthForms";
import GoogleButton from "@/components/portal/GoogleButton";
import { asLocale, getCurrentUser } from "@/lib/portal/access";
import { googleEnabled } from "@/lib/portal/auth";
import AuthCard, { OrDivider } from "../AuthCard";

export default async function LoginPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const locale = asLocale((await params).locale);
  if (await getCurrentUser()) redirect(`/${locale}/portal`);
  const { error } = await searchParams;
  const t = await getTranslations({ locale, namespace: "portal.auth" });

  return (
    <AuthCard title={t("loginTitle")} lead={t("loginLead")}>
      {googleEnabled && (
        <>
          <GoogleButton locale={locale} label={t("google")} />
          <OrDivider label={t("or")} />
        </>
      )}
      <LoginForm locale={locale} initialError={error ?? null} />
    </AuthCard>
  );
}
