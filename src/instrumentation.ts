/**
 * Runs once when the server starts. In the Node runtime it starts the portal
 * monitor: brands' service reminders and wallet balances, a minute after
 * start and then every six hours. Each reminder and warning is recorded in
 * the database, so restarts and repeated runs don't send it twice.
 * Every minute it also checks that MagnetFood's server still reports in.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || !process.env.DATABASE_URL) return;
  if (process.env.PORTAL_MONITOR === "off") return;
  const g = globalThis as unknown as { portalMonitorTimer?: NodeJS.Timeout };
  if (g.portalMonitorTimer) return;
  const { runChecks } = await import("./lib/portal/monitor");
  setTimeout(runChecks, 60_000).unref();
  g.portalMonitorTimer = setInterval(runChecks, 6 * 60 * 60 * 1000);
  g.portalMonitorTimer.unref();
  const { checkSilence } = await import("./lib/portal/integrations/magnet-alerts");
  setInterval(checkSilence, 60_000).unref();
}
