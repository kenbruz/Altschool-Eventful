import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { app, request, prisma, auth, makeUser, makeEvent, makePaidTicket, cleanup, closeAll } from "./helpers";

let creator: any, rival: any, buyer: any, event: any;
const scan = (token: string, code: string) => request(app).post("/api/checkin/scan").set(auth(token)).send({ code });

beforeAll(async () => {
  await cleanup();
  creator = await makeUser("CREATOR");
  rival = await makeUser("CREATOR");
  buyer = await makeUser("EVENTEE");
  event = await makeEvent(creator.token);
});
afterAll(async () => { await cleanup(); await closeAll(); });

describe("QR check-in", () => {
  it("accepts a valid ticket once, then blocks the second scan", async () => {
    const t = await makePaidTicket(buyer.id, event.id);
    const first = await scan(creator.token, t.code);
    expect(first.status).toBe(200);
    expect(first.body.valid).toBe(true);
    const second = await scan(creator.token, t.code);
    expect(second.status).toBe(409);
    expect(second.body.error).toContain("Already scanned");
    expect(await prisma.checkIn.count({ where: { ticketId: t.id } })).toBe(1);
  });

  it("lets only one of two simultaneous scans succeed", async () => {
    const t = await makePaidTicket(buyer.id, event.id);
    const results = await Promise.all([scan(creator.token, t.code), scan(creator.token, t.code)]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await prisma.checkIn.count({ where: { ticketId: t.id } })).toBe(1);
  });

  it("rejects an unknown code", async () => {
    expect((await scan(creator.token, "thisisnotarealticketcode")).status).toBe(404);
  });

  it("rejects a ticket whose payment is not confirmed", async () => {
    const t = await makePaidTicket(buyer.id, event.id, "PENDING");
    expect((await scan(creator.token, t.code)).status).toBe(402);
    expect(await prisma.checkIn.count({ where: { ticketId: t.id } })).toBe(0);
  });

  it("stops another creator scanning this event's tickets", async () => {
    const t = await makePaidTicket(buyer.id, event.id);
    expect((await scan(rival.token, t.code)).status).toBe(403);
  });

  it("stops an eventee scanning at all", async () => {
    const t = await makePaidTicket(buyer.id, event.id);
    expect((await scan(buyer.token, t.code)).status).toBe(403);
  });

  it("rejects tickets for a cancelled event", async () => {
    const ev = await makeEvent(creator.token);
    const t = await makePaidTicket(buyer.id, ev.id);
    await request(app).post("/api/events/" + ev.id + "/cancel").set(auth(creator.token));
    expect((await scan(creator.token, t.code)).status).toBe(409);
  });
});

describe("creator analytics", () => {
  it("counts tickets sold and tickets scanned separately", async () => {
    const ev = await makeEvent(creator.token);
    const a = await makePaidTicket(buyer.id, ev.id);
    await makePaidTicket(buyer.id, ev.id);
    await scan(creator.token, a.code);
    const res = await request(app).get("/api/dashboard").set(auth(creator.token));
    expect(res.status).toBe(200);
    const row = res.body.events.find((e: any) => e.id === ev.id);
    expect(row.sold).toBe(2);
    expect(row.scanned).toBe(1);
    expect(row.attendees).toBe(1);
    expect(row.revenueKobo).toBe(1000000);
  });

  it("keeps analytics and payments private to the owner", async () => {
    const url = "/api/dashboard/events/" + event.id + "/payments";
    const own = await request(app).get(url).set(auth(creator.token));
    expect(own.status).toBe(200);
    expect(Array.isArray(own.body)).toBe(true);
    expect((await request(app).get(url).set(auth(rival.token))).status).toBe(404);
    expect((await request(app).get("/api/dashboard").set(auth(buyer.token))).status).toBe(403);
    const rivalView = await request(app).get("/api/dashboard").set(auth(rival.token));
    expect(rivalView.body.events.map((e: any) => e.id)).not.toContain(event.id);
  });
});
