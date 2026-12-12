import { getTranslations } from "next-intl/server";
import { Label } from "@/components/ui/label";
import { maxUploadBytes } from "@/lib/portal/storage";
import type { Locale } from "@/lib/portal/access";
import { fmtNum } from "@/lib/portal/format";
import FilePicker from "./FilePicker";

export default async function FileInput({
  name,
  id,
  locale,
  label,
  required = false,
}: {
  name: string;
  id: string;
  locale: Locale;
  label?: string;
  required?: boolean;
}) {
  const t = await getTranslations({ locale, namespace: "portal.common" });
  const mb = Math.round(maxUploadBytes() / 1024 / 1024);
  return (
    <div className="grid gap-2">
      {label !== "" && (
        <Label htmlFor={id}>
          {label ?? t("attachments")}
          {!required && <span className="ms-1 font-normal text-muted-foreground">({t("optional")})</span>}
        </Label>
      )}
      <FilePicker
        id={id}
        name={name}
        required={required}
        locale={locale}
        maxBytes={maxUploadBytes()}
        ariaLabel={label === "" ? t("attachments") : undefined}
        labels={{ add: t("addFiles"), remove: t("remove"), hint: t("filesHint", { mb: fmtNum(mb, locale) }) }}
      />
    </div>
  );
}
