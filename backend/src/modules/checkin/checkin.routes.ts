import { Router, Request, Response } from "express";
import { asyncHandler } from "../../utils/errors";
import { validate } from "../../middleware/validate";
import { authenticate, requireRole } from "../../middleware/auth";
import { scanSchema } from "./checkin.schema";
import { scanTicket } from "./checkin.service";

const router = Router();

router.post(
  "/scan",
  authenticate,
  requireRole("CREATOR"),
  validate(scanSchema),
  asyncHandler(async (req: Request, res: Response) => {
    res.json(await scanTicket(req.user!.id, req.body.code, req.body.eventId));
  })
);

export default router;
