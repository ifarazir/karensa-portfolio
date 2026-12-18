import "server-only";
import type { WalletProvider } from "./db/schema";

/**
 * Reading a wallet balance from each service, in Toman.
 *
 * - Kavenegar: documented, `account/info` → `remaincredit` in Rial.
 * - ArvanCloud: no public billing API. `resid/v1/wallets/me` is what Arvan's
 *   own panel calls; it may change without notice, hence the clear error.
 * - Ehrazino: documented, `/api/v1/balance/` → `availableRial`
 *   (balance plus credit limit, what can still be spent).
 * - Liara: documented, `/v1/billing` → `user.balance` (or `team.balance`) in Toman.
 */

export const WALLET_INFO: Record<WalletProvider, { name: string; site: string; experimental?: boolean }> = {
  kavenegar: { name: "Kavenegar", site: "https://panel.kavenegar.com" },
  arvan: { name: "ArvanCloud", site: "https://panel.arvancloud.ir", experimental: true },
  ehrazino: { name: "Ehrazino", site: "https://ehrazino.com/dashboard" },
  liara: { name: "Liara", site: "https://console.liara.ir" },
};

/** Why a read failed; each has a message in portal.wallet.errors. */
export type WalletError = "auth" | "network" | "format" | "http";

export class WalletReadError extends Error {
  constructor(public code: WalletError, detail?: string) {
    super(detail ?? code);
  }
}

const TIMEOUT_MS = 15_000;

async function getJson(url: string, headers: Record<string, string> = {}) {
  let res: Response;
  try {
    res = await fetch(url, { headers: { accept: "application/json", ...headers }, signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store" });
  } catch (err) {
    throw new WalletReadError("network", String(err));
  }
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

export async function readBalance(provider: WalletProvider, apiKey: string, accountId?: string | null): Promise<number> {
  switch (provider) {
    case "kavenegar": {
      const body = await getJson(`https://api.kavenegar.com/v1/${encodeURIComponent(apiKey)}/account/info.json`);
      // Kavenegar answers HTTP 200 with return.status 418 or 401 for a bad key, too.
      const status = num(body, "return", "status");
      if (status === 401 || status === 403 || status === 418) throw new WalletReadError("auth", `status ${status}`);
      if (status !== 200) throw new WalletReadError("http", `status ${status}`);
      return rialToToman(num(body, "entries", "remaincredit"));
    }
    case "arvan": {
      const headers = { authorization: apiKey.startsWith("Apikey ") ? apiKey : `Apikey ${apiKey}` };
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
