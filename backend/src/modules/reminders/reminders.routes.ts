import { Router, Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma";
import { authenticate } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { asyncHandler } from "../../utils/errors";

const router = Router();
const schema = z.object({ eventId: z.string().uuid(), offsetMinutes: z.number().int().min(5).max(525600) });

router.post("/", authenticate, validate(schema), asyncHandler(async (req: Request, res: Response) => {
  const data = { userId: req.user!.id, eventId: req.body.eventId, offsetMinutes: req.body.offsetMinutes };
  const found = await prisma.userReminder.findFirst({ where: data });
  res.status(201).json(found ?? (await prisma.userReminder.create({ data })));
}));

export default router;
