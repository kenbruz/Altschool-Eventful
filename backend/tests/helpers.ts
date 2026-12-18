import request from "supertest";
import crypto from "crypto";
import { app } from "../src/app";
import { prisma } from "../src/config/prisma";
import { redis } from "../src/config/redis";

export { app, request, prisma };

let counter = 0;
export const uniq = () => Date.now() + "_" + ++counter;
export const auth = (token: string) => ({ Authorization: "Bearer " + token });

export async function makeUser(role: "CREATOR" | "EVENTEE" = "EVENTEE") {
  const email = "vitest_" + uniq() + "@example.com";
  const res = await request(app).post("/api/auth/register").send({ name: "Vitest User", email, password: "password123", role });
  if (res.status !== 201) throw new Error("makeUser failed: " + JSON.stringify(res.body));
  return { id: res.body.user.id as string, token: res.body.token as string, email };
}

export function eventBody(overrides: Record<string, unknown> = {}) {
  return {
    title: "Vitest Event " + uniq(),
    description: "An event created by the automated tests.",
    venue: "Test Hall",
    city: "Lagos",
    startsAt: new Date(Date.now() + 30 * 86400000).toISOString(),
    priceKobo: 500000,
    capacity: 10,
    categoryId: 1,
    ...overrides,
  };
}

export async function makeEvent(token: string, overrides: Record<string, unknown> = {}) {
  const res = await request(app).post("/api/events").set(auth(token)).send(eventBody(overrides));
  if (res.status !== 201) throw new Error("makeEvent failed: " + JSON.stringify(res.body));
  return res.body as { id: string; title: string };
}

export async function makePaidTicket(ownerId: string, eventId: string, status: "SUCCESS" | "PENDING" = "SUCCESS") {
  const payment = await prisma.payment.create({
    data: { reference: "vitest-" + uniq(), userId: ownerId, eventId, quantity: 1, amountKobo: 500000, status, paidAt: status === "SUCCESS" ? new Date() : null },
  });
  return prisma.ticket.create({
    data: { code: crypto.randomBytes(16).toString("hex"), paymentId: payment.id, eventId, ownerId },
  });
}

export async function cleanup() {
  const users = await prisma.user.findMany({ where: { email: { startsWith: "vitest_" } }, select: { id: true } });
  const userIds = users.map((u) => u.id);
  const events = await prisma.event.findMany({ where: { creatorId: { in: userIds } }, select: { id: true } });
  const eventIds = events.map((e) => e.id);
  await prisma.checkIn.deleteMany({ where: { OR: [{ scannedById: { in: userIds } }, { ticket: { eventId: { in: eventIds } } }, { ticket: { ownerId: { in: userIds } } }] } });
  await prisma.ticket.deleteMany({ where: { OR: [{ eventId: { in: eventIds } }, { ownerId: { in: userIds } }] } });
  await prisma.payment.deleteMany({ where: { OR: [{ eventId: { in: eventIds } }, { userId: { in: userIds } }] } });
  await prisma.notification.deleteMany({ where: { OR: [{ eventId: { in: eventIds } }, { userId: { in: userIds } }] } });
  await prisma.userReminder.deleteMany({ where: { OR: [{ eventId: { in: eventIds } }, { userId: { in: userIds } }] } });
  await prisma.event.deleteMany({ where: { id: { in: eventIds } } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  const keys = await redis.keys("events:*");
  if (keys.length) await redis.del(...keys);
}

export async function closeAll() {
  await redis.quit();
  await prisma.$disconnect();
}
