import { Router, Request, Response } from "express";
import { asyncHandler } from "../../utils/errors";
import { authenticate } from "../../middleware/auth";
import * as svc from "./tickets.service";

const router = Router();

router.get("/mine", authenticate, asyncHandler(async (req: Request, res: Response) => {
  res.json(await svc.myTickets(req.user!.id));
}));

router.get("/:id/qr", authenticate, asyncHandler(async (req: Request, res: Response) => {
  res.json(await svc.ticketQr(req.params.id as string, req.user!.id));
}));

export default router;
