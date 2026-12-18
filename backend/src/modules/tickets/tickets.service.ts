import QRCode from "qrcode";
import { prisma } from "../../config/prisma";
import { AppError } from "../../utils/errors";

export const myTickets = (userId: string) =>
  prisma.ticket.findMany({
    where: { ownerId: userId, payment: { status: "SUCCESS" } },
    orderBy: { createdAt: "desc" },
    include: {
      event: { select: { id: true, title: true, venue: true, city: true, startsAt: true, imageUrl: true, status: true } },
      checkIn: { select: { scannedAt: true } },
    },
  });

// The QR holds ONLY the random ticket code. Everything is looked up on the server.
export async function ticketQr(ticketId: string, userId: string) {
  const ticket = await prisma.ticket.findUnique({
    where: { id: ticketId },
    include: { event: { select: { title: true, startsAt: true } } },
  });
  if (!ticket || ticket.ownerId !== userId) throw new AppError(404, "Ticket not found");
  const qr = await QRCode.toDataURL(ticket.code, { width: 320, margin: 1 });
  return { ticketId: ticket.id, code: ticket.code, event: ticket.event, qr };
}
