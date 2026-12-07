// Checks the portal's 1Password connection without printing any secret.
//   node scripts/check-1password.mjs            service account from OP_SERVICE_ACCOUNT_TOKEN
//   node scripts/check-1password.mjs --desktop "<account name>"   the 1Password app instead
// Lists the vaults it can see, the items in OP_VAULT_ID (titles only) and
// the account's item-sharing policy for the first item.
import { DesktopAuth, createClient } from "@1password/sdk";

try {
  process.loadEnvFile(".env.local");
} catch {}

const desktop = process.argv.indexOf("--desktop");
const auth = desktop > -1 ? new DesktopAuth(process.argv[desktop + 1] ?? "") : process.env.OP_SERVICE_ACCOUNT_TOKEN;
if (!auth) {
  console.error("No OP_SERVICE_ACCOUNT_TOKEN in the environment or .env.local (or pass --desktop).");
  process.exit(1);
}

const client = await createClient({ auth, integrationName: "Karensa portal check", integrationVersion: "1.0.0" });
const vaults = await client.vaults.list();
console.log(`Vaults visible (${vaults.length}):`);
for (const v of vaults) console.log(`  ${v.id}  ${v.title}  (${v.activeItemCount} items)`);

const vaultId = process.env.OP_VAULT_ID || (vaults.length === 1 ? vaults[0].id : "");
if (!vaultId) {
  console.log("\nSet OP_VAULT_ID to the vault the portal should use.");
  process.exit(0);
}
const items = await client.items.list(vaultId);
console.log(`\nItems in ${vaultId} (${items.length}):`);
for (const i of items.slice(0, 20)) console.log(`  ${i.id}  ${i.category.padEnd(12)}  ${i.title}`);

if (items[0]) {
  try {
    const p = await client.items.shares.getAccountPolicy(vaultId, items[0].id);
    console.log("\nSharing policy:", JSON.stringify({ max: p.maxExpiry, default: p.defaultExpiry, maxViews: p.maxViews ?? null, types: p.allowedTypes, recipients: p.allowedRecipientTypes }));
  } catch (err) {
    console.log("\nSharing policy not readable (does the service account have the share permission?):", err.message ?? err);
  }
}
