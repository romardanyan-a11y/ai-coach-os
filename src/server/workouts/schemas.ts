import { z } from "zod";

export const createWorkoutSchema = z.object({
  mode: z.enum(["start", "plan"]).default("start"),
  title: z.string().trim().min(1).max(160).optional(),
  scheduledAt: z.string().datetime().optional().nullable(),
  goal: z.string().trim().max(120).optional().nullable(),
  notes: z.string().trim().max(4000).optional().nullable(),
});

export const updateWorkoutSchema = z.object({
  action: z.enum(["start", "cancel"]),
});

export const addWorkoutExerciseSchema = z.object({
  exerciseId: z.string().uuid(),
  plannedSets: z.coerce.number().int().min(1).max(20).optional().nullable(),
  plannedRepsMin: z.coerce.number().int().min(1).max(200).optional().nullable(),
  plannedRepsMax: z.coerce.number().int().min(1).max(200).optional().nullable(),
  plannedWeightKg: z.coerce.number().positive().max(1000).optional().nullable(),
  plannedRpe: z.coerce.number().min(1).max(10).optional().nullable(),
  restSeconds: z.coerce.number().int().min(0).max(1200).optional().nullable(),
  notes: z.string().trim().max(2000).optional().nullable(),
});

export const addWorkoutSetSchema = z.object({
  actualWeightKg: z.coerce.number().min(0).max(1000).optional().nullable(),
  actualReps: z.coerce.number().int().min(0).max(500).optional().nullable(),
  rpe: z.coerce.number().min(1).max(10).optional().nullable(),
  rir: z.coerce.number().min(0).max(10).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
});

export const updateWorkoutSetSchema = z
  .object({
    actualWeightKg: z.coerce.number().min(0).max(1000).optional().nullable(),
    actualReps: z.coerce.number().int().min(0).max(500).optional().nullable(),
    rpe: z.coerce.number().min(1).max(10).optional().nullable(),
    rir: z.coerce.number().min(0).max(10).optional().nullable(),
    completed: z.boolean().optional(),
    notes: z.string().trim().max(1000).optional().nullable(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "No fields to update.",
  });

export const addWorkoutSetMediaSchema = z.object({
  externalUrl: z.string().trim().url().max(2000),
  source: z
    .enum([
      "coach_upload",
      "client_upload",
      "telegram_video",
      "telegram_video_note",
      "external_url",
    ])
    .optional()
    .default("external_url"),
  caption: z.string().trim().max(1000).optional().nullable(),
  coachNote: z.string().trim().max(1000).optional().nullable(),
});
