import type { z } from "zod";

import type { jobPostCreateInput, jobPostStatusUpdateInput, jobPostUpdateInput } from "./job-posts.dto";
import type { JobPostDetailOutput, JobPostListOutput } from "./job-posts.router";

export type JobPostCreateInput = z.infer<typeof jobPostCreateInput>;
export type JobPostUpdateInput = z.infer<typeof jobPostUpdateInput>;
export type JobPostStatusUpdateInput = z.infer<typeof jobPostStatusUpdateInput>;

export type { JobPostDetailOutput, JobPostListOutput };
