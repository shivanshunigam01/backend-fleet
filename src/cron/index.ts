import cron from "node-cron";
import { logger } from "../config/logger.js";

/**
 * Cron job registry — add schedules as modules need them
 * (document expiry, PM due, GPS offline, P&L recompute, etc.).
 */
export function registerCronJobs(): void {
  // Heartbeat / foundation sanity job (every hour)
  cron.schedule("0 * * * *", () => {
    logger.debug("Cron heartbeat OK");
  });

  logger.info("Cron jobs registered (foundation heartbeat only)");
}
