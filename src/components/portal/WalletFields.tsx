"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Field } from "@/components/portal/ui";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { WALLET_PROVIDERS, type WalletProvider } from "@/lib/portal/db/schema";
import { MIN_DAYS } from "@/lib/portal/wallet-runway";

/** Wallet form fields. The provider is picked only when adding; its key hint and Liara's team id follow it. */
export default function WalletFields({
  idPrefix,
  wallet,
  optional,
}: {
  idPrefix: string;
  wallet?: {
    provider: WalletProvider;
    label: string | null;
    accountId: string | null;
    minBalance: number | null;
    dailyCost: number | null;
    manualBalance: number | null;
    /** When the balance was entered, already formatted for the page's locale. */
    manualAtText: string | null;
    secretHint: string | null;
  };
  optional: string;
}) {
  const t = useTranslations("portal.wallet");
  const [provider, setProvider] = useState<WalletProvider>(wallet?.provider ?? "kavenegar");
  const id = (x: string) => `${idPrefix}-${x}`;
  return (
    <>
      {!wallet && (
        <Field label={t("provider")} htmlFor={id("provider")}>
          <NativeSelect
            id={id("provider")}
            name="provider"
            value={provider}
            onChange={(e) => setProvider(e.target.value as WalletProvider)}
          >
            {WALLET_PROVIDERS.map((p) => (
              <option key={p} value={p}>{t(`providers.${p}`)}</option>
            ))}
          </NativeSelect>
        </Field>
      )}
      <Field
        label={t("apiKey")}
        htmlFor={id("key")}
        optional={wallet ? optional : undefined}
        hint={
          <>
            {t(`keyHint.${provider}`)}
            {wallet && <> {t("keepKey", { hint: wallet.secretHint ? `••••${wallet.secretHint}` : "••••" })}</>}
          </>
        }
      >
        <Input
          id={id("key")}
          name="apiKey"
          type="password"
          dir="ltr"
          autoComplete="off"
          spellCheck={false}
          required={!wallet}
          maxLength={4000}
        />
      </Field>
      {provider === "liara" && (
        <Field label={t("teamId")} htmlFor={id("team")} optional={optional} hint={t("teamIdHint")}>
          <Input id={id("team")} name="accountId" dir="ltr" maxLength={24} defaultValue={wallet?.accountId ?? ""} />
        </Field>
      )}
      {/* ParsPack's API gives no wallet balance: it is entered here and counted down by the daily cost. */}
      {provider === "parspack" && (
        <Field
          label={t("manualBalance")}
          htmlFor={id("manual")}
          optional={optional}
          hint={
            <>
              {t("manualBalanceHint")}
              {wallet?.manualAtText && <> {t("manualAt", { date: wallet.manualAtText })}</>}
            </>
          }
        >
          <Input
            id={id("manual")}
            name="manualBalance"
            inputMode="numeric"
            dir="ltr"
            maxLength={20}
            defaultValue={wallet?.manualBalance ?? ""}
          />
        </Field>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("dailyCost")} htmlFor={id("daily")} optional={optional} hint={t("dailyCostHint", { days: MIN_DAYS })}>
          <Input
            id={id("daily")}
            name="dailyCost"
            inputMode="numeric"
            dir="ltr"
            maxLength={20}
            defaultValue={wallet?.dailyCost ?? ""}
          />
        </Field>
        <Field label={t("min")} htmlFor={id("min")} optional={optional} hint={t("minHint")}>
          <Input
            id={id("min")}
            name="minBalance"
            inputMode="numeric"
            dir="ltr"
            maxLength={20}
            placeholder="500000"
            defaultValue={wallet?.minBalance ?? ""}
          />
        </Field>
      </div>
      <Field label={t("label")} htmlFor={id("label")} optional={optional} hint={t("labelHint")}>
        <Input id={id("label")} name="label" dir="auto" maxLength={80} defaultValue={wallet?.label ?? ""} />
      </Field>
    </>
  );
}
