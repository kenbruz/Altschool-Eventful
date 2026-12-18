import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { app, request, prisma, auth, makeUser, makeEvent, makePaidTicket, eventBody, uniq, cleanup, closeAll } from "./helpers";

let creator: any, rival: any, buyer: any;

beforeAll(async () => {
  await cleanup();
  creator = await makeUser("CREATOR");
  rival = await makeUser("CREATOR");
  buyer = await makeUser("EVENTEE");
});
afterAll(async () => { await cleanup(); await closeAll(); });

describe("creating events", () => {
  it("lets a creator create an event", async () => {
    const res = await request(app).post("/api/events").set(auth(creator.token)).send(eventBody());
    expect(res.status).toBe(201);
    expect(res.body.status).toBe("PUBLISHED");
    expect(res.body.creatorId).toBe(creator.id);
  });

  it("blocks an eventee and a logged-out visitor", async () => {
    expect((await request(app).post("/api/events").set(auth(buyer.token)).send(eventBody())).status).toBe(403);
    expect((await request(app).post("/api/events").send(eventBody())).status).toBe(401);
  });

  it("rejects an event in the past and an unknown category", async () => {
    const past = await request(app).post("/api/events").set(auth(creator.token)).send(eventBody({ startsAt: "2020-01-01T10:00:00Z" }));
    expect(past.status).toBe(400);
    const cat = await request(app).post("/api/events").set(auth(creator.token)).send(eventBody({ categoryId: 9999 }));
    expect(cat.status).toBe(400);
  });

  it("saves default reminders without duplicates", async () => {
    const ev = await makeEvent(creator.token, { reminderOffsetsMinutes: [1440, 60, 1440] });
    expect(await prisma.eventReminderDefault.count({ where: { eventId: ev.id } })).toBe(2);
  });
});

describe("ownership", () => {
  it("stops another creator editing, cancelling or deleting", async () => {
    const ev = await makeEvent(creator.token);
    const url = "/api/events/" + ev.id;
    expect((await request(app).patch(url).set(auth(rival.token)).send({ title: "Hacked title" })).status).toBe(403);
    expect((await request(app).post(url + "/cancel").set(auth(rival.token))).status).toBe(403);
    expect((await request(app).delete(url).set(auth(rival.token))).status).toBe(403);
  });

  it("shows a creator only their own events", async () => {
    const mine = await makeEvent(creator.token);
    const theirs = await makeEvent(rival.token);
    const res = await request(app).get("/api/events/mine").set(auth(creator.token));
    const ids = res.body.map((e: any) => e.id);
    expect(ids).toContain(mine.id);
    expect(ids).not.toContain(theirs.id);
  });
});

describe("public browsing and cache", () => {
  it("finds an event by search and returns a share link", async () => {
    const ev = await makeEvent(creator.token);
    const list = await request(app).get("/api/events").query({ search: ev.title });
    expect(list.body.items.map((e: any) => e.id)).toContain(ev.id);
    const detail = await request(app).get("/api/events/" + ev.id);
    expect(detail.status).toBe(200);
    expect(detail.body.shareUrl).toContain(ev.id);
  });

  it("returns 404 for an unknown event", async () => {
    expect((await request(app).get("/api/events/00000000-0000-4000-8000-000000000000")).status).toBe(404);
  });

  it("clears the cache when an event is edited (no stale data)", async () => {
    const ev = await makeEvent(creator.token);
    const url = "/api/events/" + ev.id;
    await request(app).get(url);
    await request(app).get("/api/events").query({ search: ev.title });
    const newTitle = "Renamed " + uniq();
    const edit = await request(app).patch(url).set(auth(creator.token)).send({ title: newTitle });
    expect(edit.status).toBe(200);
    expect((await request(app).get(url)).body.title).toBe(newTitle);
    expect((await request(app).get("/api/events").query({ search: ev.title })).body.total).toBe(0);
  });

  it("will not lower capacity below the tickets already sold", async () => {
    const ev = await makeEvent(creator.token, { capacity: 10 });
    await prisma.event.update({ where: { id: ev.id }, data: { ticketsSold: 5 } });
    const res = await request(app).patch("/api/events/" + ev.id).set(auth(creator.token)).send({ capacity: 3 });
    expect(res.status).toBe(400);
  });
});

describe("cancel and delete", () => {
  it("hides a cancelled event from the public list and blocks edits", async () => {
    const ev = await makeEvent(creator.token);
    const url = "/api/events/" + ev.id;
    expect((await request(app).post(url + "/cancel").set(auth(creator.token))).status).toBe(200);
    expect((await request(app).get(url)).body.status).toBe("CANCELLED");
    expect((await request(app).get("/api/events").query({ search: ev.title })).body.total).toBe(0);
    expect((await request(app).patch(url).set(auth(creator.token)).send({ title: "New title" })).status).toBe(400);
  });

  it("refuses to delete an event that has sold tickets, but deletes an empty one", async () => {
    const sold = await makeEvent(creator.token);
    await makePaidTicket(buyer.id, sold.id);
    expect((await request(app).delete("/api/events/" + sold.id).set(auth(creator.token))).status).toBe(400);
    const empty = await makeEvent(creator.token);
    expect((await request(app).delete("/api/events/" + empty.id).set(auth(creator.token))).status).toBe(204);
  });
});
