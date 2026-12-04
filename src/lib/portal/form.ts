import { asLocale, type Locale } from "./access";

export type FormState = { error?: string; ok?: string } | undefined;

export function str(form: FormData, key: string, max = 5000): string {
  const v = form.get(key);
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

export function optStr(form: FormData, key: string, max = 5000): string | null {
  return str(form, key, max) || null;
}

export function oneOf<T extends string>(value: string, allowed: readonly T[], fallback: T): T {
  return (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

export function localeOf(form: FormData): Locale {
  return asLocale(form.get("locale"));
}

/** yyyy-mm-dd from <input type="date"> → Date at noon UTC, or null. */
export function dateOrNull(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const d = new Date(`${value}T12:00:00Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function uuid(form: FormData, key: string): string {
  const v = str(form, key, 64);
  if (!UUID_RE.test(v)) throw new Error(`invalid ${key}`);
  return v;
}
