import { Redis } from "ioredis";
import { config } from "../config.js";

export const redis = new Redis(config.redisUrl, {
  maxRetriesPerRequest: 3,
  enableReadyCheck: true
});

redis.on("error", (err: Error) => {
  console.error("[redis]", err.message);
});
