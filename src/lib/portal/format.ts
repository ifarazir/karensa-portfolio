import type { Locale } from "./access";

const intlLocale = (l: Locale) => (l === "fa" ? "fa-IR-u-ca-persian" : "en-GB");

export function fmtDate(d: Date | string | null | undefined, l: Locale, withTime = false) {
  if (!d) return "";
  const date = typeof d === "string" ? new Date(d) : d;
  return new Intl.DateTimeFormat(intlLocale(l), {
    // Times are rendered on the server, so pin the zone instead of using the server's.
    timeZone: "Asia/Tehran",
    year: "numeric",
    month: "short",
    day: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  }).format(date);
}

export function fmtNum(n: number, l: Locale) {
  return new Intl.NumberFormat(l === "fa" ? "fa-IR" : "en-US", { useGrouping: false }).format(n);
}

export function fmtSize(bytes: number, l: Locale) {
  const nf = new Intl.NumberFormat(l === "fa" ? "fa-IR" : "en-US", { maximumFractionDigits: 1 });
  if (bytes < 1024 * 1024) return `${nf.format(Math.max(1, Math.round(bytes / 1024)))} KB`;
  return `${nf.format(bytes / 1024 / 1024)} MB`;
}

export function listSep(l: Locale) {
  return l === "fa" ? "، " : ", ";
}

/** yyyy-mm-dd for <input type="date">. */
export function toDateInput(d: Date | null | undefined) {
  return d ? d.toISOString().slice(0, 10) : "";
}

/**
 * Wraps a value in Unicode isolates (FSI…PDI) so a Persian name inside an
 * English sentence, or the reverse, keeps the sentence's word order.
 */
export function isolate(text: string) {
  return `\u2068${text}\u2069`;
}
