import swaggerUi from "swagger-ui-express";
import { openapi } from "./docs/openapi";
import reminderRoutes from "./modules/reminders/reminders.routes";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { env } from "./config/env";
import { errorHandler } from "./middleware/error";
import { asyncHandler } from "./utils/errors";
import authRoutes from "./modules/auth/auth.routes";
import eventRoutes from "./modules/events/events.routes";
import paymentRoutes from "./modules/payments/payments.routes";
import ticketRoutes from "./modules/tickets/tickets.routes";
import checkinRoutes from "./modules/checkin/checkin.routes";
import dashboardRoutes from "./modules/dashboard/dashboard.routes";
import { webhook } from "./modules/payments/payments.controller";

export const app = express();

app.use(helmet());
app.use(cors({ origin: env.CLIENT_URL }));

// Paystack webhook FIRST: raw body, and no rate limit.
app.post("/api/payments/webhook", express.raw({ type: "application/json" }), asyncHandler(webhook));

app.use(express.json());

// General rate limit: 100 requests per minute per IP.
app.use(rateLimit({ windowMs: 60_000, limit: 100, skip: () => process.env.NODE_ENV === "test" }));

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use("/api/auth", authRoutes);
app.use("/api/events", eventRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/tickets", ticketRoutes);
app.use("/api/checkin", checkinRoutes);
app.use("/api/dashboard", dashboardRoutes);

app.use("/api/reminders", reminderRoutes);
app.use("/docs", swaggerUi.serve, swaggerUi.setup(openapi));
app.use(errorHandler); // always last
