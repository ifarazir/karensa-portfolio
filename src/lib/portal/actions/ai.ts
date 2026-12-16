"use server";

import { eq } from "drizzle-orm";
import { requireProjectView, requireUser, asLocale } from "../access";
import { AiError, chat, takeAiSlot, unfence } from "../ai";
import { db, schema } from "../db";
import { REQUEST_TYPES } from "../db/schema";
import { UUID_RE } from "../form";
import { RICH_TEXT_MAX, richTextToPlain, sanitizeRichText } from "../richtext";

export type AiResult = { ok: true; text: string } | { ok: false; error: "unavailable" | "failed" | "busy" | "empty" };

const DESCRIPTION_CHARS = 8000;

/** The site writes the ezafe after a silent h as ‌ی (صفحه‌ی); models like ٔ (صفحهٔ). */
const fixEzafe = (text: string) => text.replace(/[هۀ]ٔ|ۀ/g, "ه\u200cی");

async function guard(locale: string, projectId: string) {
  if (!UUID_RE.test(projectId)) throw new Error("invalid projectId");
  const user = await requireUser(asLocale(locale));
  await requireProjectView(user, projectId);
  takeAiSlot(user.id);
  return user;
}

function fail(err: unknown): AiResult {
  if (err instanceof AiError) return { ok: false, error: err.code };
  throw err;
}

/** A short title for a request, from its description and the project's own description. */
export async function suggestRequestTitle(input: {
  locale: string;
  projectId: string;
  type: string;
  description: string;
}): Promise<AiResult> {
  const plain = richTextToPlain(String(input.description).slice(0, RICH_TEXT_MAX)).slice(0, DESCRIPTION_CHARS);
  if (!plain.replace(/🖼️/g, "").trim()) return { ok: false, error: "empty" };
  try {
    await guard(input.locale, input.projectId);
    const [project] = await db
      .select({ name: schema.project.name, description: schema.project.description })
      .from(schema.project)
      .where(eq(schema.project.id, input.projectId));
    const type = (REQUEST_TYPES as readonly string[]).includes(input.type) ? input.type : "feature";
    const about = richTextToPlain(project?.description).slice(0, 2000);

    const raw = await chat(
      [
        "You write the title of a request a client files with a software studio.",
        "Write one short, specific title (ideally 4 to 10 words) that says what the client wants.",
        "Write it in the same language as the request's description. For Persian, use standard written Persian with correct half-spaces (ZWNJ), and write the ezafe after a silent h as ‌ی (صفحه‌ی), never ٔ.",
        "Return only the title: no quotes, no trailing period, no prefix like 'Title:'.",
      ].join("\n"),
      [
        `Project: ${project?.name ?? ""}`,
        about ? `About the project:\n${about}` : "",
        `Request type: ${type}`,
        `Request description:\n${plain}`,
      ]
        .filter(Boolean)
        .join("\n\n"),
      200,
    );
    const title = fixEzafe(unfence(raw))
      .split("\n")[0]
      .replace(/^(title|عنوان)\s*[:：]\s*/i, "")
      .replace(/^["'«“]+|["'»”.]+$/g, "")
      .trim()
      .slice(0, 200);
    if (!title) return { ok: false, error: "failed" };
    return { ok: true, text: title };
  } catch (err) {
    return fail(err);
  }
}

const IMG_RE = /<img\b[^>]*>/gi;
const token = (i: number) => `[[IMG${i}]]`;

/**
 * Rewrites a description in clean, standard prose and keeps its meaning,
 * structure and images. Images never reach the model: they are swapped for
 * tokens and put back afterwards, and any the model dropped go at the end.
 */
export async function rewriteRequestDescription(input: {
  locale: string;
  projectId: string;
  description: string;
}): Promise<AiResult> {
  const html = sanitizeRichText(String(input.description).slice(0, RICH_TEXT_MAX));
  if (!richTextToPlain(html).replace(/🖼️/g, "").trim()) return { ok: false, error: "empty" };
  const images: string[] = [];
  const masked = html.replace(IMG_RE, (tag) => token(images.push(tag) - 1));
  if (masked.length > 40_000) return { ok: false, error: "failed" };
  try {
    await guard(input.locale, input.projectId);
    const raw = await chat(
      [
        "You copy-edit a request a client wrote for a software studio. The text is HTML from a rich-text editor.",
        "Rewrite the wording so it reads clean, clear and polite in standard written language: fix slang, colloquial or spoken forms, dialect, typos, punctuation and messy sentences.",
        "Keep the same language. For Persian, write standard written Persian (not spoken forms like «میخوام»، «اینو»، «بشه») with correct half-spaces (ZWNJ) and Persian punctuation. Write the ezafe after a silent h as ‌ی (صفحه‌ی), never ٔ.",
        "Keep every fact, request, number, name, link and technical term. Do not add new information, opinions, greetings or a summary. Do not translate.",
        "Keep the HTML structure: the same kinds of blocks (p, h2, h3, ul, ol, li, blockquote, pre), their dir and style attributes, links and inline formatting. You may split a long run-on paragraph or turn an obvious list into a list.",
        "Leave tokens like [[IMG0]] exactly as they are, in the same place.",
        "Return only the HTML, with no code fences or explanation.",
      ].join("\n"),
      masked,
      8000,
    );
    let out = sanitizeRichText(fixEzafe(unfence(raw)));
    images.forEach((tag, i) => {
      out = out.includes(token(i)) ? out.split(token(i)).join(tag) : `${out}<p dir="auto">${tag}</p>`;
    });
    out = out.replace(/\[\[IMG\d+\]\]/g, "");
    if (!richTextToPlain(out).trim()) return { ok: false, error: "failed" };
    return { ok: true, text: out };
  } catch (err) {
    return fail(err);
  }
}
