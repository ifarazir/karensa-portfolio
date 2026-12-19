import type { BrandWallet } from "./db/schema";

/**
 * A wallet's runway: how its balance is counted down when the service gives
 * none, and the floor it is kept above. Amounts in Toman. No server imports,
 * so the panel and the monitor work it out the same way.
 */

/** A wallet with a daily cost is kept above this many days of it. */
export const MIN_DAYS = 3;

const DAY_MS = 86_400_000;

type Runway = Pick<BrandWallet, "minBalance" | "dailyCost" | "manualBalance" | "manualAt">;

/** The entered balance less a day's cost for each whole day since it was entered; null without one. */
export function estimateBalance(w: Runway, now = new Date()): number | null {
  if (w.manualBalance === null || w.manualAt === null) return null;
  const days = Math.max(0, Math.floor((now.getTime() - w.manualAt.getTime()) / DAY_MS));
  return w.manualBalance - days * (w.dailyCost ?? 0);
}

/** The floor that counts: the set minimum or MIN_DAYS of the daily cost, whichever is higher; null with neither. */
export function effectiveMin(w: Pick<Runway, "minBalance" | "dailyCost">): number | null {
  const byDays = w.dailyCost ? w.dailyCost * MIN_DAYS : null;
  if (w.minBalance === null) return byDays;
  return byDays === null ? w.minBalance : Math.max(w.minBalance, byDays);
}

/** Whole days the balance lasts at the daily cost (0 when it is gone); null without both. */
export function daysLeft(balance: number | null, dailyCost: number | null): number | null {
  if (balance === null || !dailyCost) return null;
  return Math.max(0, Math.floor(balance / dailyCost));
}
