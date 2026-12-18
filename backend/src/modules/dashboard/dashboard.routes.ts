import { Router, Request, Response } from "express";
import { prisma } from "../../config/prisma";
import { authenticate, requireRole } from "../../middleware/auth";
import { asyncHandler, AppError } from "../../utils/errors";

const router = Router();
router.use(authenticate, requireRole("CREATOR"));

// Totals and per-event numbers for the logged-in creator only.
router.get("/", asyncHandler(async (req: Request, res: Response) => {
  const events = await prisma.event.findMany({
    where: { creatorId: req.user!.id },
    orderBy: { startsAt: "desc" },
    include: {
      tickets: { select: { ownerId: true, checkIn: { select: { id: true } } } },
      payments: { where: { status: "SUCCESS" }, select: { amountKobo: true } },
    },
  });

  const rows = events.map((e) => ({
    id: e.id,
    title: e.title,
    status: e.status,
    startsAt: e.startsAt,
    capacity: e.capacity,
    sold: e.tickets.length,
    scanned: e.tickets.filter((t) => t.checkIn).length,
    attendees: new Set(e.tickets.map((t) => t.ownerId)).size,
    revenueKobo: e.payments.reduce((sum, p) => sum + p.amountKobo, 0),
  }));

  const totals = {
    attendees: new Set(events.flatMap((e) => e.tickets.map((t) => t.ownerId))).size,
    sold: rows.reduce((s, r) => s + r.sold, 0),
    scanned: rows.reduce((s, r) => s + r.scanned, 0),
    revenueKobo: rows.reduce((s, r) => s + r.revenueKobo, 0),
  };
  res.json({ totals, events: rows });
}));

// Payments (who paid, how much) for one event.
router.get("/events/:id/payments", asyncHandler(async (req: Request, res: Response) => {
  const id = req.params.id as string;
  const event = await prisma.event.findUnique({ where: { id } });
  if (!event || event.creatorId !== req.user!.id) throw new AppError(404, "Event not found");

  const payments = await prisma.payment.findMany({
    where: { eventId: id },
    orderBy: { createdAt: "desc" },
    include: { user: { select: { name: true, email: true } } },
  });
  res.json(payments);
}));

export default router;
