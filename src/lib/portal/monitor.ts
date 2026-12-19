import "server-only";
import { and, eq, inArray, isNull, lt, lte, notInArray, or, sql } from "drizzle-orm";
import { db, schema } from "./db";
import type { BrandWallet } from "./db/schema";
import { daysUntil } from "./format";
import { notifyLowBalance, notifyServiceExpiry } from "./notify";
import { decryptSecret } from "./secrets";
import { effectiveMin, estimateBalance } from "./wallet-runway";
import { readWallet, WALLET_INFO, WalletReadError, type WalletReading } from "./wallets";

/**
 * The daily look at brands' services and wallets (started from
 * instrumentation.ts, and by the "check now" buttons): reminders for services
 * about to expire, and a warning for each wallet below its minimum.
 */

/** Days before expiry when admins are reminded; 0 is the day itself. */
export const REMIND_DAYS = [30, 7, 1, 0] as const;
/** A wallet that stays low is warned about again after this long. */
const REALERT_MS = 3 * 24 * 60 * 60 * 1000;

/** The reminder a service is due, as days before expiry (-1: already expired), or null. */
export function reminderStage(daysLeft: number) {
  if (daysLeft < 0) return -1;
  const due = REMIND_DAYS.filter((d) => daysLeft <= d);
  return due.length ? Math.min(...due) : null;
}

export async function checkServices() {
  const horizon = new Date(Date.now() + (REMIND_DAYS[0] + 1) * 86_400_000);
  const rows = await db
    .select({ s: schema.brandService, brand: { id: schema.brand.id, name: schema.brand.name } })
    .from(schema.brandService)
    .innerJoin(schema.brand, eq(schema.brand.id, schema.brandService.brandId))
    .where(lte(schema.brandService.expiresAt, horizon));
  for (const { s, brand } of rows) {
    const left = daysUntil(s.expiresAt);
    const stage = reminderStage(left);
    if (stage === null || (s.remindedAt !== null && stage >= s.remindedAt)) continue;
    // Mark first: a failed send shouldn't make every later check send it again.
    await db.update(schema.brandService).set({ remindedAt: stage }).where(eq(schema.brandService.id, s.id));
    await notifyServiceExpiry(brand, s, left).catch((err) => console.error("[portal] service reminder:", err));
  }
}

/**
 * Keeps the brand's services in step with what the account lists (ParsPack's
 * domains and hosts): adds new ones, follows renewals (a new expiry date starts
 * the reminders over), and removes those it no longer lists, for each kind it read.
 */
async function syncServices(w: BrandWallet, reading: WalletReading) {
  if (!reading.services || !reading.syncedKinds?.length) return;
  const info = WALLET_INFO[w.provider];
  const now = new Date();
  for (const s of reading.services) {
    const expiresAt = new Date(`${s.expiresAt}T00:00:00Z`);
    await db
      .insert(schema.brandService)
      .values({
        brandId: w.brandId,
        walletId: w.id,
        sourceId: s.sourceId,
        kind: s.kind,
        title: s.title,
        provider: info.name,
        url: info.site,
        startsAt: s.startsAt ? new Date(`${s.startsAt}T00:00:00Z`) : null,
        expiresAt,
        unpaid: s.unpaid,
      })
      .onConflictDoUpdate({
        target: [schema.brandService.walletId, schema.brandService.sourceId],
        set: {
          title: s.title,
          startsAt: s.startsAt ? new Date(`${s.startsAt}T00:00:00Z`) : null,
          expiresAt,
          unpaid: s.unpaid,
          // A new expiry date is a renewal: reminders start over.
          remindedAt: sql`case when ${schema.brandService.expiresAt} = excluded.expires_at then ${schema.brandService.remindedAt} else null end`,
          updatedAt: now,
        },
      });
  }
  const kept = reading.services.map((s) => s.sourceId);
  await db
    .delete(schema.brandService)
    .where(
      and(
        eq(schema.brandService.walletId, w.id),
        inArray(schema.brandService.kind, reading.syncedKinds),
        kept.length ? notInArray(schema.brandService.sourceId, kept) : undefined,
      ),
    );
}

/** Reads one wallet's balance, saves it, and warns admins if it is low. Returns the updated row. */
export async function checkWallet(w: BrandWallet): Promise<BrandWallet> {
  let balance: number | null = w.balance;
  let estimated = w.balanceEstimated;
  let error: string | null = null;
  try {
    const reading = await readWallet(w.provider, decryptSecret(w.secret), w.accountId);
    // A service that gives no balance (ParsPack) is counted down from the one the admin entered.
    estimated = reading.balance === null && w.manualBalance !== null;
    balance = reading.balance ?? estimateBalance(w);
    await syncServices(w, reading);
    error = reading.warning ?? null;
  } catch (err) {
    error = err instanceof WalletReadError ? err.code : "format";
    if (!(err instanceof WalletReadError)) console.error("[portal] wallet read:", err);
    // An estimate doesn't need the service: keep counting it down while the read fails.
    if (w.manualBalance !== null && (w.balanceEstimated || w.balance === null)) {
      balance = estimateBalance(w);
      estimated = true;
    }
  }
  const min = effectiveMin(w);
  const trusted = estimated || error === null || error === "services";
  const low = trusted && balance !== null && min !== null && balance < min;
  let [row] = await db
    .update(schema.brandWallet)
    .set({
      balance,
      balanceEstimated: estimated,
      error,
      checkedAt: new Date(),
      // Topped up: the next drop warns at once. Low or a failed read: left as it is.
      ...(low || error ? {} : { alertedAt: null }),
    })
    .where(eq(schema.brandWallet.id, w.id))
    .returning();
  if (low && row) {
    // Claimed in one statement, so checks running at once (the schedule, "check now",
    // saving the form) send one warning between them.
    const [claimed] = await db
      .update(schema.brandWallet)
      .set({ alertedAt: new Date() })
      .where(
        and(
          eq(schema.brandWallet.id, w.id),
          or(isNull(schema.brandWallet.alertedAt), lt(schema.brandWallet.alertedAt, new Date(Date.now() - REALERT_MS))),
        ),
      )
      .returning();
    if (claimed) {
      row = claimed;
      const [brand] = await db
        .select({ id: schema.brand.id, name: schema.brand.name })
        .from(schema.brand)
        .where(eq(schema.brand.id, w.brandId));
      const info = WALLET_INFO[w.provider];
      if (brand) await notifyLowBalance(brand, row, info.name, info.site).catch((err) => console.error("[portal] low balance:", err));
    }
  }
  return row ?? w;
}

export async function checkWallets(brandId?: string) {
  const wallets = await db
    .select()
    .from(schema.brandWallet)
    .where(brandId ? eq(schema.brandWallet.brandId, brandId) : undefined);
  for (const w of wallets) await checkWallet(w);
}

const state = globalThis as unknown as { portalMonitorRunning?: boolean };

export async function runChecks() {
  if (state.portalMonitorRunning) return;
  state.portalMonitorRunning = true;
  try {
    // Wallets first: reading an account can renew or add the services checked next.
    await checkWallets();
    await checkServices();
  } catch (err) {
    console.error("[portal] monitor:", err);
  } finally {
    state.portalMonitorRunning = false;
  }
}
