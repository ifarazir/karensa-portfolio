import type { ResourceKind } from "./db/schema";

export type Provider = "github" | "gitlab" | "hamgit" | "bitbucket" | "figma";

const PROVIDER_NAMES: Record<Provider, string> = {
  github: "GitHub",
  gitlab: "GitLab",
  hamgit: "Hamgit",
  bitbucket: "Bitbucket",
  figma: "Figma",
};

function host(url: string): string | null {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return null;
  }
}

/** The service a link points to, from its host. Self-hosted GitLab counts when "gitlab" is in the host. */
export function providerOf(url: string | null): Provider | null {
  const h = url ? host(url) : null;
  if (!h) return null;
  if (h === "github.com") return "github";
  if (h === "hamgit.ir" || h.endsWith(".hamgit.ir")) return "hamgit";
  if (h === "gitlab.com" || h.split(".").includes("gitlab")) return "gitlab";
  if (h === "bitbucket.org") return "bitbucket";
  if (h === "figma.com" || h.endsWith(".figma.com")) return "figma";
  return null;
}

export function providerName(p: Provider) {
  return PROVIDER_NAMES[p];
}

/** The kind to use when the form leaves it on "detect". */
export function detectKind(url: string | null, hasFile: boolean): ResourceKind {
  const p = providerOf(url);
  if (p === "figma") return "design";
  if (p) return "repo";
  if (!url) return hasFile ? "file" : "other";
  return "site";
}

/**
 * A readable name for a link: "owner/repo" for a repository, otherwise the
 * host and path without the scheme.
 */
export function titleFromUrl(url: string): string {
  try {
    const u = new URL(url);
    const parts = u.pathname.split("/").filter(Boolean);
    if (providerOf(url) && providerOf(url) !== "figma" && parts.length >= 2) {
      // GitLab groups can nest; drop GitLab's "/-/" route segments and a trailing ".git".
      const end = parts.indexOf("-");
      return (end === -1 ? parts : parts.slice(0, end)).join("/").replace(/\.git$/, "");
    }
    return displayUrl(url);
  } catch {
    return url;
  }
}

/** The URL without scheme, "www." and a trailing slash, for showing under a title. */
export function displayUrl(url: string): string {
  return url.replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/$/, "");
}

/**
 * An http(s) URL from what was typed, adding https:// when the scheme is
 * missing. Null for anything else (javascript:, mailto:, garbage).
 */
export function normalizeUrl(input: string): string | null {
  const raw = input.trim();
  if (!raw) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`;
  try {
    const u = new URL(withScheme);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    if (!u.hostname.includes(".") && u.hostname !== "localhost") return null;
    return u.toString();
  } catch {
    return null;
  }
}
