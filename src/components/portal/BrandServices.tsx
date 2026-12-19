import { getTranslations } from "next-intl/server";
import { asc, eq } from "drizzle-orm";
import {
  AlertTriangle,
  BadgeCheck,
  CalendarClock,
  ExternalLink,
  Globe,
  KeyRound,
  Mail,
  Pencil,
  Plus,
  RefreshCw,
  Server,
  ShieldCheck,
  Trash2,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import DatePicker from "@/components/portal/DatePicker";
import WalletFields from "@/components/portal/WalletFields";
import { ActionButton, FormDialog } from "@/components/portal/dialogs";
import { Badge, Empty, Field, type Tone } from "@/components/portal/ui";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import type { Locale } from "@/lib/portal/access";
import { deleteService, deleteWallet, refreshWallets, saveService, saveWallet } from "@/lib/portal/actions/brand-services";
import { db, schema } from "@/lib/portal/db";
import { SERVICE_KINDS, type BrandService, type BrandWallet, type ServiceKind } from "@/lib/portal/db/schema";
import { daysUntil, fmtDate, fmtMoney, fmtNum, toDateInput } from "@/lib/portal/format";
import { displayUrl } from "@/lib/portal/resources";
import { secretsConfigured } from "@/lib/portal/secrets";
import { daysLeft, effectiveMin } from "@/lib/portal/wallet-runway";
import { WALLET_INFO } from "@/lib/portal/wallets";

const KIND_ICON: Record<ServiceKind, LucideIcon> = {
  host: Server,
  domain: Globe,
  ssl: ShieldCheck,
  server: Server,
  email: Mail,
  license: BadgeCheck,
  other: CalendarClock,
};

const iconButton = "size-8 text-muted-foreground";
const deleteButton = `${iconButton} hover:bg-destructive/10 hover:text-destructive`;

/* ----------------------------- services ----------------------------- */

async function ServiceFields({ locale, brandId, s, idPrefix }: { locale: Locale; brandId?: string; s?: BrandService; idPrefix: string }) {
  const t = await getTranslations({ locale, namespace: "portal" });
  const optional = t("common.optional");
  const id = (x: string) => `${idPrefix}-${x}`;
  return (
    <>
      <input type="hidden" name="locale" value={locale} />
      {s ? <input type="hidden" name="serviceId" value={s.id} /> : <input type="hidden" name="brandId" value={brandId} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("service.kindField")} htmlFor={id("kind")}>
          <NativeSelect id={id("kind")} name="kind" defaultValue={s?.kind ?? "host"}>
            {SERVICE_KINDS.map((k) => (
              <option key={k} value={k}>{t(`service.kind.${k}`)}</option>
            ))}
          </NativeSelect>
        </Field>
        <Field label={t("service.titleField")} htmlFor={id("title")} hint={t("service.titleHint")}>
          <Input id={id("title")} name="title" required maxLength={160} dir="auto" defaultValue={s?.title ?? ""} autoFocus={!s} />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("service.provider")} htmlFor={id("provider")} optional={optional} hint={t("service.providerHint")}>
          <Input id={id("provider")} name="provider" maxLength={120} dir="auto" defaultValue={s?.provider ?? ""} />
        </Field>
        <Field label={t("service.url")} htmlFor={id("url")} optional={optional} hint={t("service.urlHint")}>
          <Input id={id("url")} name="url" inputMode="url" dir="ltr" maxLength={2000} placeholder="https://…" defaultValue={s?.url ?? ""} />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("service.startsAt")} htmlFor={id("starts")} optional={optional}>
          <DatePicker id={id("starts")} name="startsAt" defaultValue={toDateInput(s?.startsAt)} />
        </Field>
        <Field label={t("service.expiresAt")} htmlFor={id("expires")}>
          <DatePicker id={id("expires")} name="expiresAt" defaultValue={toDateInput(s?.expiresAt)} />
        </Field>
      </div>
      <Field label={t("service.note")} htmlFor={id("note")} optional={optional}>
        <Textarea id={id("note")} name="note" rows={2} maxLength={1000} dir="auto" defaultValue={s?.note ?? ""} />
      </Field>
      <p className="text-xs leading-5 text-muted-foreground">{t("service.remindHint")}</p>
    </>
  );
}

function expiryTone(days: number): Tone {
  if (days <= 7) return "red";
  if (days <= 30) return "amber";
  return "green";
}

export async function ServicesCard({ brandId, locale }: { brandId: string; locale: Locale }) {
  const t = await getTranslations({ locale, namespace: "portal" });
  const services = await db
    .select()
    .from(schema.brandService)
    .where(eq(schema.brandService.brandId, brandId))
    .orderBy(asc(schema.brandService.expiresAt));

  const dialog = (s?: BrandService) => (
    <FormDialog
      trigger={
        s
          ? { label: <span className="sr-only">{t("service.edit", { title: s.title })}</span>, icon: <Pencil aria-hidden />, variant: "ghost", size: "icon", className: iconButton }
          : { label: t("service.add"), icon: <Plus aria-hidden /> }
      }
      title={s ? t("service.editTitle") : t("service.addTitle")}
      description={s ? undefined : t("service.addLead")}
      action={saveService}
      errorNs="portal.service.errors"
      successTexts={{ added: t("service.added"), saved: t("service.saved") }}
      submitLabel={s ? t("common.save") : t("common.add")}
      cancelLabel={t("common.cancel")}
      wide
    >
      <ServiceFields locale={locale} brandId={brandId} s={s} idPrefix={s ? `se-${s.id.slice(0, 8)}` : "sn"} />
    </FormDialog>
  );

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-start justify-between gap-3 space-y-0 border-b">
        <div className="grid gap-1.5">
          <CardTitle className="text-base">{t("service.title")}</CardTitle>
          <CardDescription>{t("service.lead")}</CardDescription>
        </div>
        {dialog()}
      </CardHeader>
      <CardContent className="p-0">
        {services.length === 0 ? (
          <Empty icon={CalendarClock} className="border-0 py-10">{t("service.empty")}</Empty>
        ) : (
          <ul className="divide-y">
            {services.map((s) => {
              const Icon = KIND_ICON[s.kind];
              const days = daysUntil(s.expiresAt);
              return (
                <li key={s.id} className="flex items-start gap-3 px-4 py-3">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-md border bg-muted/50">
                    <Icon className="size-4" aria-hidden />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="text-sm font-medium" dir="auto">{s.title}</span>
                      <Badge tone="muted">{t(`service.kind.${s.kind}`)}</Badge>
                      {s.unpaid && <Badge tone="red">{t("service.unpaid")}</Badge>}
                      {s.walletId && <Badge tone="blue">{t("service.synced")}</Badge>}
                    </div>
                    <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
                      {s.provider && <span dir="auto">{s.provider}</span>}
                      {s.provider && s.url && <span aria-hidden>·</span>}
                      {s.url && (
                        <a href={s.url} target="_blank" rel="noopener noreferrer" dir="ltr" className="inline-flex items-center gap-1 hover:text-foreground hover:underline">
                          {displayUrl(s.url)}
                          <ExternalLink className="size-3" aria-hidden />
                        </a>
                      )}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {s.startsAt && <>{t("service.from", { date: fmtDate(s.startsAt, locale) })} · </>}
                      {t("service.until", { date: fmtDate(s.expiresAt, locale) })}
                    </p>
                    {s.note && <p className="mt-1 line-clamp-2 text-xs leading-5 text-muted-foreground" dir="auto">{s.note}</p>}
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1.5">
                    <Badge tone={days < 0 ? "red" : expiryTone(days)}>
                      {days < 0
                        ? t("service.expiredAgo", { n: fmtNum(-days, locale) })
                        : days === 0
                          ? t("service.expiresToday")
                          : t("service.daysLeft", { n: fmtNum(days, locale) })}
                    </Badge>
                    {/* Read from a connected account: it follows the account, so no edit or delete here. */}
                    {!s.walletId && (
                      <div className="-me-1 flex items-center">
                        {dialog(s)}
                        <ActionButton
                          action={deleteService}
                          fields={{ locale, serviceId: s.id }}
                          successText={t("service.deleted")}
                          trigger={{ label: <span className="sr-only">{t("service.delete", { title: s.title })}</span>, icon: <Trash2 aria-hidden />, variant: "ghost", size: "icon", className: deleteButton }}
                          confirm={{
                            title: t("service.deleteConfirm", { title: s.title }),
                            confirmLabel: t("common.remove"),
                            cancelLabel: t("common.cancel"),
                            destructive: true,
                          }}
                        />
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

/* ------------------------------ wallets ------------------------------ */

export async function WalletsCard({ brandId, locale }: { brandId: string; locale: Locale }) {
  const t = await getTranslations({ locale, namespace: "portal" });
  const ready = secretsConfigured();
  const wallets = await db
    .select()
    .from(schema.brandWallet)
    .where(eq(schema.brandWallet.brandId, brandId))
    .orderBy(asc(schema.brandWallet.createdAt));

  const dialog = (w?: BrandWallet) => {
    const name = w ? t(`wallet.providers.${w.provider}`) : "";
    return (
      <FormDialog
        trigger={
          w
            ? { label: <span className="sr-only">{t("wallet.edit", { name })}</span>, icon: <Pencil aria-hidden />, variant: "ghost", size: "icon", className: iconButton }
            : { label: t("wallet.add"), icon: <Plus aria-hidden /> }
        }
        title={w ? t("wallet.editTitle", { name }) : t("wallet.addTitle")}
        description={w ? undefined : t("wallet.addLead")}
        action={saveWallet}
        errorNs="portal.wallet.errors"
        successTexts={{ added: t("wallet.added"), saved: t("wallet.saved"), saved_unread: t("wallet.savedUnread") }}
        submitLabel={w ? t("common.save") : t("common.add")}
        cancelLabel={t("common.cancel")}
        wide
      >
        <input type="hidden" name="locale" value={locale} />
        {w ? <input type="hidden" name="walletId" value={w.id} /> : <input type="hidden" name="brandId" value={brandId} />}
        <WalletFields
          idPrefix={w ? `we-${w.id.slice(0, 8)}` : "wn"}
          optional={t("common.optional")}
          wallet={
            w && {
              provider: w.provider,
              label: w.label,
              accountId: w.accountId,
              minBalance: w.minBalance,
              dailyCost: w.dailyCost,
              manualBalance: w.manualBalance,
              manualAtText: w.manualAt ? fmtDate(w.manualAt, locale, true) : null,
              secretHint: w.secretHint,
            }
          }
        />
      </FormDialog>
    );
  };

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-start justify-between gap-3 space-y-0 border-b">
        <div className="grid gap-1.5">
          <CardTitle className="text-base">{t("wallet.title")}</CardTitle>
          <CardDescription>{t("wallet.lead")}</CardDescription>
        </div>
        {ready && (
          <div className="flex flex-wrap items-center gap-2">
            {wallets.length > 0 && (
              <ActionButton
                action={refreshWallets}
                fields={{ locale, brandId }}
                successText={t("wallet.refreshed")}
                trigger={{ label: t("wallet.refresh"), icon: <RefreshCw aria-hidden />, variant: "outline" }}
              />
            )}
            {dialog()}
          </div>
        )}
      </CardHeader>
      <CardContent className="p-0">
        {!ready ? (
          <Empty icon={KeyRound} className="border-0 py-10">{t("wallet.noSecretsKey")}</Empty>
        ) : wallets.length === 0 ? (
          <Empty icon={Wallet} className="border-0 py-10">{t("wallet.empty")}</Empty>
        ) : (
          <ul className="divide-y">
            {wallets.map((w) => {
              const info = WALLET_INFO[w.provider];
              const name = t(`wallet.providers.${w.provider}`);
              const min = effectiveMin(w);
              // An estimate is counted from what the admin entered, so a failed read doesn't hide it.
              const trusted = w.balanceEstimated || !w.error || w.error === "services";
              const low = trusted && w.balance !== null && min !== null && w.balance < min;
              const days = daysLeft(w.balance, w.dailyCost);
              return (
                <li key={w.id} className="flex items-start gap-3 px-4 py-3">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-md border bg-muted/50">
                    <Wallet className="size-4" aria-hidden />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <a href={info.site} target="_blank" rel="noopener noreferrer" className="text-sm font-medium hover:underline">
                        {name}
                      </a>
                      {w.label && <Badge tone="blue">{w.label}</Badge>}
                    </div>
                    <p className="mt-1 text-lg font-semibold tabular-nums">
                      {w.balance === null ? <span className="text-sm font-normal text-muted-foreground">—</span> : fmtMoney(w.balance, locale)}
                      {w.balance !== null && w.balanceEstimated && (
                        <span className="ms-2 align-middle text-xs font-normal text-muted-foreground">{t("wallet.estimated")}</span>
                      )}
                    </p>
                    {days !== null && (
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {t("wallet.runway", { days: fmtNum(days, locale), cost: fmtMoney(w.dailyCost!, locale) })}
                      </p>
                    )}
                    {w.balance === null && !w.error && w.provider === "parspack" && (
                      <p className="mt-0.5 text-xs leading-5 text-muted-foreground">{t("wallet.enterBalance")}</p>
                    )}
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {min !== null ? t("wallet.minIs", { amount: fmtMoney(min, locale) }) : t("wallet.noMin")}
                      {w.checkedAt && <> · {t("wallet.checkedAt", { date: fmtDate(w.checkedAt, locale, true) })}</>}
                    </p>
                    {w.error && (
                      <p className="mt-1.5 flex items-start gap-1.5 text-xs leading-5 text-destructive">
                        <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                        {t(`wallet.errors.read_${w.error}`)}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1.5">
                    {low ? (
                      <Badge tone="red">{t("wallet.low")}</Badge>
                    ) : w.error ? (
                      <Badge tone="red">{t("wallet.unread")}</Badge>
                    ) : w.balance !== null ? (
                      <Badge tone="green">{t("wallet.ok")}</Badge>
                    ) : null}
                    <div className="-me-1 flex items-center">
                      {dialog(w)}
                      <ActionButton
                        action={deleteWallet}
                        fields={{ locale, walletId: w.id }}
                        successText={t("wallet.deleted")}
                        trigger={{ label: <span className="sr-only">{t("wallet.delete", { name })}</span>, icon: <Trash2 aria-hidden />, variant: "ghost", size: "icon", className: deleteButton }}
                        confirm={{
                          title: t("wallet.deleteConfirm", { name }),
                          description: t("wallet.deleteLead"),
                          confirmLabel: t("common.remove"),
                          cancelLabel: t("common.cancel"),
                          destructive: true,
                        }}
                      />
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
