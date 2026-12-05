import { getTranslations } from "next-intl/server";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import type { Locale } from "@/lib/portal/access";
import LogoPicker from "./LogoPicker";
import { Field } from "./ui";

/**
 * Fields of the "new project" dialogs. Pass `brandId` to pin the brand
 * (brand page), or `brands` to offer a choice. `idPrefix` keeps ids unique
 * when two of these dialogs share a page (the sidebar one is on every page).
 */
export default async function ProjectFields({
  locale,
  idPrefix,
  brandId,
  brands = [],
}: {
  locale: Locale;
  idPrefix: string;
  brandId?: string;
  brands?: { id: string; name: string }[];
}) {
  const t = await getTranslations({ locale, namespace: "portal" });
  const optional = t("common.optional");
  return (
    <>
      <input type="hidden" name="locale" value={locale} />
      {brandId && <input type="hidden" name="brandId" value={brandId} />}
      <Field label={t("project.icon")} optional={optional}>
        <LogoPicker
          current={null}
          id={`${idPrefix}-icon`}
          name="icon"
          removeName="removeIcon"
          labels={{ choose: t("project.chooseIcon"), hint: t("project.iconHint"), remove: t("project.removeIcon") }}
        />
      </Field>
      <Field label={t("project.name")} htmlFor={`${idPrefix}-name`}>
        <Input id={`${idPrefix}-name`} name="name" required maxLength={120} dir="auto" />
      </Field>
      {!brandId && (
        <Field label={t("project.brand")} htmlFor={`${idPrefix}-brand`} optional={optional}>
          <NativeSelect id={`${idPrefix}-brand`} name="brandId" defaultValue="">
            <option value="">{t("brand.none")}</option>
            {brands.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </NativeSelect>
        </Field>
      )}
      <Field label={t("project.description")} htmlFor={`${idPrefix}-description`} optional={optional}>
        <Textarea id={`${idPrefix}-description`} name="description" rows={3} maxLength={1000} dir="auto" />
      </Field>
    </>
  );
}
