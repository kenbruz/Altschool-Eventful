import { Prisma } from "@prisma/client";
import { prisma } from "../../config/prisma";
import { redis } from "../../config/redis";
import { AppError } from "../../utils/errors";

const LIST_TTL = 60;    // seconds
const DETAIL_TTL = 120;

// Remove cached public data. Called after any create/edit/cancel.
async function invalidate(eventId?: string) {
  const keys = await redis.keys("events:list:*");
  if (eventId) keys.push(`events:detail:${eventId}`);
  keys.push("events:stats");
  if (keys.length) await redis.del(...keys);
}

// Only the owner may touch an event. Always checked in the database.
async function getOwnedEvent(eventId: string, userId: string) {
  const event = await prisma.event.findUnique({ where: { id: eventId } });
  if (!event) throw new AppError(404, "Event not found");
  if (event.creatorId !== userId) throw new AppError(403, "This is not your event");
  return event;
}

export async function createEvent(userId: string, data: any) {
  const { reminderOffsetsMinutes, ...fields } = data;
  const category = await prisma.category.findUnique({ where: { id: fields.categoryId } });
  if (!category) throw new AppError(400, "Invalid category");

  const event = await prisma.event.create({
    data: {
      ...fields,
      creatorId: userId,
      reminderDefaults: reminderOffsetsMinutes
        ? { create: [...new Set<number>(reminderOffsetsMinutes)].map((m) => ({ offsetMinutes: m })) }
        : undefined,
    },
  });
  await invalidate();
  return event;
}

export async function updateEvent(eventId: string, userId: string, data: any) {
  const existing = await getOwnedEvent(eventId, userId);
  if (existing.status === "CANCELLED") throw new AppError(400, "Cancelled events cannot be edited");

  const { reminderOffsetsMinutes, ...fields } = data;
  if (fields.capacity !== undefined && fields.capacity < existing.ticketsSold) {
    throw new AppError(400, "Capacity cannot be lower than tickets already sold");
  }

  const event = await prisma.$transaction(async (tx) => {
    if (reminderOffsetsMinutes) {
      await tx.eventReminderDefault.deleteMany({ where: { eventId } });
      await tx.eventReminderDefault.createMany({
        data: [...new Set<number>(reminderOffsetsMinutes)].map((m) => ({ eventId, offsetMinutes: m })),
      });
    }
    return tx.event.update({ where: { id: eventId }, data: fields });
  });
  await invalidate(eventId);
  return event;
}

export async function cancelEvent(eventId: string, userId: string) {
  const existing = await getOwnedEvent(eventId, userId);
  if (existing.status === "CANCELLED") throw new AppError(400, "Event is already cancelled");

  const event = await prisma.event.update({ where: { id: eventId }, data: { status: "CANCELLED" } });
  // Pending reminders for a cancelled event must never be sent.
  await prisma.notification.updateMany({
    where: { eventId, status: "PENDING" },
    data: { status: "CANCELLED" },
  });
  await invalidate(eventId);
  return event;
}

// Delete is only allowed if nobody has paid yet.
export async function deleteEvent(eventId: string, userId: string) {
  await getOwnedEvent(eventId, userId);
  const sold = await prisma.ticket.count({ where: { eventId } });
  if (sold > 0) throw new AppError(400, "Tickets already sold. Cancel the event instead");
  await prisma.$transaction([
    prisma.payment.deleteMany({ where: { eventId } }),
    prisma.event.delete({ where: { id: eventId } }),
  ]);
  await invalidate(eventId);
}

// Public list with search + filters. Cache-aside: check Redis, else database, then store.
export async function listEvents(q: {
  search?: string; category?: string; city?: string; featured?: string; sort?: string; page?: number; limit?: number;
}) {
  const page = Math.max(1, q.page || 1);
  const limit = Math.min(50, Math.max(1, q.limit || 12));
  const key = `events:list:${JSON.stringify({ ...q, page, limit })}`;

  const cached = await redis.get(key);
  if (cached) return JSON.parse(cached);

  const where: Prisma.EventWhereInput = {
    status: "PUBLISHED",
    startsAt: { gt: new Date() },
    ...(q.category && { category: { slug: q.category } }),
    ...(q.city && { city: { equals: q.city, mode: "insensitive" } }),
    ...(q.featured === "true" && { isFeatured: true }),
    ...(q.search && {
      OR: [
        { title: { contains: q.search, mode: "insensitive" } },
        { venue: { contains: q.search, mode: "insensitive" } },
        { city: { contains: q.search, mode: "insensitive" } },
      ],
    }),
  };
  const orderBy: Prisma.EventOrderByWithRelationInput =
    q.sort === "popular" ? { ticketsSold: "desc" } : { startsAt: "asc" };

  const [items, total] = await Promise.all([
    prisma.event.findMany({
      where, orderBy, skip: (page - 1) * limit, take: limit,
      include: { category: { select: { name: true, slug: true } } },
    }),
    prisma.event.count({ where }),
  ]);
  const result = { items, total, page, pages: Math.ceil(total / limit) };
  await redis.set(key, JSON.stringify(result), "EX", LIST_TTL);
  return result;
}

export async function getEvent(eventId: string) {
  const key = `events:detail:${eventId}`;
  const cached = await redis.get(key);
  if (cached) return JSON.parse(cached);

  const event = await prisma.event.findUnique({
    where: { id: eventId },
    include: {
      category: { select: { name: true, slug: true } },
      creator: { select: { name: true } },
    },
  });
  if (!event || event.status === "DRAFT") throw new AppError(404, "Event not found");
  const result = { ...event, shareUrl: `${process.env.CLIENT_URL}/events/${event.id}` };
  await redis.set(key, JSON.stringify(result), "EX", DETAIL_TTL);
  return result;
}

export async function myEvents(userId: string) {
  return prisma.event.findMany({
    where: { creatorId: userId },
    orderBy: { startsAt: "desc" },
    include: { category: { select: { name: true } } },
  });
}

export const listCategories = () => prisma.category.findMany({ orderBy: { id: "asc" } });

// Homepage numbers, computed from real data.
export async function getStats() {
  const cached = await redis.get("events:stats");
  if (cached) return JSON.parse(cached);
  const [events, ticketsSold, upcoming] = await Promise.all([
    prisma.event.count({ where: { status: { not: "DRAFT" } } }),
    prisma.ticket.count(),
    prisma.event.count({ where: { status: "PUBLISHED", startsAt: { gt: new Date() } } }),
  ]);
  const result = { events, ticketsSold, upcoming };
  await redis.set("events:stats", JSON.stringify(result), "EX", 300);
  return result;
}
