import { z } from "zod";

export const addExerciseTechniqueMediaSchema = z
  .object({
    source: z
      .enum(["external_video", "telegram_post", "telegram_video", "storage_video"])
      .optional()
      .default("external_video"),
    title: z.string().trim().max(120).optional().nullable(),
    description: z.string().trim().max(1000).optional().nullable(),
    externalUrl: z.string().trim().url().max(2000).optional().nullable(),
    telegramMessageUrl: z.string().trim().url().max(2000).optional().nullable(),
    telegramChatId: z.string().trim().max(120).optional().nullable(),
    telegramMessageId: z.coerce.number().int().positive().optional().nullable(),
    isPrimary: z.boolean().optional().default(false),
  })
  .refine((data) => data.externalUrl || data.telegramMessageUrl, {
    message: "A video URL or Telegram message URL is required.",
    path: ["externalUrl"],
  });
