import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { LoginForm } from "@/components/portal/AuthForms";
import GoogleButton from "@/components/portal/GoogleButton";
import { HideInTelegram } from "@/components/portal/MiniAppShell";
import TelegramLoginButton from "@/components/portal/TelegramLoginButton";
import { asLocale, getCurrentUser } from "@/lib/portal/access";
import { googleEnabled } from "@/lib/portal/auth";
import { telegramConfigured } from "@/lib/portal/telegram-link";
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
  const telegram = telegramConfigured();

  return (
    <AuthCard title={t("loginTitle")} lead={t("loginLead")}>
      {(googleEnabled || telegram) && (
        <HideInTelegram>
          <div className="grid gap-3">
            {googleEnabled && <GoogleButton locale={locale} label={t("google")} />}
            {telegram && <TelegramLoginButton locale={locale} />}
          </div>
          <OrDivider label={t("or")} />
        </HideInTelegram>
      )}
      <LoginForm locale={locale} initialError={error ?? null} />
    </AuthCard>
  );
}
