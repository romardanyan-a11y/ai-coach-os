import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().url(),
  SESSION_SECRET: z.string().min(16),
  TELEGRAM_BOT_TOKEN: z.string().optional(),
  OPENAI_API_KEY: z.string().optional(),
  OPENAI_BASE_URL: z.string().url().optional(),
  OPENAI_MODEL: z.string().optional(),
  YOOKASSA_SHOP_ID: z.string().optional(),
  YOOKASSA_SECRET_KEY: z.string().optional(),
  CRON_SECRET: z.string().optional(),
  APP_URL: z.string().url().optional(),
});

export const env = envSchema.parse({
  DATABASE_URL: process.env.DATABASE_URL,
  SESSION_SECRET: process.env.SESSION_SECRET,
  TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN || undefined,
  OPENAI_API_KEY: process.env.OPENAI_API_KEY || undefined,
  OPENAI_BASE_URL: process.env.OPENAI_BASE_URL || undefined,
  OPENAI_MODEL: process.env.OPENAI_MODEL || undefined,
  YOOKASSA_SHOP_ID: process.env.YOOKASSA_SHOP_ID || undefined,
  YOOKASSA_SECRET_KEY: process.env.YOOKASSA_SECRET_KEY || undefined,
  CRON_SECRET: process.env.CRON_SECRET || undefined,
  APP_URL: process.env.APP_URL || undefined,
});
