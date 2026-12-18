import { Request, Response } from "express";
import * as svc from "./events.service";

export const create = async (req: Request, res: Response) => {
  res.status(201).json(await svc.createEvent(req.user!.id, req.body));
};
export const update = async (req: Request, res: Response) => {
  res.json(await svc.updateEvent(req.params.id as string, req.user!.id, req.body));
};
export const cancel = async (req: Request, res: Response) => {
  res.json(await svc.cancelEvent(req.params.id as string, req.user!.id));
};
export const remove = async (req: Request, res: Response) => {
  await svc.deleteEvent(req.params.id as string, req.user!.id);
  res.status(204).end();
};
export const list = async (req: Request, res: Response) => {
  const { search, category, city, featured, sort, page, limit } = req.query as Record<string, string>;
  res.json(await svc.listEvents({
    search, category, city, featured, sort,
    page: page ? Number(page) : undefined,
    limit: limit ? Number(limit) : undefined,
  }));
};
export const detail = async (req: Request, res: Response) => {
  res.json(await svc.getEvent(req.params.id as string));
};
export const mine = async (req: Request, res: Response) => {
  res.json(await svc.myEvents(req.user!.id));
};
export const categories = async (_req: Request, res: Response) => {
  res.json(await svc.listCategories());
};
export const stats = async (_req: Request, res: Response) => {
  res.json(await svc.getStats());
};
