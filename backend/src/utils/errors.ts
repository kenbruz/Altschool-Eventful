import { NextFunction, Request, Response } from "express";

export class AppError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

// Sends any error thrown inside an async route to our error handler.
export const asyncHandler =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
