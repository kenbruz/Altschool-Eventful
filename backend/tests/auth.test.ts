import { describe, it, expect, beforeAll, afterAll } from "vitest";
import jwt from "jsonwebtoken";
import { app, request, prisma, auth, makeUser, cleanup, closeAll, uniq } from "./helpers";

const email = "vitest_" + uniq() + "@example.com";
let token = "";

beforeAll(cleanup);
afterAll(async () => { await cleanup(); await closeAll(); });

describe("registration", () => {
  it("creates an account and never returns the password hash", async () => {
    const res = await request(app).post("/api/auth/register").send({ name: "Test Person", email, password: "password123" });
    expect(res.status).toBe(201);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.role).toBe("EVENTEE");
    expect(res.body.user).not.toHaveProperty("passwordHash");
    token = res.body.token;
  });

  it("stores a bcrypt hash, not the real password", async () => {
    const user = await prisma.user.findUnique({ where: { email } });
    expect(user!.passwordHash).not.toBe("password123");
    expect(user!.passwordHash.startsWith("$2")).toBe(true);
  });

  it("rejects a duplicate email", async () => {
    const res = await request(app).post("/api/auth/register").send({ name: "Test Person", email, password: "password123" });
    expect(res.status).toBe(409);
  });

  it("rejects a short password and a bad email", async () => {
    const short = await request(app).post("/api/auth/register").send({ name: "Test Person", email: "vitest_" + uniq() + "@example.com", password: "123" });
    expect(short.status).toBe(400);
    const bad = await request(app).post("/api/auth/register").send({ name: "Test Person", email: "not-an-email", password: "password123" });
    expect(bad.status).toBe(400);
  });
});

describe("login", () => {
  it("logs in with the right password", async () => {
    const res = await request(app).post("/api/auth/login").send({ email, password: "password123" });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeTruthy();
  });

  it("gives the same error for a wrong password and an unknown email", async () => {
    const wrong = await request(app).post("/api/auth/login").send({ email, password: "wrongpassword" });
    const unknown = await request(app).post("/api/auth/login").send({ email: "vitest_nobody_" + uniq() + "@example.com", password: "password123" });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body.error).toBe(unknown.body.error);
  });
});

describe("protected routes and roles", () => {
  it("blocks /me without a token", async () => {
    expect((await request(app).get("/api/auth/me")).status).toBe(401);
  });

  it("allows /me with a valid token", async () => {
    const res = await request(app).get("/api/auth/me").set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(email);
  });

  it("rejects a token signed with the wrong secret (forged creator)", async () => {
    const forged = jwt.sign({ id: "someone", role: "CREATOR" }, "wrong-secret");
    expect((await request(app).get("/api/events/mine").set(auth(forged))).status).toBe(401);
  });

  it("stops an eventee using a creator route", async () => {
    const buyer = await makeUser("EVENTEE");
    expect((await request(app).get("/api/events/mine").set(auth(buyer.token))).status).toBe(403);
  });
});
