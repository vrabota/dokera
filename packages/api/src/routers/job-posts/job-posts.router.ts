import type { InferRouterOutputs } from "@orpc/server";
import { ORPCError } from "@orpc/server";

import { protectedProcedure } from "../../index";
import {
  jobPostCreateInput,
  jobPostIdInput,
  jobPostListInput,
  jobPostStatusUpdateInput,
  jobPostUpdateInput,
} from "./job-posts.dto";
import {
  createJobPost,
  deleteJobPost,
  findAllJobPosts,
  findJobPostById,
  updateJobPost,
  updateJobPostStatus,
} from "./job-posts.repository";
import { canOpen, missingRequired } from "./job-posts.utils";

function requiresFieldsError(missing: string[]): ORPCError<"BAD_REQUEST", unknown> {
  return new ORPCError("BAD_REQUEST", {
    message: "Job post requires all required fields before it can be opened.",
    data: { code: "REQUIRES_FIELDS", missing },
  });
}

export const jobPostsRouter = {
  list: protectedProcedure.input(jobPostListInput).handler(async ({ input }) => {
    return findAllJobPosts(input?.physicianId);
  }),

  getById: protectedProcedure.input(jobPostIdInput).handler(async ({ input }) => {
    const post = await findJobPostById(input.id, input.physicianId);
    if (!post) throw new ORPCError("NOT_FOUND", { message: "Job post not found" });
    return post;
  }),

  create: protectedProcedure.input(jobPostCreateInput).handler(async ({ input }) => {
    if (input.status === "open" && !canOpen(input)) {
      throw requiresFieldsError(missingRequired(input));
    }
    return createJobPost(input);
  }),

  update: protectedProcedure.input(jobPostUpdateInput).handler(async ({ input }) => {
    const current = await findJobPostById(input.id);
    if (!current) throw new ORPCError("NOT_FOUND");

    const next = {
      title: input.title ?? current.title,
      specialty: input.specialty ?? current.specialty,
      location: input.location ?? current.location,
      status: input.status ?? current.status,
    };
    if (next.status === "open" && !canOpen(next)) {
      throw requiresFieldsError(missingRequired(next));
    }

    return updateJobPost(input);
  }),

  updateStatus: protectedProcedure.input(jobPostStatusUpdateInput).handler(async ({ input }) => {
    const current = await findJobPostById(input.id);
    if (!current) throw new ORPCError("NOT_FOUND");
    if (input.status === "open" && !canOpen(current)) {
      throw requiresFieldsError(missingRequired(current));
    }
    return updateJobPostStatus(input);
  }),

  delete: protectedProcedure.input(jobPostIdInput).handler(async ({ input }) => {
    await deleteJobPost(input.id);
    return { ok: true as const };
  }),
};

type Outputs = InferRouterOutputs<typeof jobPostsRouter>;
export type JobPostListOutput = Outputs["list"];
export type JobPostDetailOutput = Outputs["getById"];
