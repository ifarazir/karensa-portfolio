import "server-only";
import { AllowedType, ItemShareDuration, ItemState, createClient, type Client } from "@1password/sdk";

/**
 * 1Password items as project and brand resources. A service account
 * (OP_SERVICE_ACCOUNT_TOKEN) with read and share access to one vault lists
 * that vault's items and makes share links for them. The portal keeps only
 * item ids: a secret never reaches the database, the logs or the browser,
 * only a share link that 1Password opens for one email address.
 */

export function onePasswordConfigured() {
  return Boolean(process.env.OP_SERVICE_ACCOUNT_TOKEN);
}

/** The account doesn't allow share links for specific people, the only kind the portal makes. */
export class SharePolicyError extends Error {}

let clientPromise: Promise<Client> | null = null;
function client() {
  clientPromise ??= createClient({
    auth: process.env.OP_SERVICE_ACCOUNT_TOKEN ?? "",
    integrationName: "Karensa portal",
    integrationVersion: "1.0.0",
  }).catch((err) => {
    clientPromise = null;
    throw err;
  });
  return clientPromise;
}

/** OP_VAULT_ID, or the one vault the service account can see. */
async function vaultId() {
  if (process.env.OP_VAULT_ID) return process.env.OP_VAULT_ID;
  const vaults = await (await client()).vaults.list();
  if (vaults.length !== 1) throw new Error(`OP_VAULT_ID is needed: the service account sees ${vaults.length} vaults`);
  return vaults[0].id;
}

export type OnePasswordItem = { id: string; vaultId: string; title: string; category: string; host: string | null };

function hostOf(url: string | undefined) {
  if (!url) return null;
  try {
    return new URL(/^[a-z]+:\/\//i.test(url) ? url : `https://${url}`).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

/** The vault's active items, by title. Overviews only: no field values are read. */
export async function listOnePasswordItems(): Promise<OnePasswordItem[]> {
  const v = await vaultId();
  const items = await (await client()).items.list(v);
  return items
    .filter((i) => i.state === ItemState.Active)
    .map((i) => ({ id: i.id, vaultId: i.vaultId, title: i.title, category: i.category, host: hostOf(i.websites[0]?.url) }))
    .sort((a, b) => a.title.localeCompare(b.title));
}

export async function findOnePasswordItem(itemId: string) {
  return (await listOnePasswordItems()).find((i) => i.id === itemId) ?? null;
}

/**
 * A share link for one item that only `email` can open (1Password sends that
 * address a code). It lasts a day, or less when the account allows less.
 */
export async function shareOnePasswordItem(vault: string, itemId: string, email: string) {
  const c = await client();
  const policy = await c.items.shares.getAccountPolicy(vault, itemId);
  if (!policy.allowedTypes.includes(AllowedType.Authenticated)) throw new SharePolicyError("no authenticated shares");
  const recipients = await c.items.shares.validateRecipients(policy, [email]);
  if (recipients.length === 0) throw new SharePolicyError("recipient not allowed");
  // Always set and never longer than a day (an hour if that is the account's maximum).
  const expireAfter = policy.maxExpiry === ItemShareDuration.OneHour ? ItemShareDuration.OneHour : ItemShareDuration.OneDay;
  const item = await c.items.get(vault, itemId);
  return c.items.shares.create(item, policy, { recipients, expireAfter, oneTimeOnly: false });
}
