import crypto from "crypto";
import { prisma } from "../../config/prisma";
import { redis } from "../../config/redis";
import { env } from "../../config/env";
import { AppError } from "../../utils/errors";

const PAYSTACK = "https://api.paystack.co";
const headers = {
  Authorization: `Bearer ${env.PAYSTACK_SECRET_KEY}`,
  "Content-Type": "application/json",
};

// Cached event data shows ticket counts, so clear it when they change.
async function clearEventCache(eventId: string) {
  const keys = await redis.keys("events:list:*");
  keys.push(`events:detail:${eventId}`, "events:stats");
  await redis.del(...keys);
}

// Give the reserved tickets back. Safe to call twice: only a PENDING payment is released.
async function releasePayment(paymentId: string) {
  const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!payment) return;
  await prisma.$transaction(async (tx) => {
    const done = await tx.payment.updateMany({
      where: { id: paymentId, status: "PENDING" },
      data: { status: "FAILED" },
    });
    if (done.count === 1) {
      await tx.event.update({
        where: { id: payment.eventId },
        data: { ticketsSold: { decrement: payment.quantity } },
      });
    }
  });
  await clearEventCache(payment.eventId);
}

export async function initializePayment(userId: string, eventId: string, quantity: number) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new AppError(401, "Please log in");

  const event = await prisma.event.findUnique({ where: { id: eventId } });
  if (!event || event.status !== "PUBLISHED") throw new AppError(404, "Event not available");
  if (event.startsAt <= new Date()) throw new AppError(400, "This event has already started");
  if (event.priceKobo === 0) throw new AppError(400, "Free events are not supported yet");

  const reference = `EVT-${Date.now()}-${crypto.randomBytes(4).toString("hex")}`;
  const amountKobo = event.priceKobo * quantity;

  // Reserve tickets and create the payment together, or neither.
  // The updateMany only succeeds while enough tickets remain (this stops overselling).
  const payment = await prisma.$transaction(async (tx) => {
    const reserved = await tx.event.updateMany({
      where: { id: eventId, status: "PUBLISHED", ticketsSold: { lte: event.capacity - quantity } },
      data: { ticketsSold: { increment: quantity } },
    });
    if (reserved.count === 0) throw new AppError(409, "Not enough tickets left");
    return tx.payment.create({ data: { reference, userId, eventId, quantity, amountKobo } });
  });
  await clearEventCache(eventId);

  try {
    const res = await fetch(`${PAYSTACK}/transaction/initialize`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        email: user.email,
        amount: amountKobo, // Paystack uses kobo
        currency: "NGN",
        reference,
        callback_url: `${env.CLIENT_URL}/payment/callback`,
      }),
    });
    const json: any = await res.json();
    if (!res.ok || !json.status) throw new Error(json.message || "Paystack error");
    return { reference, authorizationUrl: json.data.authorization_url as string, amountKobo };
  } catch (err) {
    console.error("Paystack initialize failed:", err);
    await releasePayment(payment.id); // don't keep tickets reserved for nothing
    throw new AppError(502, "Could not start the payment. Please try again");
  }
}

// Asks Paystack's server what really happened. Used by the verify route AND the webhook.
export async function confirmPayment(reference: string) {
  const payment = await prisma.payment.findUnique({ where: { reference } });
  if (!payment) throw new AppError(404, "Payment not found");
  if (payment.status === "SUCCESS") return payment; // already done: nothing to repeat

  const res = await fetch(`${PAYSTACK}/transaction/verify/${encodeURIComponent(reference)}`, { headers });
  const json: any = await res.json();
  if (!res.ok || !json.status) throw new AppError(502, "Could not verify the payment");
  const d = json.data;

  if (d.status === "failed") {
    await releasePayment(payment.id);
    return prisma.payment.findUniqueOrThrow({ where: { reference } });
  }
  if (d.status !== "success") return payment; // still pending / abandoned

  // The amount must match what we expected, so nobody can pay less.
  if (d.amount !== payment.amountKobo || d.currency !== "NGN") {
    console.error("Amount mismatch for", reference, d.amount, payment.amountKobo);
    throw new AppError(400, "Payment amount does not match");
  }

  await prisma.$transaction(async (tx) => {
    // Only ONE caller can move PENDING -> SUCCESS. A repeated webhook gets count 0 and stops.
    const claimed = await tx.payment.updateMany({
      where: { id: payment.id, status: "PENDING" },
      data: { status: "SUCCESS", paidAt: new Date() },
    });
    if (claimed.count === 0) return;
    await tx.ticket.createMany({
      data: Array.from({ length: payment.quantity }, () => ({
        code: crypto.randomBytes(16).toString("hex"), // random, unguessable: this is the QR content
        paymentId: payment.id,
        eventId: payment.eventId,
        ownerId: payment.userId,
      })),
    });
  });

  const latest = await prisma.payment.findUniqueOrThrow({ where: { reference } });
  if (latest.status === "FAILED") {
    // Paid after we released the tickets (rare). Needs a manual refund or fix.
    console.warn("PAID AFTER RELEASE, handle manually:", reference);
  }
  await clearEventCache(payment.eventId);
  return latest;
}

// Used by the frontend callback page. The buyer can only check their own payment.
export async function verifyForUser(reference: string, userId: string) {
  const payment = await prisma.payment.findUnique({ where: { reference } });
  if (!payment || payment.userId !== userId) throw new AppError(404, "Payment not found");
  await confirmPayment(reference);
  return prisma.payment.findUnique({
    where: { reference },
    include: {
      tickets: { select: { id: true, code: true } },
      event: { select: { id: true, title: true, startsAt: true } },
    },
  });
}

// Run every few minutes: free tickets from payments that were never completed.
export async function releaseStalePayments() {
  const stale = await prisma.payment.findMany({
    where: { status: "PENDING", createdAt: { lt: new Date(Date.now() - 30 * 60_000) } },
  });
  for (const p of stale) {
    try {
      await confirmPayment(p.reference); // maybe it was paid and we missed the webhook
      const fresh = await prisma.payment.findUnique({ where: { id: p.id } });
      if (fresh?.status === "PENDING") await releasePayment(p.id);
    } catch (err) {
      console.error("Stale check failed for", p.reference); // try again next round
    }
  }
}
