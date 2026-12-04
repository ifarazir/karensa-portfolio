import { getTranslations } from "next-intl/server";
import type { Locale } from "@/lib/portal/access";
import { answerRound } from "@/lib/portal/actions/requests";
import type { Question } from "@/lib/portal/db/schema";
import { fmtDate, fmtNum, isolate, listSep } from "@/lib/portal/format";
import type { roundsOf } from "@/lib/portal/queries";
import ActionForm from "./ActionForm";
import FileInput from "./FileInput";
import SubmitButton from "./SubmitButton";
import { Badge, Field, FileList } from "./ui";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

type Round = Awaited<ReturnType<typeof roundsOf>>[number];

export default async function Rounds({
  rounds,
  locale,
  canAnswer,
}: {
  rounds: Round[];
  locale: Locale;
  canAnswer: boolean;
}) {
  const t = await getTranslations({ locale, namespace: "portal" });
  return (
    <div className="space-y-4">
      {rounds.map((r) => {
        const open = !r.answeredAt;
        return (
          <Card
            key={r.id}
            className={cn(open && "border-amber-400/70 ring-1 ring-amber-400/40")}
          >
            <CardHeader className="flex-row flex-wrap items-center gap-2 space-y-0 pb-4">
              <h3 className="font-semibold">{t("request.round", { n: fmtNum(r.position, locale) })}</h3>
              {open ? (
                <Badge tone="amber">{t("request.roundWaiting")}</Badge>
              ) : (
                <Badge tone="green">{t("request.roundAnswered", { date: fmtDate(r.answeredAt, locale) })}</Badge>
              )}
              {r.sentBy && (
                <span className="text-xs text-muted-foreground">
                  {t("request.roundSentBy", { name: isolate(r.sentBy) })} · {fmtDate(r.sentAt, locale)}
                </span>
              )}
            </CardHeader>
            <CardContent>
              {r.message && (
                <p className="mb-5 whitespace-pre-wrap rounded-md bg-muted px-3 py-2 text-sm leading-7" dir="auto">
                  {r.message}
                </p>
              )}
              {open && canAnswer ? (
                <ActionForm action={answerRound} errorNs="portal.request.errors" className="space-y-5">
                  <input type="hidden" name="locale" value={locale} />
                  <input type="hidden" name="roundId" value={r.id} />
                  {r.questions.map((q, i) => (
                    <QuestionInput key={q.id} q={q} index={i} locale={locale} />
                  ))}
                  <div className="flex justify-end border-t pt-4">
                    <SubmitButton>{t("request.answerSubmit")}</SubmitButton>
                  </div>
                </ActionForm>
              ) : (
                <dl className="space-y-4">
                  {r.questions.map((q, i) => {
                    const a = r.answers?.[q.id];
                    let value: React.ReactNode;
                    if (q.kind === "file") {
                      const ids = Array.isArray(a) ? a : [];
                      const files = r.files.filter((f) => ids.includes(f.id));
                      value = files.length ? <FileList files={files} locale={locale} /> : null;
                    } else if (q.kind === "yesno") {
                      value = a === "yes" ? t("common.yes") : a === "no" ? t("common.no") : null;
                    } else if (Array.isArray(a)) {
                      value = a.join(listSep(locale));
                    } else {
                      value = a || null;
                    }
                    return (
                      <div key={q.id}>
                        <dt className="text-sm font-medium">
                          {fmtNum(i + 1, locale)}. {q.label}
                        </dt>
                        <dd className="mt-1 whitespace-pre-wrap text-sm leading-7 text-muted-foreground" dir="auto">
                          {value ?? (open ? "—" : <span className="italic">{t("request.noAnswer")}</span>)}
                        </dd>
                      </div>
                    );
                  })}
                </dl>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

async function QuestionInput({ q, index, locale }: { q: Question; index: number; locale: Locale }) {
  const t = await getTranslations({ locale, namespace: "portal" });
  const name = `q_${q.id}`;
  const id = `q-${q.id}`;
  const label = `${fmtNum(index + 1, locale)}. ${q.label}`;
  const optional = q.required ? undefined : t("common.optional");

  if (q.kind === "file") {
    return (
      <Field label={label} optional={optional} hint={q.help}>
        <FileInput name={name} id={id} locale={locale} label="" required={q.required} />
      </Field>
    );
  }

  if (q.kind === "single" || q.kind === "multi" || q.kind === "yesno") {
    const options =
      q.kind === "yesno"
        ? [
            { value: "yes", label: t("common.yes") },
            { value: "no", label: t("common.no") },
          ]
        : (q.options ?? []).map((o) => ({ value: o, label: o }));
    // The server checks required answers; Radix's hidden inputs can't show the browser's own message.
    return (
      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm font-medium leading-6">
          {label}
          {optional && <span className="ms-1 font-normal text-muted-foreground">({optional})</span>}
        </legend>
        {q.help && <p className="-mt-1 mb-1 text-xs text-muted-foreground">{q.help}</p>}
        {q.kind === "multi" ? (
          <div className="grid gap-2.5">
            {options.map((o, i) => (
              <div key={o.value} className="flex items-center gap-2.5">
                <Checkbox id={`${id}-${i}`} name={name} value={o.value} />
                <Label htmlFor={`${id}-${i}`} className="font-normal leading-6">{o.label}</Label>
              </div>
            ))}
          </div>
        ) : (
          <RadioGroup name={name} className="gap-2.5">
            {options.map((o, i) => (
              <div key={o.value} className="flex items-center gap-2.5">
                <RadioGroupItem id={`${id}-${i}`} value={o.value} />
                <Label htmlFor={`${id}-${i}`} className="font-normal leading-6">{o.label}</Label>
              </div>
            ))}
          </RadioGroup>
        )}
      </fieldset>
    );
  }

  return (
    <Field label={label} htmlFor={id} optional={optional} hint={q.help}>
      {q.kind === "long" ? (
        <Textarea id={id} name={name} rows={4} required={q.required} className="leading-7" dir="auto" />
      ) : (
        <Input id={id} name={name} required={q.required} dir="auto" />
      )}
    </Field>
  );
}
