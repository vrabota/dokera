import { ORPCError } from "@orpc/server";

export const APPLICATION_ERROR_CODES = {
  JOB_NOT_OPEN: "JOB_NOT_OPEN",
  ALREADY_APPLIED: "ALREADY_APPLIED",
} as const;

export type JobStatusLike = "draft" | "open" | "closed";

export function canCreateFor(job: { status: JobStatusLike }): boolean {
  return job.status === "open";
}

export function jobNotOpenError(jobStatus: JobStatusLike) {
  return new ORPCError("BAD_REQUEST", {
    message: `Job is ${jobStatus}; applications can only be created on open jobs.`,
    data: {
      code: APPLICATION_ERROR_CODES.JOB_NOT_OPEN,
      jobStatus,
    },
  });
}

export function alreadyAppliedError() {
  return new ORPCError("CONFLICT", {
    message: "This physician has already applied to this job.",
    data: { code: APPLICATION_ERROR_CODES.ALREADY_APPLIED },
  });
}
