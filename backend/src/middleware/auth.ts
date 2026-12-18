import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { AppError } from "../utils/errors";

type Role = "CREATOR" | "EVENTEE";

// Runs before protected routes: reads "Authorization: Bearer <token>".
export const authenticate = (req: Request, _res: Response, next: NextFunction) => {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) throw new AppError(401, "Please log in");
  try {
    const payload = jwt.verify(header.slice(7), env.JWT_SECRET) as { id: string; role: Role };
    req.user = { id: payload.id, role: payload.role };
    next();
  } catch {
    throw new AppError(401, "Invalid or expired token");
  }
};

// Allows only certain roles, e.g. requireRole("CREATOR").
export const requireRole =
  (...roles: Role[]) =>
  (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      throw new AppError(403, "You are not allowed to do this");
    }
    next();
  };
