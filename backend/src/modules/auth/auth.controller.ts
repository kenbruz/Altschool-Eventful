import { Request, Response } from "express";
import * as authService from "./auth.service";

export const register = async (req: Request, res: Response) => {
  res.status(201).json(await authService.register(req.body));
};

export const login = async (req: Request, res: Response) => {
  res.json(await authService.login(req.body));
};

export const me = async (req: Request, res: Response) => {
  res.json({ user: await authService.getMe(req.user!.id) });
};
