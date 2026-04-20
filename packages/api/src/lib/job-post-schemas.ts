import { z } from "zod";

export const jobStatusValues = ["draft", "open", "closed"] as const;
export const scheduleTypeValues = [
  "full_time",
  "part_time",
  "locum",
  "contract",
  "per_diem",
] as const;

export const jobStatusSchema = z.enum(jobStatusValues);
export const scheduleTypeSchema = z.enum(scheduleTypeValues);

const nonEmpty = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .max(200, `${label} must be at most 200 characters`);

export const jobPostInputSchema = z.object({
  title: nonEmpty("Title"),
  specialty: nonEmpty("Specialty"),
  location: nonEmpty("Location"),
  scheduleType: scheduleTypeSchema.nullable().optional(),
  compensation: z.string().trim().max(200).nullable().optional(),
  startDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")
    .nullable()
    .optional(),
  description: z.string().trim().max(10_000).nullable().optional(),
  status: jobStatusSchema.default("draft"),
});
export type JobPostInput = z.infer<typeof jobPostInputSchema>;

export const jobPostUpdateSchema = jobPostInputSchema.partial().extend({
  id: z.string().uuid(),
});
export type JobPostUpdate = z.infer<typeof jobPostUpdateSchema>;

export const jobPostIdSchema = z.object({ id: z.string().uuid() });
export const jobPostStatusUpdateSchema = z.object({
  id: z.string().uuid(),
  status: jobStatusSchema,
});
