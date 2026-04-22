import type { RouterClient } from "@orpc/server";

import { protectedProcedure, publicProcedure } from "../index";
import { applicationsRouter } from "./applications/applications.router";
import { jobPostsRouter } from "./job-posts/job-posts.router";
import { physiciansRouter } from "./physicians/physicians.router";

export const appRouter = {
  healthCheck: publicProcedure.handler(() => {
    return "OK";
  }),
  privateData: protectedProcedure.handler(({ context }) => {
    return {
      message: "This is private",
      user: context.session?.user,
    };
  }),
  jobPosts: jobPostsRouter,
  physicians: physiciansRouter,
  applications: applicationsRouter,
};
export type AppRouter = typeof appRouter;
export type AppRouterClient = RouterClient<typeof appRouter>;
