import { z } from "zod";

export const applicationStatusValues = [
  "applied",
  "shortlisted",
  "rejected",
] as const;

export const applicationStatusSchema = z.enum(applicationStatusValues);

export const applicationIdInput = z.object({ id: z.string().uuid() });

export const applicationListForJobInput = z.object({
  jobPostId: z.string().uuid(),
});

export const applicationCreateInput = z.object({
  jobPostId: z.string().uuid(),
  physicianId: z.string().uuid(),
  availabilityDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD"),
  status: applicationStatusSchema.default("applied"),
});

export const applicationStatusUpdateInput = z.object({
  id: z.string().uuid(),
  status: applicationStatusSchema,
});
