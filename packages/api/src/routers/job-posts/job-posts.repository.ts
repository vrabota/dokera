import { db } from "@dokera/db";
import { jobPosts } from "@dokera/db/schema/job-posts";
import { desc, eq } from "drizzle-orm";

import type { JobPostCreateInput, JobPostStatusUpdateInput, JobPostUpdateInput } from "./job-posts.types";

export async function findAllJobPosts() {
  return db.select().from(jobPosts).orderBy(desc(jobPosts.createdAt));
}

export async function findJobPostById(id: string) {
  const [row] = await db.select().from(jobPosts).where(eq(jobPosts.id, id)).limit(1);
  return row ?? null;
}

export async function createJobPost(input: JobPostCreateInput) {
  const [row] = await db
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
  return row;
}

export async function updateJobPost(input: JobPostUpdateInput) {
  const { id, ...fields } = input;
  const [row] = await db
    .update(jobPosts)
    .set({
      ...(fields.title !== undefined && { title: fields.title }),
      ...(fields.specialty !== undefined && { specialty: fields.specialty }),
      ...(fields.location !== undefined && { location: fields.location }),
      ...(fields.scheduleType !== undefined && { scheduleType: fields.scheduleType }),
      ...(fields.compensation !== undefined && { compensation: fields.compensation }),
      ...(fields.startDate !== undefined && { startDate: fields.startDate }),
      ...(fields.description !== undefined && { description: fields.description }),
      ...(fields.status !== undefined && { status: fields.status }),
    })
    .where(eq(jobPosts.id, id))
    .returning();
  return row;
}

export async function updateJobPostStatus(input: JobPostStatusUpdateInput) {
  const [row] = await db
    .update(jobPosts)
    .set({ status: input.status })
    .where(eq(jobPosts.id, input.id))
    .returning();
  return row;
}

export async function deleteJobPost(id: string) {
  await db.delete(jobPosts).where(eq(jobPosts.id, id));
}
