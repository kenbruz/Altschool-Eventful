import Redis from "ioredis";
import { env } from "./env";

// maxRetriesPerRequest: null is required by BullMQ later.
export const redis = new Redis(env.REDIS_URL, { maxRetriesPerRequest: null });
redis.on("error", (err) => console.error("Redis error:", err.message));
