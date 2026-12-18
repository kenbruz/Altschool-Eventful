import { z } from "zod";

export const scanSchema = z.object({
  code: z.string().trim().min(10).max(100),
  eventId: z.string().uuid().optional(), // if the scanner page is set to one event
});
