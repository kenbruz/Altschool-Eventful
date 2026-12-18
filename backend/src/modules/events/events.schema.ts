import { z } from "zod";

export const createEventSchema = z.object({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(10).max(5000),
  imageUrl: z.string().url().optional(),
  venue: z.string().trim().min(2).max(120),
  city: z.string().trim().min(2).max(60),
  startsAt: z.coerce.date().refine((d) => d > new Date(), "Event must be in the future"),
  priceKobo: z.number().int().min(0),
  capacity: z.number().int().min(1).max(100000),
  categoryId: z.number().int(),
  isFeatured: z.boolean().optional(),
  reminderOffsetsMinutes: z.array(z.number().int().min(5).max(525600)).max(10).optional(),
});

// For editing, every field is optional.
export const updateEventSchema = createEventSchema.partial();
