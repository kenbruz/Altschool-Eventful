import nodemailer from "nodemailer";
import { prisma } from "../../config/prisma";
import "../../config/env";

const mailer = nodemailer.createTransport({
  service: "gmail",
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
});

// offsetMinutes 0 = ticket confirmation, -1 = cancellation, above 0 = reminder.
// The unique row in Notification stops the same email being sent twice.
async function sendOnce(user: { id: string; email: string }, eventId: string, offsetMinutes: number, subject: string, text: string) {
  if (user.email.endsWith("@test.com")) return; // made-up test accounts
  const key = { userId: user.id, eventId, offsetMinutes };
  const existing = await prisma.notification.findFirst({ where: key });
  if (existing) return;
  const row = await prisma.notification.create({ data: { ...key, sendAt: new Date() } });
  try {
    await mailer.sendMail({ from: `Eventful <${process.env.SMTP_USER}>`, to: user.email, subject, text });
    await prisma.notification.update({ where: { id: row.id }, data: { status: "SENT", sentAt: new Date() } });
    console.log("Email sent:", subject);
  } catch (err) {
    await prisma.notification.delete({ where: { id: row.id } }); // try again next minute
    console.error("Email failed:", (err as Error).message);
  }
}

async function run() {
  const now = Date.now();
  const events = await prisma.event.findMany({
    where: { startsAt: { gt: new Date() } },
    include: {
      reminderDefaults: true,
      userReminders: true,
      tickets: {
        where: { payment: { status: "SUCCESS" } },
        include: { owner: true, payment: true },
      },
    },
  });

  for (const ev of events) {
    const when = ev.startsAt.toLocaleString("en-GB", { timeZone: "Africa/Lagos" });
    const details = `${ev.title}\n${when} (Lagos time)\n${ev.venue}, ${ev.city}`;
    const buyers = new Map(ev.tickets.map((t) => [t.ownerId, t]));

    for (const ticket of buyers.values()) {
      const user = ticket.owner;
      const paidAt = (ticket.payment.paidAt ?? ticket.payment.createdAt).getTime();

      if (ev.status === "CANCELLED") {
        await sendOnce(user, ev.id, -1, `Cancelled: ${ev.title}`, `Sorry, this event was cancelled.\n\n${details}`);
        continue;
      }
      if (now - paidAt < 24 * 60 * 60_000) {
        await sendOnce(user, ev.id, 0, `Your ticket for ${ev.title}`, `Your payment was received.\n\n${details}\n\nOpen My Tickets to see your QR code.`);
      }

      const offsets = new Set([
        ...ev.reminderDefaults.map((r) => r.offsetMinutes),
        ...ev.userReminders.filter((r) => r.userId === user.id).map((r) => r.offsetMinutes),
      ]);
      for (const minutes of offsets) {
        const sendAt = ev.startsAt.getTime() - minutes * 60_000;
        if (sendAt <= now && sendAt >= paidAt) {
          await sendOnce(user, ev.id, minutes, `Reminder: ${ev.title}`, `Your event is coming up.\n\n${details}`);
        }
      }
    }
  }
}

export function startReminders() {
  let busy = false;
  const tick = async () => {
    if (busy) return;
    busy = true;
    await run().catch(console.error);
    busy = false;
  };
  tick();
  setInterval(tick, 60_000);
}
