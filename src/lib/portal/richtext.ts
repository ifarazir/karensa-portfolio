import "server-only";
import sanitizeHtml from "sanitize-html";
import { escapeHtml } from "./email";

/**
 * Descriptions are stored as HTML from the rich-text editor. Rows written
 * before the editor existed are plain text, so every reader goes through
 * these helpers instead of trusting the column's format.
 */

/** Longest description we keep, in characters of HTML. */
export const RICH_TEXT_MAX = 1_000_000;

const BLOCKS = ["p", "h2", "h3", "ul", "ol", "li", "blockquote", "pre"];

const OWN_IMAGE = /^\/api\/portal\/files\/[0-9a-f-]{36}$/i;

const DIR = { name: "dir", multiple: false, values: ["ltr", "rtl", "auto"] };

const OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [...BLOCKS, "br", "hr", "strong", "b", "em", "i", "u", "s", "code", "a", "img"],
  allowedAttributes: {
    ...Object.fromEntries(BLOCKS.map((tag) => [tag, [DIR, "style"]])),
    ol: [DIR, "style", "start"],
    a: ["href", "target", "rel"],
    img: ["src", "alt", "loading"],
  },
  allowedStyles: {
    "*": { "text-align": [/^(left|right|center|justify)$/] },
  },
  allowedSchemes: ["http", "https", "mailto", "tel"],
  allowedSchemesByTag: { img: [] },
  // Images only from our own upload route: no tracking pixels or hotlinks.
  exclusiveFilter: (frame) => frame.tag === "img" && !OWN_IMAGE.test(frame.attribs.src ?? ""),
  transformTags: {
    a: sanitizeHtml.simpleTransform("a", { target: "_blank", rel: "noopener noreferrer nofollow" }),
    img: sanitizeHtml.simpleTransform("img", { loading: "lazy" }),
  },
};

/** True when the value came from the editor rather than the old textarea. */
export function isRichText(value: string) {
  return /^\s*<(p|h2|h3|ul|ol|blockquote|pre|hr|img)[\s>/]/i.test(value);
}

export function sanitizeRichText(html: string) {
  return sanitizeHtml(html, OPTIONS);
}

/** Old plain text → paragraphs, so the editor and the page treat both alike. */
export function plainToHtml(text: string) {
  return text
    .split(/\n{2,}/)
    .map((para) => `<p dir="auto">${escapeHtml(para).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

/** Safe HTML for the page or the editor, whichever format the row is in. */
export function toRichHtml(value: string | null | undefined) {
  if (!value) return "";
  return isRichText(value) ? sanitizeRichText(value) : plainToHtml(value);
}

/** Readable plain text: blocks on their own lines, list items bulleted. */
export function richTextToPlain(value: string | null | undefined) {
  if (!value) return "";
  if (!isRichText(value)) return value.trim();
  const marked = value
    // A list item's paragraph shouldn't add a second line break.
    .replace(/<\/p>\s*<\/li>/gi, "</li>")
    .replace(/<li[^>]*>\s*<p[^>]*>/gi, "<li>")
    .replace(/<li[^>]*>/gi, "\n• ")
    .replace(/<img[^>]*>/gi, "\n🖼️\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|h2|h3|blockquote|pre)>/gi, "\n")
    .replace(/<\/(ul|ol)>/gi, "\n\n");
  const text = sanitizeHtml(marked, { allowedTags: [], allowedAttributes: {} });
  return decodeEntities(text)
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function decodeEntities(s: string) {
  return s
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&amp;/g, "&");
}

/**
 * Reads a rich-text field from a form: sanitized HTML, or "" when the editor
 * holds no text (an empty editor still sends `<p></p>`).
 */
export function richTextFrom(form: FormData, key: string) {
  const raw = form.get(key);
  if (typeof raw !== "string") return "";
  const html = sanitizeRichText(raw.slice(0, RICH_TEXT_MAX)).trim();
  return richTextToPlain(html) ? html : "";
}
