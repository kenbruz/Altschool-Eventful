import { Router } from "express";
import { asyncHandler } from "../../utils/errors";
import { validate } from "../../middleware/validate";
import { authenticate } from "../../middleware/auth";
import { initializeSchema } from "./payments.schema";
import * as c from "./payments.controller";

const router = Router();

router.post("/initialize", authenticate, validate(initializeSchema), asyncHandler(c.initialize));
router.get("/verify/:reference", authenticate, asyncHandler(c.verify));

export default router;
