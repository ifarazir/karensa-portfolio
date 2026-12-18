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

/** An amount in Toman, grouped: "۱٬۲۵۰٬۰۰۰ تومان" / "1,250,000 Toman". */
export function fmtMoney(toman: number, l: Locale) {
  const n = new Intl.NumberFormat(l === "fa" ? "fa-IR" : "en-US").format(toman);
  return l === "fa" ? `${n} تومان` : `${n} Toman`;
}

/** Whole days from today to `d`, both counted in Tehran: 0 today, negative once past. */
export function daysUntil(d: Date, from = new Date()) {
  const day = (x: Date) => {
    const [y, m, dd] = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tehran" }).format(x).split("-").map(Number);
    return Date.UTC(y, m - 1, dd) / 86_400_000;
  };
  return Math.round(day(d) - day(from));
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
