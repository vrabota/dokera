import { db } from "@dokera/db";
import { applications } from "@dokera/db/schema/applications";
import { jobPosts } from "@dokera/db/schema/job-posts";
import { and, desc, eq } from "drizzle-orm";

import type {
  JobPostCreateInput,
  JobPostStatusUpdateInput,
  JobPostUpdateInput,
} from "./job-posts.types";

export async function findAllJobPosts(physicianId?: string) {
  if (!physicianId) {
    return db.select().from(jobPosts).orderBy(desc(jobPosts.createdAt));
  }

  const rows = await db
    .select({
      id: jobPosts.id,
      title: jobPosts.title,
      specialty: jobPosts.specialty,
      location: jobPosts.location,
      scheduleType: jobPosts.scheduleType,
      compensation: jobPosts.compensation,
      startDate: jobPosts.startDate,
      description: jobPosts.description,
      status: jobPosts.status,
      createdAt: jobPosts.createdAt,
      updatedAt: jobPosts.updatedAt,
      application: {
        id: applications.id,
        status: applications.status,
        availabilityDate: applications.availabilityDate,
      },
    })
    .from(jobPosts)
    .leftJoin(
      applications,
      and(
        eq(applications.jobPostId, jobPosts.id),
        eq(applications.physicianId, physicianId),
      ),
    )
    .orderBy(desc(jobPosts.createdAt));

  return rows.map((r) => ({
    ...r,
    application: r.application && r.application.id ? r.application : null,
  }));
}

export async function findJobPostById(id: string, physicianId?: string) {
  if (!physicianId) {
    const [row] = await db
      .select()
      .from(jobPosts)
      .where(eq(jobPosts.id, id))
      .limit(1);
    return row ?? null;
  }

  const [row] = await db
    .select({
      id: jobPosts.id,
      title: jobPosts.title,
      specialty: jobPosts.specialty,
      location: jobPosts.location,
      scheduleType: jobPosts.scheduleType,
      compensation: jobPosts.compensation,
      startDate: jobPosts.startDate,
      description: jobPosts.description,
      status: jobPosts.status,
      createdAt: jobPosts.createdAt,
      updatedAt: jobPosts.updatedAt,
      application: {
        id: applications.id,
        status: applications.status,
        availabilityDate: applications.availabilityDate,
      },
    })
    .from(jobPosts)
    .leftJoin(
      applications,
      and(
        eq(applications.jobPostId, jobPosts.id),
        eq(applications.physicianId, physicianId),
      ),
    )
    .where(eq(jobPosts.id, id))
    .limit(1);

  if (!row) return null;
  return {
    ...row,
    application: row.application && row.application.id ? row.application : null,
  };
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
