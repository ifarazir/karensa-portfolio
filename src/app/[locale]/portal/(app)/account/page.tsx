import { desc, eq } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import { Send, Unlink } from "lucide-react";
import ActionForm from "@/components/portal/ActionForm";
import { ActionButton } from "@/components/portal/dialogs";
import { PanelPage } from "@/components/portal/shell/SiteHeader";
import SubmitButton from "@/components/portal/SubmitButton";
import PushDevices from "@/components/portal/PushDevices";
import EmailPrefs from "@/components/portal/EmailPrefs";
import MessengerConnect from "@/components/portal/MessengerConnect";
import { Badge, Field, PageHeader } from "@/components/portal/ui";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { asLocale, requireUser, type Locale } from "@/lib/portal/access";
import {
  disconnectBale,
  disconnectTelegram,
  sendBaleTest,
  sendTelegramTest,
  updateProfile,
} from "@/lib/portal/actions/account";
import { baleConfigured } from "@/lib/portal/bale";
import { db, schema } from "@/lib/portal/db";
import { ADMIN_EMAIL_TOPICS, EMAIL_TOPICS } from "@/lib/portal/db/schema";
import { fmtDate } from "@/lib/portal/format";
import { vapidKeys } from "@/lib/portal/push";
import { telegramConfigured } from "@/lib/portal/telegram-link";

export default async function AccountPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = asLocale((await params).locale);
  const user = await requireUser(locale);
  const t = await getTranslations({ locale, namespace: "portal" });
  const devices = await db
    .select()
    .from(schema.pushSubscription)
    .where(eq(schema.pushSubscription.userId, user.id))
    .orderBy(desc(schema.pushSubscription.createdAt));

  return (
    <PanelPage locale={locale} crumbs={[{ label: t("account.title") }]} className="items-center">
      <div className="flex w-full max-w-2xl flex-col gap-6">
        <PageHeader title={t("account.title")} description={t("account.lead")} />

        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("account.profile")}</CardTitle>
            <CardDescription className="leading-6">{t("account.profileLead")}</CardDescription>
          </CardHeader>
          <ActionForm
            action={updateProfile}
            errorNs="portal.account.errors"
            successText={t("account.saved")}
            className="contents"
            errorClassName="mx-6 mb-6 w-auto"
          >
            <CardContent className="grid gap-5">
              <input type="hidden" name="locale" value={locale} />
              <Field label={t("account.name")} htmlFor="name">
                <Input id="name" name="name" required maxLength={120} defaultValue={user.name} dir="auto" autoComplete="name" />
              </Field>
              <Field label={t("account.email")} htmlFor="email" hint={t("account.emailHint")}>
                <Input id="email" value={user.email} readOnly disabled dir="ltr" className="rtl:text-end" />
              </Field>
              <Field label={t("account.locale")} htmlFor="notifyLocale" className="sm:max-w-xs">
                <NativeSelect id="notifyLocale" name="notifyLocale" defaultValue={user.locale}>
                  <option value="fa" lang="fa">فارسی</option>
                  <option value="en" lang="en">English</option>
                </NativeSelect>
              </Field>
            </CardContent>
            <CardFooter className="justify-end border-t pt-6">
              <SubmitButton>{t("account.save")}</SubmitButton>
            </CardFooter>
          </ActionForm>
        </Card>

        <Card id="email" className="scroll-mt-20">
          <CardHeader>
            <CardTitle className="text-base">{t("account.emailPrefs")}</CardTitle>
            <CardDescription className="leading-6">{t("account.emailPrefsLead")}</CardDescription>
          </CardHeader>
          <CardContent>
            <EmailPrefs
              // Assignments only ever go to the team.
              topics={EMAIL_TOPICS.filter(
                (x) => (user.role !== "client" || x !== "assigned") && (user.role === "admin" || !ADMIN_EMAIL_TOPICS.includes(x)),
              )}
              off={user.emailOff}
              audience={user.role === "client" ? "client" : "team"}
            />
          </CardContent>
        </Card>

        <MessengerCard
          kind="telegram"
          locale={locale}
          configured={telegramConfigured()}
          username={user.telegramUsername}
          linkedAt={user.telegramChatId ? user.telegramLinkedAt : null}
          test={sendTelegramTest}
          disconnect={disconnectTelegram}
          text={{
            title: t("account.telegram"),
            lead: t("account.telegramLead"),
            app: "Telegram",
            notConfigured: t("account.notConfigured"),
            disconnectTitle: t("account.disconnectTitle"),
            disconnectBody: t("account.disconnectBody"),
            disconnected: t("account.disconnected"),
          }}
        />

        <MessengerCard
          kind="bale"
          locale={locale}
          configured={baleConfigured()}
          username={user.baleUsername}
          linkedAt={user.baleChatId ? user.baleLinkedAt : null}
          test={sendBaleTest}
          disconnect={disconnectBale}
          text={{
            title: t("account.bale"),
            lead: t("account.baleLead"),
            app: locale === "fa" ? "بله" : "Bale",
            notConfigured: t("account.baleNotConfigured"),
            disconnectTitle: t("account.baleDisconnectTitle"),
            disconnectBody: t("account.baleDisconnectBody"),
            disconnected: t("account.baleDisconnected"),
          }}
        />

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <CardTitle className="text-base">{t("account.push")}</CardTitle>
              {devices.length > 0 && <Badge tone="green">{t("account.pushDevices", { count: devices.length })}</Badge>}
            </div>
            <CardDescription className="leading-6">{t("account.pushLead")}</CardDescription>
          </CardHeader>
          <CardContent>
            <PushDevices
              publicKey={vapidKeys()?.publicKey ?? null}
              devices={devices.map((d) => ({
                id: d.id,
                endpoint: d.endpoint,
                label: d.label,
                since: fmtDate(d.createdAt, locale),
                lastSent: d.lastSuccessAt ? fmtDate(d.lastSuccessAt, locale) : null,
              }))}
            />
          </CardContent>
        </Card>
      </div>
    </PanelPage>
  );
}

/** A linked-bot card: connect, or (once linked) send a test and disconnect. */
async function MessengerCard({
  kind,
  locale,
  configured,
  username,
  linkedAt,
  test,
  disconnect,
  text,
}: {
  kind: "telegram" | "bale";
  locale: Locale;
  configured: boolean;
  username: string | null;
  /** Set only while linked. */
  linkedAt: Date | null;
  test: (form: FormData) => Promise<void>;
  disconnect: (form: FormData) => Promise<void>;
  text: {
    title: string;
    lead: string;
    /** Shown when the chat has no username. */
    app: string;
    notConfigured: string;
    disconnectTitle: string;
    disconnectBody: string;
    disconnected: string;
  };
}) {
  const t = await getTranslations({ locale, namespace: "portal" });
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-3">
          <CardTitle className="text-base">{text.title}</CardTitle>
          {linkedAt && <Badge tone="green">{t("account.connected")}</Badge>}
        </div>
        <CardDescription className="leading-6">{text.lead}</CardDescription>
      </CardHeader>
      <CardContent>
        {!configured ? (
          <p className="text-sm text-muted-foreground">{text.notConfigured}</p>
        ) : linkedAt ? (
          <div className="grid gap-4">
            <p className="text-sm leading-7">
              {t("account.connectedAs", {
                who: username ? `⁨@${username}⁩` : text.app,
                date: fmtDate(linkedAt, locale),
              })}
            </p>
            <div className="flex flex-wrap gap-2">
              <ActionButton
                action={test}
                fields={{ locale }}
                trigger={{ label: t("account.test"), icon: <Send aria-hidden className="rtl:-scale-x-100" />, variant: "outline" }}
                successText={t("account.testSent")}
              />
              <ActionButton
                action={disconnect}
                fields={{ locale }}
                trigger={{ label: t("account.disconnect"), icon: <Unlink aria-hidden />, variant: "ghost" }}
                confirm={{
                  title: text.disconnectTitle,
                  description: text.disconnectBody,
                  confirmLabel: t("account.disconnect"),
                  cancelLabel: t("common.cancel"),
                  destructive: true,
                }}
                successText={text.disconnected}
              />
            </div>
          </div>
        ) : (
          <MessengerConnect kind={kind} />
        )}
      </CardContent>
    </Card>
  );
}
