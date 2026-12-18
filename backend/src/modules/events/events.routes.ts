import { Router } from "express";
import { asyncHandler } from "../../utils/errors";
import { validate } from "../../middleware/validate";
import { authenticate, requireRole } from "../../middleware/auth";
import { createEventSchema, updateEventSchema } from "./events.schema";
import * as c from "./events.controller";

const router = Router();

// Public
router.get("/", asyncHandler(c.list));
router.get("/categories", asyncHandler(c.categories));
router.get("/stats", asyncHandler(c.stats));

// Creator only (must come before "/:id")
router.get("/mine", authenticate, requireRole("CREATOR"), asyncHandler(c.mine));
router.post("/", authenticate, requireRole("CREATOR"), validate(createEventSchema), asyncHandler(c.create));
router.patch("/:id", authenticate, requireRole("CREATOR"), validate(updateEventSchema), asyncHandler(c.update));
router.post("/:id/cancel", authenticate, requireRole("CREATOR"), asyncHandler(c.cancel));
router.delete("/:id", authenticate, requireRole("CREATOR"), asyncHandler(c.remove));

// Public detail (last, so it doesn't swallow "/mine" or "/stats")
router.get("/:id", asyncHandler(c.detail));

export default router;
