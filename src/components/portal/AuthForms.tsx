"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { authClient } from "@/lib/portal/auth-client";

function mapError(code?: string | null): string {
  const c = (code ?? "").toUpperCase();
  if (c.includes("INVALID_EMAIL_OR_PASSWORD") || c.includes("INVALID_PASSWORD") || c.includes("USER_NOT_FOUND"))
    return "invalid_credentials";
  if (c.includes("NOT_INVITED") || c.includes("UNABLE_TO_CREATE_USER") || c.includes("SIGNUP_DISABLED"))
    return "not_invited";
  if (c.includes("ACCOUNT_DISABLED")) return "account_disabled";
  if (c.includes("PASSWORD_TOO_SHORT")) return "weak_password";
  return "generic";
}

function Busy({ busy, children }: { busy: boolean; children: React.ReactNode }) {
  return (
    <button type="submit" className="p-btn w-full" disabled={busy} aria-busy={busy}>
      {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export function LoginForm({ locale, initialError }: { locale: string; initialError?: string | null }) {
  const t = useTranslations("portal.auth");
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(initialError ? mapError(initialError) : null);

  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        setBusy(true);
        setError(null);
        const { error: err } = await authClient.signIn.email({
          email: String(fd.get("email")),
          password: String(fd.get("password")),
        });
        if (err) {
          setError(mapError(err.code ?? err.message));
          setBusy(false);
          return;
        }
        router.replace(`/${locale}/portal`);
        router.refresh();
      }}
    >
      <div>
        <label htmlFor="email" className="p-label">{t("email")}</label>
        <input id="email" name="email" type="email" required autoComplete="email" dir="ltr" className="p-input" />
      </div>
      <div>
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <label htmlFor="password" className="p-label mb-0">{t("password")}</label>
          <Link href={`/${locale}/portal/forgot-password`} className="text-xs text-muted-foreground hover:text-foreground">
            {t("forgot")}
          </Link>
        </div>
        <input id="password" name="password" type="password" required autoComplete="current-password" dir="ltr" className="p-input" />
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{t(`errors.${error}`)}</p>}
      <Busy busy={busy}>{t("signIn")}</Busy>
    </form>
  );
}

export function ForgotForm({ locale }: { locale: string }) {
  const t = useTranslations("portal.auth");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  if (sent) return <p role="status" className="text-sm leading-7">{t("linkSent")}</p>;

  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        setBusy(true);
        await authClient.requestPasswordReset({
          email: String(fd.get("email")),
          redirectTo: `/${locale}/portal/reset-password`,
        });
        // Same message whether or not the account exists.
        setSent(true);
        setBusy(false);
      }}
    >
      <div>
        <label htmlFor="email" className="p-label">{t("email")}</label>
        <input id="email" name="email" type="email" required autoComplete="email" dir="ltr" className="p-input" />
      </div>
      <Busy busy={busy}>{t("sendLink")}</Busy>
    </form>
  );
}

export function ResetForm({ locale, token }: { locale: string; token: string }) {
  const t = useTranslations("portal.auth");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (done) {
    return (
      <div className="space-y-4">
        <p role="status" className="text-sm leading-7">{t("resetDone")}</p>
        <Link href={`/${locale}/portal/login`} className="p-btn w-full">{t("signIn")}</Link>
      </div>
    );
  }

  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const newPassword = String(fd.get("password"));
        if (newPassword.length < 8) {
          setError(t("errors.weak_password"));
          return;
        }
        setBusy(true);
        setError(null);
        const { error: err } = await authClient.resetPassword({ newPassword, token });
        setBusy(false);
        if (err) setError(t("resetInvalid"));
        else setDone(true);
      }}
    >
      <div>
        <label htmlFor="password" className="p-label">{t("newPassword")}</label>
        <input id="password" name="password" type="password" required minLength={8} autoComplete="new-password" dir="ltr" className="p-input" />
        <p className="mt-1.5 text-xs text-muted-foreground">{t("passwordHint")}</p>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Busy busy={busy}>{t("resetSubmit")}</Busy>
    </form>
  );
}
