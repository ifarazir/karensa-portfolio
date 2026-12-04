import { getTranslations } from "next-intl/server";
import type { Locale } from "@/lib/portal/access";
import { answerRound } from "@/lib/portal/actions/requests";
import type { Question } from "@/lib/portal/db/schema";
import { fmtDate, fmtNum, listSep } from "@/lib/portal/format";
import type { roundsOf } from "@/lib/portal/queries";
import ActionForm from "./ActionForm";
import FileInput from "./FileInput";
import SubmitButton from "./SubmitButton";
import { Badge, FileList } from "./ui";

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
          <article
            key={r.id}
            className={open ? "rounded-xl border-2 border-amber-400/70 bg-card p-5" : "p-card p-5"}
          >
            <header className="mb-4 flex flex-wrap items-center gap-2">
              <h3 className="font-bold">{t("request.round", { n: fmtNum(r.position, locale) })}</h3>
              {open ? (
                <Badge tone="amber">{t("request.roundWaiting")}</Badge>
              ) : (
                <Badge tone="green">{t("request.roundAnswered", { date: fmtDate(r.answeredAt, locale) })}</Badge>
              )}
              {r.sentBy && (
                <span className="text-xs text-muted-foreground">
                  {t("request.roundSentBy", { name: r.sentBy })} · {fmtDate(r.sentAt, locale)}
                </span>
              )}
            </header>

            {r.message && (
              <p className="mb-4 whitespace-pre-wrap rounded-lg bg-secondary px-3 py-2 text-sm leading-7" dir="auto">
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
                <div className="flex justify-end border-t border-border pt-4">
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
          </article>
        );
      })}
    </div>
  );
}

async function QuestionInput({ q, index, locale }: { q: Question; index: number; locale: Locale }) {
  const t = await getTranslations({ locale, namespace: "portal" });
  const name = `q_${q.id}`;
  const id = `q-${q.id}`;
  const label = (
    <>
      {fmtNum(index + 1, locale)}. {q.label}
      {!q.required && <span className="ms-1 font-normal text-muted-foreground">({t("common.optional")})</span>}
    </>
  );
  const help = q.help ? <p className="mb-2 text-xs text-muted-foreground">{q.help}</p> : null;

  if (q.kind === "file") {
    return (
      <div>
        <p className="p-label">{label}</p>
        {help}
        <FileInput name={name} id={id} locale={locale} label="" required={q.required} />
      </div>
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
    const type = q.kind === "multi" ? "checkbox" : "radio";
    return (
      <fieldset>
        <legend className="p-label">{label}</legend>
        {help}
        <div className="space-y-2">
          {options.map((o, i) => (
            <label key={o.value} className="flex items-center gap-2.5 text-sm">
              <input
                type={type}
                name={name}
                value={o.value}
                required={q.required && type === "radio" && i === 0}
                className="size-4 accent-foreground"
              />
              {o.label}
            </label>
          ))}
        </div>
      </fieldset>
    );
  }

  return (
    <div>
      <label htmlFor={id} className="p-label">{label}</label>
      {help}
      {q.kind === "long" ? (
        <textarea id={id} name={name} rows={4} required={q.required} className="p-input leading-7" />
      ) : (
        <input id={id} name={name} required={q.required} className="p-input" />
      )}
    </div>
  );
}
