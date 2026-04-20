import { createDb } from "@dokera/db";
import { jobPosts } from "@dokera/db/schema/job-posts";
import { ORPCError } from "@orpc/server";
import { desc, eq } from "drizzle-orm";

import { protectedProcedure } from "../index";
import { canOpen, missingRequired } from "../lib/job-post-rules";
import {
  jobPostIdSchema,
  jobPostInputSchema,
  jobPostStatusUpdateSchema,
  jobPostUpdateSchema,
} from "../lib/job-post-schemas";

function requiresFieldsError(missing: string[]): ORPCError<"BAD_REQUEST", unknown> {
  return new ORPCError("BAD_REQUEST", {
    message: "Job post requires all required fields before it can be opened.",
    data: { code: "REQUIRES_FIELDS", missing },
  });
}

export const jobPostsRouter = {
  list: protectedProcedure.handler(async () => {
    const db = createDb();
    return db.select().from(jobPosts).orderBy(desc(jobPosts.createdAt));
  }),

  getById: protectedProcedure.input(jobPostIdSchema).handler(async ({ input }) => {
    const db = createDb();
    const [row] = await db
      .select()
      .from(jobPosts)
      .where(eq(jobPosts.id, input.id))
      .limit(1);
    if (!row) throw new ORPCError("NOT_FOUND", { message: "Job post not found" });
    return row;
  }),

  create: protectedProcedure
    .input(jobPostInputSchema)
    .handler(async ({ input }) => {
      if (input.status === "open" && !canOpen(input)) {
        throw requiresFieldsError(missingRequired(input));
      }
      const db = createDb();
      const [created] = await db
        .insert(jobPosts)
        .values({
          title: input.title,
          specialty: input.specialty,
          location: input.location,
          scheduleType: input.scheduleType ?? null,
          compensation: input.compensation ?? null,
          startDate: input.startDate ?? null,
          description: input.description ?? null,
          status: input.status,
        })
        .returning();
      return created;
    }),

  update: protectedProcedure
    .input(jobPostUpdateSchema)
    .handler(async ({ input }) => {
      const db = createDb();
      const [current] = await db
        .select()
        .from(jobPosts)
        .where(eq(jobPosts.id, input.id))
        .limit(1);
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

      const [row] = await db
        .update(jobPosts)
        .set({
          ...(input.title !== undefined && { title: input.title }),
          ...(input.specialty !== undefined && { specialty: input.specialty }),
          ...(input.location !== undefined && { location: input.location }),
          ...(input.scheduleType !== undefined && {
            scheduleType: input.scheduleType,
          }),
          ...(input.compensation !== undefined && {
            compensation: input.compensation,
          }),
          ...(input.startDate !== undefined && { startDate: input.startDate }),
          ...(input.description !== undefined && {
            description: input.description,
          }),
          ...(input.status !== undefined && { status: input.status }),
        })
        .where(eq(jobPosts.id, input.id))
        .returning();
      return row;
    }),

  updateStatus: protectedProcedure
    .input(jobPostStatusUpdateSchema)
    .handler(async ({ input }) => {
      const db = createDb();
      const [current] = await db
        .select()
        .from(jobPosts)
        .where(eq(jobPosts.id, input.id))
        .limit(1);
      if (!current) throw new ORPCError("NOT_FOUND");
      if (input.status === "open" && !canOpen(current)) {
        throw requiresFieldsError(missingRequired(current));
      }
      const [row] = await db
        .update(jobPosts)
        .set({ status: input.status })
        .where(eq(jobPosts.id, input.id))
        .returning();
      return row;
    }),

  delete: protectedProcedure
    .input(jobPostIdSchema)
    .handler(async ({ input }) => {
      const db = createDb();
      await db.delete(jobPosts).where(eq(jobPosts.id, input.id));
      return { ok: true as const };
    }),
};
