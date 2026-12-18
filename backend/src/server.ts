import { startReminders } from "./modules/reminders/reminders.service";
import { app } from "./app";
import { env } from "./config/env";
import { prisma } from "./config/prisma";
import { redis } from "./config/redis";
import { releaseStalePayments } from "./modules/payments/payments.service";

async function start() {
  await prisma.$connect();
  await redis.ping();
  app.listen(env.PORT, () => console.log(`API running on port ${env.PORT}`));
  startReminders();
  setInterval(() => releaseStalePayments().catch(console.error), 5 * 60_000);
}

start().catch((err) => {
  console.error("Failed to start:", err);
  process.exit(1);
});
