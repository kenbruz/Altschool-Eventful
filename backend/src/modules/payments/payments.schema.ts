import { z } from "zod";

export const initializeSchema = z.object({
  eventId: z.string().uuid(),
  quantity: z.number().int().min(1).max(10).default(1),
});
