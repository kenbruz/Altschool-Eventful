import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from "vitest";
import crypto from "crypto";
import { app, request, prisma, auth, makeUser, makeEvent, makePaidTicket, cleanup, closeAll, uniq } from "./helpers";
import { env } from "../src/config/env";

let creator: any, buyer: any, other: any, event: any;

beforeAll(async () => {
  await cleanup();
  creator = await makeUser("CREATOR");
  buyer = await makeUser("EVENTEE");
  other = await makeUser("EVENTEE");
  event = await makeEvent(creator.token, { capacity: 10 });
});
afterEach(() => { vi.unstubAllGlobals(); });
afterAll(async () => { await cleanup(); await closeAll(); });

const paystackSays = (data: any) =>
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ status: true, data }) })));

const pending = (userId: string, quantity = 2, eventId = event.id) =>
  prisma.payment.create({ data: { reference: "vitest-" + uniq(), userId, eventId, quantity, amountKobo: 500000 * quantity } });

const verify = (token: string, reference: string) => request(app).get("/api/payments/verify/" + reference).set(auth(token));
const ticketCount = (paymentId: string) => prisma.ticket.count({ where: { paymentId } });

describe("starting a payment", () => {
  it("needs a login and a valid quantity", async () => {
    expect((await request(app).post("/api/payments/initialize").send({ eventId: event.id, quantity: 1 })).status).toBe(401);
    const bad = await request(app).post("/api/payments/initialize").set(auth(buyer.token)).send({ eventId: event.id, quantity: 0 });
    expect(bad.status).toBe(400);
  });

  it("refuses to oversell the last tickets", async () => {
    const small = await makeEvent(creator.token, { capacity: 1 });
    const res = await request(app).post("/api/payments/initialize").set(auth(buyer.token)).send({ eventId: small.id, quantity: 2 });
    expect(res.status).toBe(409);
    expect((await prisma.event.findUnique({ where: { id: small.id } }))!.ticketsSold).toBe(0);
  });
});

describe("verifying a payment", () => {
  it("does not let someone else check a payment", async () => {
    const p = await pending(buyer.id);
    expect((await verify(other.token, p.reference)).status).toBe(404);
  });

  it("creates the tickets once, even if verified twice", async () => {
    const p = await pending(buyer.id, 2);
    paystackSays({ status: "success", amount: 1000000, currency: "NGN" });
    const first = await verify(buyer.token, p.reference);
    const second = await verify(buyer.token, p.reference);
    expect(first.body.status).toBe("SUCCESS");
    expect(second.body.status).toBe("SUCCESS");
    expect(await ticketCount(p.id)).toBe(2);
  });

  it("rejects a payment where the amount does not match", async () => {
    const p = await pending(buyer.id, 1);
    paystackSays({ status: "success", amount: 100, currency: "NGN" });
    expect((await verify(buyer.token, p.reference)).status).toBe(400);
    expect(await ticketCount(p.id)).toBe(0);
    expect((await prisma.payment.findUnique({ where: { id: p.id } }))!.status).toBe("PENDING");
  });

  it("frees the reserved tickets when Paystack says the payment failed", async () => {
    const ev = await makeEvent(creator.token, { capacity: 10 });
    await prisma.event.update({ where: { id: ev.id }, data: { ticketsSold: 2 } });
    const p = await pending(buyer.id, 2, ev.id);
    paystackSays({ status: "failed", amount: 1000000, currency: "NGN" });
    await verify(buyer.token, p.reference);
    expect((await prisma.payment.findUnique({ where: { id: p.id } }))!.status).toBe("FAILED");
    expect((await prisma.event.findUnique({ where: { id: ev.id } }))!.ticketsSold).toBe(0);
  });
});

describe("Paystack webhook", () => {
  const body = (reference: string) => JSON.stringify({ event: "charge.success", data: { reference } });
  const sign = (raw: string) => crypto.createHmac("sha512", env.PAYSTACK_SECRET_KEY).update(raw).digest("hex");
  const send = (raw: string, signature: string) =>
    request(app).post("/api/payments/webhook").set("Content-Type", "application/json").set("x-paystack-signature", signature).send(raw);

  it("rejects a request with a bad signature", async () => {
    const p = await pending(buyer.id);
    expect((await send(body(p.reference), "not-a-real-signature")).status).toBe(401);
    expect(await ticketCount(p.id)).toBe(0);
  });

  it("accepts a signed request and never makes duplicate tickets when repeated", async () => {
    const p = await pending(buyer.id, 3);
    paystackSays({ status: "success", amount: 1500000, currency: "NGN" });
    const raw = body(p.reference);
    expect((await send(raw, sign(raw))).status).toBe(200);
    expect((await send(raw, sign(raw))).status).toBe(200);
    expect((await send(raw, sign(raw))).status).toBe(200);
    expect(await ticketCount(p.id)).toBe(3);
  });
});

describe("tickets and QR codes", () => {
  it("gives the owner a QR image and hides it from everyone else", async () => {
    const ticket = await makePaidTicket(buyer.id, event.id);
    const url = "/api/tickets/" + ticket.id + "/qr";
    const mine = await request(app).get(url).set(auth(buyer.token));
    expect(mine.status).toBe(200);
    expect(mine.body.qr.startsWith("data:image/png")).toBe(true);
    expect((await request(app).get(url).set(auth(other.token))).status).toBe(404);
  });

  it("lists only the caller's own tickets", async () => {
    const ticket = await makePaidTicket(buyer.id, event.id);
    const mine = await request(app).get("/api/tickets/mine").set(auth(buyer.token));
    expect(mine.body.map((t: any) => t.id)).toContain(ticket.id);
    const theirs = await request(app).get("/api/tickets/mine").set(auth(other.token));
    expect(theirs.body.map((t: any) => t.id)).not.toContain(ticket.id);
  });
});
