import { Router } from "express";
import rateLimit from "express-rate-limit";
import { asyncHandler } from "../../utils/errors";
import { validate } from "../../middleware/validate";
import { authenticate } from "../../middleware/auth";
import { loginSchema, registerSchema } from "./auth.schema";
import * as controller from "./auth.controller";

const router = Router();

// Stops password-guessing: 20 attempts per 15 minutes per IP.
const authLimiter = rateLimit({ windowMs: 15 * 60_000, limit: 20, skip: () => process.env.NODE_ENV === "test" });

router.post("/register", authLimiter, validate(registerSchema), asyncHandler(controller.register));
router.post("/login", authLimiter, validate(loginSchema), asyncHandler(controller.login));
router.get("/me", authenticate, asyncHandler(controller.me));

export default router;
