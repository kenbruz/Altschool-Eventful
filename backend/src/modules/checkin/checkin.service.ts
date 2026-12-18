import { Prisma } from "@prisma/client";
import { prisma } from "../../config/prisma";
import { AppError } from "../../utils/errors";

export async function scanTicket(scannerId: string, code: string, eventId?: string) {
  // Always look the ticket up in the database. The QR only holds this random code.
  const ticket = await prisma.ticket.findUnique({
    where: { code },
    include: {
      payment: { select: { status: true } },
      event: { select: { id: true, title: true, creatorId: true, status: true } },
      owner: { select: { name: true } },
      checkIn: { select: { scannedAt: true } },
    },
  });

  if (!ticket) throw new AppError(404, "Invalid ticket");
  if (ticket.payment.status !== "SUCCESS") throw new AppError(402, "Payment not confirmed");
  if (ticket.event.creatorId !== scannerId) throw new AppError(403, "This ticket is for another creator's event");
  if (eventId && ticket.eventId !== eventId) throw new AppError(409, "Wrong event for this ticket");
  if (ticket.event.status === "CANCELLED") throw new AppError(409, "This event was cancelled");
  if (ticket.checkIn) {
    throw new AppError(409, "Already scanned at " + ticket.checkIn.scannedAt.toISOString());
  }

  try {
    const checkIn = await prisma.checkIn.create({
      data: { ticketId: ticket.id, scannedById: scannerId },
    });
    return {
      valid: true,
      scannedAt: checkIn.scannedAt,
      attendee: ticket.owner.name,
      event: ticket.event.title,
    };
  } catch (err) {
    // Two scanners at the same moment: the UNIQUE constraint lets only one win.
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new AppError(409, "Already scanned");
    }
    throw err;
  }
}