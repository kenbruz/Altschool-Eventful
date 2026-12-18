import crypto from "crypto";
import { Request, Response } from "express";
import { env } from "../../config/env";
import { AppError } from "../../utils/errors";
import * as svc from "./payments.service";

export const initialize = async (req: Request, res: Response) => {
  const { eventId, quantity } = req.body;
  res.status(201).json(await svc.initializePayment(req.user!.id, eventId, quantity));
};

export const verify = async (req: Request, res: Response) => {
  res.json(await svc.verifyForUser(req.params.reference as string, req.user!.id));
};

// Paystack calls this. req.body is the RAW bytes (needed to check the signature).
export const webhook = async (req: Request, res: Response) => {
  const raw = req.body as Buffer;
  const signature = req.headers["x-paystack-signature"];
  const expected = crypto.createHmac("sha512", env.PAYSTACK_SECRET_KEY).update(raw).digest("hex");

  const valid =
    typeof signature === "string" &&
    signature.length === expected.length &&
    crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
  if (!valid) {
    res.status(401).end(); // not from Paystack
    return;
  }

  const event = JSON.parse(raw.toString());
  if (event.event === "charge.success") {
    try {
      await svc.confirmPayment(event.data.reference); // still verified with Paystack
    } catch (err) {
      if (!(err instanceof AppError && err.status === 404)) {
        res.status(500).end(); // temporary problem: Paystack will retry later
        return;
      }
    }
  }
  res.sendStatus(200);
};
