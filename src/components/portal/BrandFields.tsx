import { getTranslations } from "next-intl/server";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { Locale } from "@/lib/portal/access";
import type { Brand } from "@/lib/portal/db/schema";
import LogoPicker from "./LogoPicker";
import { Field } from "./ui";

/** Fields of the create and edit brand dialogs. */
export default async function BrandFields({
  locale,
  brand,
  logo = null,
}: {
  locale: Locale;
  brand?: Brand;
  logo?: string | null;
}) {
  const t = await getTranslations({ locale, namespace: "portal" });
  const optional = t("common.optional");
  return (
    <>
      <input type="hidden" name="locale" value={locale} />
      {brand && <input type="hidden" name="brandId" value={brand.id} />}
      <Field label={t("brand.logo")} optional={optional}>
        <LogoPicker
          current={logo}
          labels={{ choose: t("brand.chooseLogo"), hint: t("brand.logoHint"), remove: t("brand.removeLogo") }}
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("brand.name")} htmlFor="brand-name">
          <Input id="brand-name" name="name" required maxLength={120} defaultValue={brand?.name} dir="auto" />
        </Field>
        <Field label={t("brand.legalName")} htmlFor="brand-legal" optional={optional}>
          <Input id="brand-legal" name="legalName" maxLength={200} defaultValue={brand?.legalName ?? ""} dir="auto" />
        </Field>
        <Field label={t("brand.phone")} htmlFor="brand-phone" optional={optional}>
          <Input id="brand-phone" name="phone" type="tel" maxLength={60} defaultValue={brand?.phone ?? ""} dir="ltr" className="rtl:text-end" />
        </Field>
        <Field label={t("brand.email")} htmlFor="brand-email" optional={optional}>
          <Input id="brand-email" name="email" type="email" maxLength={200} defaultValue={brand?.email ?? ""} dir="ltr" className="rtl:text-end" />
        </Field>
        <Field label={t("brand.website")} htmlFor="brand-website" optional={optional} className="sm:col-span-2">
          <Input
            id="brand-website"
            name="website"
            maxLength={300}
            defaultValue={brand?.website ?? ""}
            placeholder="example.com"
            dir="ltr"
            className="rtl:text-end"
          />
        </Field>
      </div>
      <Field label={t("brand.address")} htmlFor="brand-address" optional={optional}>
        <Textarea id="brand-address" name="address" rows={2} maxLength={500} defaultValue={brand?.address ?? ""} dir="auto" />
      </Field>
      <Field label={t("brand.notes")} htmlFor="brand-notes" optional={optional} hint={t("brand.notesHint")}>
        <Textarea id="brand-notes" name="notes" rows={4} maxLength={5000} defaultValue={brand?.notes ?? ""} dir="auto" />
      </Field>
    </>
  );
}
