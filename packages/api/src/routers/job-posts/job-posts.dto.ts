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

export const jobPostCreateInput = z.object({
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

export const jobPostUpdateInput = jobPostCreateInput.partial().extend({
  id: z.string().uuid(),
});

export const jobPostIdInput = z.object({
  id: z.string().uuid(),
  physicianId: z.string().uuid().optional(),
});

export const jobPostListInput = z
  .object({
    physicianId: z.string().uuid().optional(),
  })
  .optional();

export const jobPostStatusUpdateInput = z.object({
  id: z.string().uuid(),
  status: jobStatusSchema,
});
