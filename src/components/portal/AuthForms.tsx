"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { AlertCircle } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
    <Button type="submit" className="w-full" disabled={busy} aria-busy={busy}>
      {busy && <Loader2 className="animate-spin" aria-hidden />}
      {children}
    </Button>
  );
}

function ErrorAlert({ children }: { children: React.ReactNode }) {
  return (
    <Alert variant="destructive" role="alert">
      <AlertCircle className="size-4" aria-hidden />
      <AlertDescription>{children}</AlertDescription>
    </Alert>
  );
}

export function LoginForm({ locale, initialError }: { locale: string; initialError?: string | null }) {
  const t = useTranslations("portal.auth");
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(initialError ? mapError(initialError) : null);

  return (
    <form
      className="grid gap-4"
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
      <div className="grid gap-2">
        <Label htmlFor="email">{t("email")}</Label>
        <Input id="email" name="email" type="email" required autoComplete="email" dir="ltr" />
      </div>
      <div className="grid gap-2">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="password">{t("password")}</Label>
          <Link
            href={`/${locale}/portal/forgot-password`}
            className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            {t("forgot")}
          </Link>
        </div>
        <Input id="password" name="password" type="password" required autoComplete="current-password" dir="ltr" />
      </div>
      {error && <ErrorAlert>{t(`errors.${error}`)}</ErrorAlert>}
      <Busy busy={busy}>{t("signIn")}</Busy>
    </form>
  );
}

export function ForgotForm({ locale }: { locale: string }) {
  const t = useTranslations("portal.auth");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  if (sent) return <p role="status" className="text-center text-sm leading-7">{t("linkSent")}</p>;

  return (
    <form
      className="grid gap-4"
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
      <div className="grid gap-2">
        <Label htmlFor="email">{t("email")}</Label>
        <Input id="email" name="email" type="email" required autoComplete="email" dir="ltr" />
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
      <div className="grid gap-4">
        <p role="status" className="text-center text-sm leading-7">{t("resetDone")}</p>
        <Button asChild className="w-full">
          <Link href={`/${locale}/portal/login`}>{t("signIn")}</Link>
        </Button>
      </div>
    );
  }

  return (
    <form
      className="grid gap-4"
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
      <div className="grid gap-2">
        <Label htmlFor="password">{t("newPassword")}</Label>
        <Input id="password" name="password" type="password" required minLength={8} autoComplete="new-password" dir="ltr" />
        <p className="text-xs text-muted-foreground">{t("passwordHint")}</p>
      </div>
      {error && <ErrorAlert>{error}</ErrorAlert>}
      <Busy busy={busy}>{t("resetSubmit")}</Busy>
    </form>
  );
}
