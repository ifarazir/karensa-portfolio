/**
 * `next` from a login link, if it's a page of this locale's portal. Anything
 * else (another site, "//host", the login page itself) is dropped.
 */
export function portalPath(locale: "fa" | "en", next: string | null | undefined) {
  if (!next || !next.startsWith(`/${locale}/portal`) || next.startsWith("//")) return null;
  const rest = next.slice(`/${locale}/portal`.length);
  if (rest && !/^[/?#]/.test(rest)) return null;
  if (/^\/login(?:[/?#]|$)/.test(rest)) return null;
  return next;
}
