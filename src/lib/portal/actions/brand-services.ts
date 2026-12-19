"use server";

import { revalidatePath } from "next/cache";
import { and, eq, isNull } from "drizzle-orm";
import { requireAdmin } from "../access";
import { db, schema } from "../db";
import { SERVICE_KINDS, WALLET_PROVIDERS, type BrandService, type BrandWallet } from "../db/schema";
import { dateOrNull, localeOf, oneOf, optStr, str, UUID_RE, type FormState } from "../form";
import { checkWallet, checkWallets } from "../monitor";
import { normalizeUrl } from "../resources";
import { encryptSecret, secretHint, secretsConfigured } from "../secrets";

function refresh() {
  revalidatePath("/[locale]/portal", "layout");
}

/** "۱٬۲۵۰٬۰۰۰" or "1,250,000" → 1250000; empty → null. */
function amount(form: FormData, key: string): number | null {
  const digits = str(form, key, 40)
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/\D/g, "");
  if (!digits) return null;
  const n = Number(digits);
  return Number.isSafeInteger(n) ? n : null;
}

/* ----------------------------- services ----------------------------- */

/** Creates (brandId) or updates (serviceId) a service with an expiry date. */
export async function saveService(_prev: FormState, form: FormData): Promise<FormState> {
  await requireAdmin(localeOf(form));
  const serviceId = str(form, "serviceId", 64);
  let current: BrandService | undefined;
  if (serviceId) {
    if (!UUID_RE.test(serviceId)) return { error: "not_found" };
    [current] = await db.select().from(schema.brandService).where(eq(schema.brandService.id, serviceId));
    // One read from a connected account follows that account; it can't be edited here.
    if (!current || current.walletId) return { error: "not_found" };
  }
  const brandId = current?.brandId ?? str(form, "brandId", 64);
  if (!UUID_RE.test(brandId)) return { error: "not_found" };

  const kind = oneOf(str(form, "kind", 20), SERVICE_KINDS, "other");
  const title = str(form, "title", 160);
  const expiresAt = dateOrNull(str(form, "expiresAt", 10));
  if (!title) return { error: "title_required" };
  if (!expiresAt) return { error: "expiry_required" };
  const rawUrl = str(form, "url", 2000);
  const url = rawUrl ? normalizeUrl(rawUrl) : null;
  if (rawUrl && !url) return { error: "bad_url" };
  const fields = {
    kind,
    title,
    provider: optStr(form, "provider", 120),
    url,
    startsAt: dateOrNull(str(form, "startsAt", 10)),
    expiresAt,
    note: optStr(form, "note", 1000),
  };

  if (current) {
    // A new date (a renewal) starts the reminders over.
    const renewed = current.expiresAt.getTime() !== expiresAt.getTime();
    await db
      .update(schema.brandService)
      .set({ ...fields, ...(renewed ? { remindedAt: null } : {}), updatedAt: new Date() })
      .where(eq(schema.brandService.id, current.id));
  } else {
    await db.insert(schema.brandService).values({ ...fields, brandId });
  }
  refresh();
  return { ok: current ? "saved" : "added" };
}

export async function deleteService(form: FormData) {
  await requireAdmin(localeOf(form));
  const id = str(form, "serviceId", 64);
  if (!UUID_RE.test(id)) return;
  await db.delete(schema.brandService).where(and(eq(schema.brandService.id, id), isNull(schema.brandService.walletId)));
  refresh();
}

/* ------------------------------ wallets ------------------------------ */

/**
 * Creates (brandId) or updates (walletId) a wallet, then reads its balance at
 * once so a wrong key shows right away. On edit an empty key keeps the old one.
 */
export async function saveWallet(_prev: FormState, form: FormData): Promise<FormState> {
  await requireAdmin(localeOf(form));
  if (!secretsConfigured()) return { error: "no_secrets_key" };
  const walletId = str(form, "walletId", 64);
  let current: BrandWallet | undefined;
  if (walletId) {
    if (!UUID_RE.test(walletId)) return { error: "not_found" };
    [current] = await db.select().from(schema.brandWallet).where(eq(schema.brandWallet.id, walletId));
    if (!current) return { error: "not_found" };
  }
  const brandId = current?.brandId ?? str(form, "brandId", 64);
  if (!UUID_RE.test(brandId)) return { error: "not_found" };

  const provider = current?.provider ?? oneOf(str(form, "provider", 20), WALLET_PROVIDERS, "kavenegar");
  // Arvan's panel shows keys as "Apikey <uuid>": drop that prefix (readBalance adds it back), then any stray whitespace.
  const apiKey = str(form, "apiKey", 4000).replace(/^apikey\s+/i, "").replace(/\s+/g, "");
  if (!current && !apiKey) return { error: "key_required" };
  const accountId = provider === "liara" ? optStr(form, "accountId", 64) : null;
  if (accountId && !/^[0-9a-f]{24}$/i.test(accountId)) return { error: "bad_team_id" };

  // The entered balance is counted down from when it was entered: saving the form
  // again with the same figure must not move that date and undo the countdown.
  const manualBalance = amount(form, "manualBalance");
  const manualChanged = manualBalance !== (current?.manualBalance ?? null);
  const fields = {
    label: optStr(form, "label", 80),
    accountId,
    minBalance: amount(form, "minBalance"),
    dailyCost: amount(form, "dailyCost") || null,
    ...(manualChanged ? { manualBalance, manualAt: manualBalance === null ? null : new Date() } : {}),
    ...(apiKey ? { secret: encryptSecret(apiKey), secretHint: secretHint(apiKey) } : {}),
  };
  const keyChanged = Boolean(apiKey) || (current ? current.accountId !== accountId : true);

  let row: BrandWallet;
  if (current) {
    [row] = await db
      .update(schema.brandWallet)
      .set({ ...fields, ...(keyChanged ? { balance: null, error: null, checkedAt: null } : {}), updatedAt: new Date() })
      .where(eq(schema.brandWallet.id, current.id))
      .returning();
  } else {
    [row] = await db
      .insert(schema.brandWallet)
      .values({ ...fields, brandId, provider, secret: fields.secret! })
      .returning();
  }
  const checked = await checkWallet(row);
  refresh();
  if (checked.error) return { ok: "saved_unread" };
  return { ok: current ? "saved" : "added" };
}

export async function deleteWallet(form: FormData) {
  await requireAdmin(localeOf(form));
  const id = str(form, "walletId", 64);
  if (!UUID_RE.test(id)) return;
  await db.delete(schema.brandWallet).where(eq(schema.brandWallet.id, id));
  refresh();
}

/** "Check now": reads every wallet of the brand again. */
export async function refreshWallets(form: FormData) {
  await requireAdmin(localeOf(form));
  const brandId = str(form, "brandId", 64);
  if (!UUID_RE.test(brandId)) return;
  await checkWallets(brandId);
  refresh();
}
