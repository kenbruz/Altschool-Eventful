const id = { name: "id", in: "path", required: true, schema: { type: "string" } };
const secured = [{ bearerAuth: [] }];

const body = (props: Record<string, unknown>, required: string[]) => ({
  required: true,
  content: { "application/json": { schema: { type: "object", required, properties: props } } },
});

const str = { type: "string" };
const int = { type: "integer" };

const ok = { "200": { description: "Success" } };
const created = { "201": { description: "Created" } };

export const openapi = {
  openapi: "3.0.3",
  info: {
    title: "Eventful API",
    version: "1.0.0",
    description:
      "Event ticketing API. Log in, copy the token, click Authorize and paste it. Prices are in kobo (500000 = N5,000). Payments use Paystack in test mode.",
  },
  servers: [{ url: "http://localhost:4000/api" }],
  components: {
    securitySchemes: { bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" } },
  },
  paths: {
    "/auth/register": {
      post: {
        tags: ["Auth"],
        summary: "Create an account (EVENTEE or CREATOR)",
        requestBody: body(
          { name: str, email: str, password: { type: "string", minLength: 8 }, role: { type: "string", enum: ["EVENTEE", "CREATOR"] } },
          ["name", "email", "password"]
        ),
        responses: { ...created, "409": { description: "Email already registered" } },
      },
    },
    "/auth/login": {
      post: {
        tags: ["Auth"],
        summary: "Log in and get a token",
        requestBody: body({ email: str, password: str }, ["email", "password"]),
        responses: { ...ok, "401": { description: "Invalid email or password" } },
      },
    },
    "/auth/me": {
      get: { tags: ["Auth"], summary: "Current user", security: secured, responses: { ...ok, "401": { description: "Not logged in" } } },
    },

    "/events": {
      get: {
        tags: ["Events"],
        summary: "List upcoming events (cached in Redis)",
        parameters: [
          { name: "search", in: "query", schema: str },
          { name: "category", in: "query", schema: str, description: "Category slug, e.g. concerts" },
          { name: "city", in: "query", schema: str },
          { name: "featured", in: "query", schema: { type: "boolean" } },
          { name: "sort", in: "query", schema: { type: "string", enum: ["popular"] } },
          { name: "page", in: "query", schema: int },
          { name: "limit", in: "query", schema: int },
        ],
        responses: ok,
      },
      post: {
        tags: ["Events"],
        summary: "Create an event (creator only)",
        security: secured,
        requestBody: body(
          {
            title: str, description: str, venue: str, city: str,
            startsAt: { type: "string", format: "date-time" },
            priceKobo: int, capacity: int, categoryId: int, imageUrl: str,
            reminderOffsetsMinutes: { type: "array", items: int, example: [10080, 1440, 60] },
          },
          ["title", "description", "venue", "city", "startsAt", "priceKobo", "capacity", "categoryId"]
        ),
        responses: { ...created, "403": { description: "Not a creator" } },
      },
    },
    "/events/categories": { get: { tags: ["Events"], summary: "List categories", responses: ok } },
    "/events/stats": { get: { tags: ["Events"], summary: "Homepage numbers", responses: ok } },
    "/events/mine": { get: { tags: ["Events"], summary: "My events (creator only)", security: secured, responses: ok } },
    "/events/{id}": {
      get: { tags: ["Events"], summary: "Event details with share link", parameters: [id], responses: { ...ok, "404": { description: "Not found" } } },
      patch: { tags: ["Events"], summary: "Edit my event", security: secured, parameters: [id], requestBody: body({ title: str, description: str, capacity: int, priceKobo: int }, []), responses: ok },
      delete: { tags: ["Events"], summary: "Delete an event with no tickets sold", security: secured, parameters: [id], responses: { "204": { description: "Deleted" } } },
    },
    "/events/{id}/cancel": {
      post: { tags: ["Events"], summary: "Cancel my event", security: secured, parameters: [id], responses: ok },
    },

    "/payments/initialize": {
      post: {
        tags: ["Payments"],
        summary: "Start a Paystack payment (reserves tickets)",
        security: secured,
        requestBody: body({ eventId: str, quantity: { type: "integer", minimum: 1, maximum: 10 } }, ["eventId"]),
        responses: { ...created, "409": { description: "Not enough tickets left" } },
      },
    },
    "/payments/verify/{reference}": {
      get: {
        tags: ["Payments"],
        summary: "Check a payment with Paystack and create tickets once",
        security: secured,
        parameters: [{ name: "reference", in: "path", required: true, schema: str }],
        responses: ok,
      },
    },
    "/payments/webhook": {
      post: {
        tags: ["Payments"],
        summary: "Paystack webhook (checks the x-paystack-signature header)",
        parameters: [{ name: "x-paystack-signature", in: "header", required: true, schema: str }],
        responses: { ...ok, "401": { description: "Bad signature" } },
      },
    },

    "/tickets/mine": { get: { tags: ["Tickets"], summary: "My tickets", security: secured, responses: ok } },
    "/tickets/{id}/qr": { get: { tags: ["Tickets"], summary: "QR code image (base64) for my ticket", security: secured, parameters: [id], responses: ok } },

    "/checkin/scan": {
      post: {
        tags: ["Check-in"],
        summary: "Scan a ticket code (creator only, works once per ticket)",
        security: secured,
        requestBody: body({ code: str, eventId: str }, ["code"]),
        responses: { ...ok, "404": { description: "Invalid ticket" }, "409": { description: "Already scanned" } },
      },
    },

    "/dashboard": { get: { tags: ["Dashboard"], summary: "My totals and per-event analytics (creator only)", security: secured, responses: ok } },
    "/dashboard/events/{id}/payments": { get: { tags: ["Dashboard"], summary: "Payments for one of my events", security: secured, parameters: [id], responses: ok } },

    "/reminders": {
      post: {
        tags: ["Reminders"],
        summary: "Add my own reminder for an event (minutes before it starts)",
        security: secured,
        requestBody: body({ eventId: str, offsetMinutes: { type: "integer", minimum: 5, example: 1440 } }, ["eventId", "offsetMinutes"]),
        responses: created,
      },
    },
  },
};
