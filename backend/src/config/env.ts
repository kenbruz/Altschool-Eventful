import "dotenv/config";
import { z } from "zod";

// Zod stops the app at startup if a variable is missing.
const schema = z.object({
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string(),
  REDIS_URL: z.string(),
  JWT_SECRET: z.string().min(16),
  PAYSTACK_SECRET_KEY: z.string(),
  CLIENT_URL: z.string(),
});

export const env = schema.parse(process.env);
