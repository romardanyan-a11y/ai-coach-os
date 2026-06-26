import { z } from "zod";

export const clientStatusSchema = z.enum(["active", "archived"]);

export const createClientSchema = z.object({
  fullName: z.string().trim().min(1).max(160),
  birthDate: z.string().datetime().optional().nullable(),
  sex: z.string().trim().max(40).optional().nullable(),
  heightCm: z.coerce.number().positive().max(260).optional().nullable(),
  currentWeightKg: z.coerce.number().positive().max(400).optional().nullable(),
  experienceLevel: z.string().trim().max(80).optional().nullable(),
  primaryGoal: z.string().trim().max(120).optional().nullable(),
  notes: z.string().trim().max(4000).optional().nullable(),
});

export const updateClientSchema = createClientSchema.partial().extend({
  status: clientStatusSchema.optional(),
});

export const listClientsQuerySchema = z.object({
  status: clientStatusSchema.optional().default("active"),
  search: z.string().trim().max(120).optional().default(""),
  limit: z.coerce.number().int().min(1).max(100).optional().default(50),
});

export const createBodyMeasurementSchema = z.object({
  measuredAt: z.string().datetime().optional().nullable(),
  weightKg: z.coerce.number().positive().max(400).optional().nullable(),
  bodyFatPercent: z.coerce.number().min(1).max(80).optional().nullable(),
  waistCm: z.coerce.number().positive().max(300).optional().nullable(),
  chestCm: z.coerce.number().positive().max(300).optional().nullable(),
  hipCm: z.coerce.number().positive().max(300).optional().nullable(),
  armCm: z.coerce.number().positive().max(120).optional().nullable(),
  thighCm: z.coerce.number().positive().max(160).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
});

export const createClientConstraintSchema = z.object({
  type: z.string().trim().min(1).max(80),
  bodyPart: z.string().trim().max(120).optional().nullable(),
  description: z.string().trim().min(1).max(1000),
  severity: z.string().trim().max(80).optional().nullable(),
});
