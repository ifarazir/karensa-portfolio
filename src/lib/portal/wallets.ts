import "server-only";
import type { WalletProvider } from "./db/schema";

/**
 * Reading a wallet balance from each service, in Toman.
 *
 * - Kavenegar: documented, `account/info` → `remaincredit` in Rial.
 * - ArvanCloud: no public billing API. `resid/v1/wallets/me` is what Arvan's
 *   own panel calls. It works with a machine user holding the Billing reporter
 *   role, but is undocumented and may change without notice.
 * - Ehrazino: documented, `/api/v1/balance/` → `availableRial`
 *   (balance plus credit limit, what can still be spent).
 * - Liara: documented, `/v1/billing` → `user.balance` (or `team.balance`) in Toman.
 * - ParsPack: no public API for the account wallet or its invoices. PaaS credit
 *   (`my-credit`) is not the wallet: an account without PaaS apps reads 0 there
 *   whatever its wallet holds. The wallet is tried at the undocumented endpoint
 *   ParsPack's own panel calls (readParspackWallet); when that refuses the token,
 *   the admin enters the balance with a daily cost and the portal counts it
 *   down (wallet-runway.ts). The token reads
 *   the account's domains and hosts with their renewal dates and whether the
 *   renewal is paid, which become the brand's services. Each part the token has
 *   no permission for is skipped.
 */

export const WALLET_INFO: Record<WalletProvider, { name: string; site: string }> = {
  kavenegar: { name: "Kavenegar", site: "https://panel.kavenegar.com" },
  arvan: { name: "ArvanCloud", site: "https://panel.arvancloud.ir" },
  ehrazino: { name: "Ehrazino", site: "https://ehrazino.com/dashboard" },
  liara: { name: "Liara", site: "https://console.liara.ir" },
  parspack: { name: "ParsPack", site: "https://my.parspack.com" },
};

/** Why a read failed; each has a message in portal.wallet.errors. */
export type WalletError = "auth" | "ip" | "disabled" | "network" | "format" | "http";

export class WalletReadError extends Error {
  constructor(public code: WalletError, detail?: string) {
    super(detail ?? code);
  }
}

const TIMEOUT_MS = 15_000;

async function fetchJson(url: string, headers: Record<string, string>) {
  let res: Response;
  try {
    res = await fetch(url, { headers: { accept: "application/json", ...headers }, signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store" });
  } catch (err) {
    throw new WalletReadError("network", String(err));
  }
  return res;
}

async function getJson(url: string, headers: Record<string, string> = {}) {
  const res = await fetchJson(url, headers);
  if (res.status === 401 || res.status === 403) throw new WalletReadError("auth", `HTTP ${res.status}`);
  if (!res.ok) throw new WalletReadError("http", `HTTP ${res.status}`);
  try {
    return (await res.json()) as unknown;
  } catch {
    throw new WalletReadError("format", "not JSON");
  }
}

/** obj.a.b.c as a finite number, or throws "format". */
function num(obj: unknown, ...path: string[]): number {
  let v: unknown = obj;
  for (const p of path) v = v && typeof v === "object" ? (v as Record<string, unknown>)[p] : undefined;
  const n = typeof v === "string" ? Number(v) : v;
  if (typeof n !== "number" || !Number.isFinite(n)) throw new WalletReadError("format", `no ${path.join(".")}`);
  return n;
}

const rialToToman = (n: number) => Math.round(n / 10);

/** A domain or host on the account, to keep in the brand's services. Dates are YYYY-MM-DD. */
export type SyncedService = {
  sourceId: string;
  kind: "domain" | "host";
  title: string;
  startsAt: string | null;
  expiresAt: string;
  /** The renewal invoice is open. */
  unpaid: boolean;
};

/**
 * A wallet read: the balance in Toman (null when the service gives none), and
 * for an account that lists its services, those it could read and which kinds
 * that covers (a kind left out was not readable, so its services stay as they are).
 */
export type WalletReading = {
  balance: number | null;
  services?: SyncedService[];
  syncedKinds?: SyncedService["kind"][];
  /** Read, but only in part: shown on the card like an error, the balance still counts. */
  warning?: "services";
};

export async function readWallet(provider: WalletProvider, apiKey: string, accountId?: string | null): Promise<WalletReading> {
  if (provider === "parspack") return readParspack(apiKey);
  return { balance: await readBalance(provider, apiKey, accountId) };
}

async function readBalance(provider: Exclude<WalletProvider, "parspack">, apiKey: string, accountId?: string | null): Promise<number> {
  switch (provider) {
    case "kavenegar": {
      // On an error Kavenegar sends the same code as the HTTP status and in
      // return.status, so the body is read whatever the status.
      const res = await fetchJson(`https://api.kavenegar.com/v1/${encodeURIComponent(apiKey)}/account/info.json`, {});
      const body = (await res.json().catch(() => null)) as unknown;
      let status: number;
      try {
        status = num(body, "return", "status");
      } catch {
        throw new WalletReadError(res.ok ? "format" : "http", `HTTP ${res.status}`);
      }
      if (status === 403) throw new WalletReadError("auth", "status 403");
      if (status === 401) throw new WalletReadError("disabled", "status 401");
      // 407: the account's security settings only let set IPs read it; 416, 429: IP not allowed.
      if (status === 407 || status === 416 || status === 429) throw new WalletReadError("ip", `status ${status}`);
      if (status !== 200) throw new WalletReadError("http", `status ${status}`);
      return rialToToman(num(body, "entries", "remaincredit"));
    }
    case "arvan": {
      const headers = { authorization: `Apikey ${apiKey.replace(/^apikey\s*/i, "")}` };
      const body = await getJson("https://napi.arvancloud.ir/resid/v1/wallets/me", headers);
      const data = (body as { data?: Record<string, unknown> })?.data ?? {};
      let total: number;
      try {
        total = num(data, "totalBalance");
      } catch {
        total = num(data, "total_balance");
      }
      if (data.isNegative === true && total > 0) total = -total;
      // The currency isn't documented; ask for it and assume Rial when it says nothing clear.
      const currency = await getJson("https://napi.arvancloud.ir/resid/v1/wallets/me/currency", headers)
        .then((c) => String((c as { data?: { currency?: unknown } })?.data?.currency ?? "").toUpperCase())
        .catch(() => "");
      return currency === "IRT" || currency === "TOMAN" ? Math.round(total) : rialToToman(total);
    }
    case "ehrazino": {
      const body = await getJson("https://ehrazino.com/api/v1/balance/", { authorization: `Bearer ${apiKey}` });
      return rialToToman(num(body, "data", "availableRial"));
    }
    case "liara": {
      const url = accountId ? `https://api.liara.ir/v1/billing?teamID=${encodeURIComponent(accountId)}` : "https://api.liara.ir/v1/billing";
      const body = await getJson(url, { authorization: `Bearer ${apiKey}` });
      return Math.round(num(body, accountId ? "team" : "user", "balance"));
    }
  }
}

const PARSPACK = "https://my.parspack.com";
const MAX_PAGES = 20;

/**
 * null when this token may not read that part (401/403/404), so the rest still counts.
 * A refusal (401/403) is noted in `denied`, so a token missing a permission is shown, not skipped.
 */
async function optional<T>(part: string, denied: string[], read: () => Promise<T>): Promise<T | null> {
  try {
    return await read();
  } catch (err) {
    if (err instanceof WalletReadError && (err.code === "auth" || (err.code === "http" && err.message === "HTTP 404"))) {
      if (err.code === "auth") denied.push(part);
      console.warn(`[portal] parspack ${part}: ${err.message}`);
      return null;
    }
    throw err;
  }
}

const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : typeof v === "number" ? String(v) : null);
const rows = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter((r) => r && typeof r === "object") : []);
const date = (v: unknown) => {
  const d = str(v)?.slice(0, 10);
  return d && /^\d{4}-\d{2}-\d{2}$/.test(d) && !d.startsWith("0000") ? d : null;
};

/**
 * Domain states that are not the brand's: cancelled, expired or moved away, and
 * "pending", an order never paid (it has no expiry date, so its due date, the
 * order day, would show as an expiry long past).
 */
const DOMAIN_GONE = new Set(["cancelled", "expired", "transferred away", "fraud", "pending"]);
const HOST_KEPT = new Set(["active", "suspended"]);

/**
 * The account wallet in Toman, from `bridge/v8/customer/finance/wallets`: not in
 * the public API, it is what ParsPack's panel calls, with an X-Client-Host header.
 * It may take only a panel login and not an API token, and may change without
 * notice, so any failure means no balance, never a failed read.
 */
async function readParspackWallet(headers: Record<string, string>): Promise<number | null> {
  try {
    const body = (await getJson(`${PARSPACK}/api/bridge/v8/customer/finance/wallets`, {
      ...headers,
      "x-client-host": "my.parspack.com",
    })) as { data?: unknown };
    const list = rows(body?.data);
    // Type 1 is the main wallet, the one the panel shows as "your credit".
    const main = list.find((w) => Number(w.type) === 1) ?? list[0];
    const n = main ? Number(main.balance) : NaN;
    return Number.isFinite(n) ? Math.round(n) : null;
  } catch (err) {
    console.info(`[portal] parspack wallet: ${err instanceof Error ? err.message : String(err)}`);
    return null;
  }
}

async function readParspack(token: string): Promise<WalletReading> {
  const headers = { authorization: `Bearer ${token.replace(/^bearer\s*/i, "")}` };
  const today = new Date().toISOString().slice(0, 10);
  const denied: string[] = [];

  const [wallet, credit, domains, hosts] = await Promise.all([
    readParspackWallet(headers),
    // Read only to tell an accepted token from a refused one: PaaS credit is not
    // the account wallet (see the top of this file), so it is never the balance.
    optional("credit", denied, async () => {
      await getJson(`${PARSPACK}/api/paas/public/v1/my-credit`, headers);
      return true;
    }),
    optional("domains", denied, async () => {
      const out: SyncedService[] = [];
      for (let page = 1; page <= MAX_PAGES; page++) {
        const body = (await getJson(`${PARSPACK}/api/chost/v1/domains/domain/list?perpage=100&page=${page}`, headers)) as {
          data?: unknown;
          meta?: { last_page?: unknown };
        };
        for (const d of rows(body?.data)) {
          const id = str(d.id) ?? str(d.domain_id);
          const name = str(d.domain);
          const expiresAt = date(d.expirydate) ?? date(d.nextduedate);
          if (!id || !name || !expiresAt || DOMAIN_GONE.has(String(d.status).toLowerCase())) continue;
          const unpaid = String(d.payment_status).toLowerCase() === "unpaid";
          if (unpaid) {
            const { status, payment_status, regdate, expirydate, nextduedate } = d;
            console.info(`[portal] parspack unpaid domain ${name}`, { id, status, payment_status, regdate, expirydate, nextduedate });
          }
          out.push({ sourceId: `domain:${id}`, kind: "domain", title: name, startsAt: date(d.regdate), expiresAt, unpaid });
        }
        if (!(Number(body?.meta?.last_page) > page)) break;
      }
      // A domain ordered again (a transfer, a new order) is listed once per order:
      // keep the one that runs longest, the registration the brand holds now.
      const byName = new Map<string, SyncedService>();
      for (const s of out) {
        const key = s.title.toLowerCase();
        const seen = byName.get(key);
        if (!seen || s.expiresAt > seen.expiresAt) byName.set(key, s);
      }
      return [...byName.values()];
    }),
    optional("hosts", denied, async () => {
      const body = (await getJson(`${PARSPACK}/api/chost/v1/hosting/hosts`, headers)) as { data?: unknown };
      const out: SyncedService[] = [];
      for (const h of rows(body?.data)) {
        const id = str(h.id);
        const expiresAt = date(h.nextduedate);
        const status = String(h.status).toLowerCase();
        if (!id || !expiresAt || !HOST_KEPT.has(status)) continue;
        // No invoice status for hosts: suspended, or past the due date, means the renewal is unpaid.
        const unpaid = status === "suspended" || expiresAt < today;
        out.push({ sourceId: `host:${id}`, kind: "host", title: str(h.domain) ?? `#${id}`, startsAt: date(h.regdate), expiresAt, unpaid });
      }
      return out;
    }),
  ]);

  if (wallet === null && credit === null && domains === null && hosts === null) throw new WalletReadError("auth", "no part readable");
  return {
    balance: wallet,
    services: [...(domains ?? []), ...(hosts ?? [])],
    syncedKinds: [...(domains ? (["domain"] as const) : []), ...(hosts ? (["host"] as const) : [])],
    // Read, but the domain or host list was refused: the services would quietly never come.
    warning: denied.includes("domains") || denied.includes("hosts") ? "services" : undefined,
  };
}
