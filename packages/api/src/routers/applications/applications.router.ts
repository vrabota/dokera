import type { InferRouterOutputs } from "@orpc/server";
import { ORPCError } from "@orpc/server";

import { protectedProcedure } from "../../index";
import {
  applicationCreateInput,
  applicationIdInput,
  applicationListForJobInput,
  applicationStatusUpdateInput,
} from "./applications.dto";
import {
  createApplication,
  findApplicationById,
  findApplicationsForJob,
  findExistingApplication,
  findJobPostStatus,
  updateApplicationStatus,
} from "./applications.repository";
import {
  alreadyAppliedError,
  canCreateFor,
  jobNotOpenError,
} from "./applications.utils";

export const applicationsRouter = {
  listForJob: protectedProcedure
    .input(applicationListForJobInput)
    .handler(async ({ input }) => {
      return findApplicationsForJob(input.jobPostId);
    }),

  getById: protectedProcedure
    .input(applicationIdInput)
    .handler(async ({ input }) => {
      const row = await findApplicationById(input.id);
      if (!row) throw new ORPCError("NOT_FOUND", { message: "Application not found" });
      return row;
    }),

  create: protectedProcedure
    .input(applicationCreateInput)
    .handler(async ({ input }) => {
      const job = await findJobPostStatus(input.jobPostId);
      if (!job) {
        throw new ORPCError("NOT_FOUND", { message: "Job post not found" });
      }
      if (!canCreateFor({ status: job.status })) {
        throw jobNotOpenError(job.status);
      }
      const existing = await findExistingApplication(
        input.jobPostId,
        input.physicianId,
      );
      if (existing) {
        throw alreadyAppliedError();
      }
      return createApplication(input);
    }),

  updateStatus: protectedProcedure
    .input(applicationStatusUpdateInput)
    .handler(async ({ input }) => {
      const current = await findApplicationById(input.id);
      if (!current) {
        throw new ORPCError("NOT_FOUND", { message: "Application not found" });
      }
      return updateApplicationStatus(input);
    }),
};

type Outputs = InferRouterOutputs<typeof applicationsRouter>;
export type ApplicationListOutput = Outputs["listForJob"];
export type ApplicationDetailOutput = Outputs["getById"];
