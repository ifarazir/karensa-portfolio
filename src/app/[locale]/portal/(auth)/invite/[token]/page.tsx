import Link from "next/link";
import { getTranslations } from "next-intl/server";
import ActionForm from "@/components/portal/ActionForm";
import GoogleButton from "@/components/portal/GoogleButton";
import SubmitButton from "@/components/portal/SubmitButton";
import { asLocale } from "@/lib/portal/access";
import { acceptInvitation } from "@/lib/portal/actions/auth";
import { googleEnabled } from "@/lib/portal/auth";
import { findOpenInvitation } from "@/lib/portal/invitations";
import AuthCard from "../../AuthCard";

export default async function InvitePage({
  params,
}: {
  params: Promise<{ locale: string; token: string }>;
}) {
  const { locale: l, token } = await params;
  const locale = asLocale(l);
  const t = await getTranslations({ locale, namespace: "portal.auth" });
  const inv = await findOpenInvitation(token);

  if (!inv) {
    return (
      <AuthCard title={t("inviteTitle")}>
        <p className="text-sm leading-7">{t("inviteInvalid")}</p>
        <Link href={`/${locale}/portal/login`} className="p-btn mt-5 w-full">{t("signIn")}</Link>
      </AuthCard>
    );
  }

  return (
    <AuthCard title={t("inviteTitle")} lead={t("inviteLead")}>
      <ActionForm action={acceptInvitation} errorNs="portal.auth.errors" className="space-y-4">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="token" value={token} />
        <div>
          <label htmlFor="email" className="p-label">{t("email")}</label>
          <input id="email" value={inv.email} readOnly dir="ltr" className="p-input bg-secondary" />
        </div>
        <div>
          <label htmlFor="name" className="p-label">{t("name")}</label>
          <input id="name" name="name" required defaultValue={inv.name ?? ""} autoComplete="name" className="p-input" />
        </div>
        <div>
          <label htmlFor="password" className="p-label">{t("password")}</label>
          <input id="password" name="password" type="password" required minLength={8} autoComplete="new-password" dir="ltr" className="p-input" />
          <p className="mt-1.5 text-xs text-muted-foreground">{t("passwordHint")}</p>
        </div>
        <SubmitButton className="w-full">{t("inviteSubmit")}</SubmitButton>
      </ActionForm>
      {googleEnabled && (
        <>
          <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            {t("or")}
            <span className="h-px flex-1 bg-border" />
          </div>
          <GoogleButton locale={locale} label={t("googleContinue")} />
          <p className="mt-2 text-center text-xs text-muted-foreground">{t("inviteGoogleNote")}</p>
        </>
      )}
    </AuthCard>
  );
}
