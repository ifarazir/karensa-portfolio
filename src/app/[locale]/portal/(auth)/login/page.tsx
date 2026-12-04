import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { LoginForm } from "@/components/portal/AuthForms";
import GoogleButton from "@/components/portal/GoogleButton";
import { asLocale, getCurrentUser } from "@/lib/portal/access";
import { googleEnabled } from "@/lib/portal/auth";
import AuthCard from "../AuthCard";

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
          <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            {t("or")}
            <span className="h-px flex-1 bg-border" />
          </div>
        </>
      )}
      <LoginForm locale={locale} initialError={error ?? null} />
    </AuthCard>
  );
}
