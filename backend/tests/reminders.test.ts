import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { app, request, prisma, auth, makeUser, makeEvent, cleanup, closeAll } from "./helpers";

let creator: any, buyer: any, event: any;

beforeAll(async () => {
  await cleanup();
  creator = await makeUser("CREATOR");
  buyer = await makeUser("EVENTEE");
  event = await makeEvent(creator.token);
});
afterAll(async () => { await cleanup(); await closeAll(); });

describe("eventee reminders", () => {
  it("needs a login", async () => {
    expect((await request(app).post("/api/reminders").send({ eventId: event.id, offsetMinutes: 60 })).status).toBe(401);
  });

  it("saves a reminder, and a repeat does not create a second row", async () => {
    const body = { eventId: event.id, offsetMinutes: 1440 };
    expect((await request(app).post("/api/reminders").set(auth(buyer.token)).send(body)).status).toBe(201);
    expect((await request(app).post("/api/reminders").set(auth(buyer.token)).send(body)).status).toBe(201);
    expect(await prisma.userReminder.count({ where: { userId: buyer.id, eventId: event.id, offsetMinutes: 1440 } })).toBe(1);
  });

  it("accepts any flexible time but rejects nonsense", async () => {
    const ok = await request(app).post("/api/reminders").set(auth(buyer.token)).send({ eventId: event.id, offsetMinutes: 45 });
    expect(ok.status).toBe(201);
    const bad = await request(app).post("/api/reminders").set(auth(buyer.token)).send({ eventId: event.id, offsetMinutes: 1 });
    expect(bad.status).toBe(400);
  });
});
