import { getTranslations } from "next-intl/server";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import type { Locale } from "@/lib/portal/access";
import { updateBrandStaff } from "@/lib/portal/actions/admin";
import { brandStaffOptions } from "@/lib/portal/queries";
import ActionForm from "./ActionForm";
import SubmitButton from "./SubmitButton";

/** The standing team of a brand whose projects a connected platform creates. */
export default async function BrandStaffCard({ brandId, locale }: { brandId: string; locale: Locale }) {
  const t = await getTranslations({ locale, namespace: "portal" });
  const people = await brandStaffOptions(brandId);
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t("brand.staff.title")}</CardTitle>
        <CardDescription className="leading-6">{t("brand.staff.lead")}</CardDescription>
      </CardHeader>
      <CardContent>
        {people.length === 0 ? (
          <p className="text-sm leading-6 text-muted-foreground">{t("brand.staff.empty")}</p>
        ) : (
          <ActionForm action={updateBrandStaff} errorNs="portal.brand.errors" successText={t("brand.staff.saved")}>
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="brandId" value={brandId} />
            <ul className="grid gap-3">
              {people.map((p) => (
                <li key={p.id} className="flex items-start gap-2.5">
                  <Checkbox id={`bs-${p.id}`} name="staffIds" value={p.id} defaultChecked={p.member} className="mt-1" />
                  <Label htmlFor={`bs-${p.id}`} className="grid min-w-0 gap-0.5 font-normal">
                    <span className="truncate leading-6" dir="auto">{p.name}</span>
                    <span className="truncate text-xs text-muted-foreground rtl:text-end" dir="ltr">{p.email}</span>
                  </Label>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex justify-end">
              <SubmitButton variant="outline">{t("common.save")}</SubmitButton>
            </div>
          </ActionForm>
        )}
      </CardContent>
    </Card>
  );
}
