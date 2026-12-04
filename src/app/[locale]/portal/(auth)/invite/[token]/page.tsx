import Link from "next/link";
import { getTranslations } from "next-intl/server";
import ActionForm from "@/components/portal/ActionForm";
import GoogleButton from "@/components/portal/GoogleButton";
import SubmitButton from "@/components/portal/SubmitButton";
import { asLocale } from "@/lib/portal/access";
import { acceptInvitation } from "@/lib/portal/actions/auth";
import { googleEnabled } from "@/lib/portal/auth";
import { findOpenInvitation } from "@/lib/portal/invitations";
import { Field } from "@/components/portal/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import AuthCard, { OrDivider } from "../../AuthCard";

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
        <p className="text-center text-sm leading-7 text-muted-foreground">{t("inviteInvalid")}</p>
        <Button asChild className="mt-5 w-full">
          <Link href={`/${locale}/portal/login`}>{t("signIn")}</Link>
        </Button>
      </AuthCard>
    );
  }

  return (
    <AuthCard title={t("inviteTitle")} lead={t("inviteLead")}>
      <ActionForm action={acceptInvitation} errorNs="portal.auth.errors" className="grid gap-4">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="token" value={token} />
        <Field label={t("email")} htmlFor="email">
          <Input id="email" value={inv.email} readOnly dir="ltr" className="bg-muted" />
        </Field>
        <Field label={t("name")} htmlFor="name">
          <Input id="name" name="name" required defaultValue={inv.name ?? ""} autoComplete="name" />
        </Field>
        <Field label={t("password")} htmlFor="password" hint={t("passwordHint")}>
          <Input id="password" name="password" type="password" required minLength={8} autoComplete="new-password" dir="ltr" />
        </Field>
        <SubmitButton className="w-full">{t("inviteSubmit")}</SubmitButton>
      </ActionForm>
      {googleEnabled && (
        <>
          <OrDivider label={t("or")} />
          <GoogleButton locale={locale} label={t("googleContinue")} />
          <p className="mt-2 text-center text-xs text-muted-foreground">{t("inviteGoogleNote")}</p>
        </>
      )}
    </AuthCard>
  );
}
