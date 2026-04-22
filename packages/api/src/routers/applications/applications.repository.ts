import { db } from "@dokera/db";
import { jobPosts } from "@dokera/db/schema/job-posts";
import {
  applications,
  physicians,
} from "@dokera/db/schema/applications";
import { and, desc, eq } from "drizzle-orm";

import type {
  ApplicationCreateInput,
  ApplicationStatusUpdateInput,
} from "./applications.types";

export async function findApplicationsForJob(jobPostId: string) {
  return db
    .select({
      id: applications.id,
      jobPostId: applications.jobPostId,
      physicianId: applications.physicianId,
      availabilityDate: applications.availabilityDate,
      status: applications.status,
      createdAt: applications.createdAt,
      updatedAt: applications.updatedAt,
      physician: {
        id: physicians.id,
        name: physicians.name,
        specialty: physicians.specialty,
        location: physicians.location,
      },
    })
    .from(applications)
    .innerJoin(physicians, eq(applications.physicianId, physicians.id))
    .where(eq(applications.jobPostId, jobPostId))
    .orderBy(desc(applications.createdAt));
}

export async function findApplicationById(id: string) {
  const [row] = await db
    .select({
      id: applications.id,
      jobPostId: applications.jobPostId,
      physicianId: applications.physicianId,
      availabilityDate: applications.availabilityDate,
      status: applications.status,
      createdAt: applications.createdAt,
      updatedAt: applications.updatedAt,
      physician: {
        id: physicians.id,
        name: physicians.name,
        specialty: physicians.specialty,
        location: physicians.location,
      },
    })
    .from(applications)
    .innerJoin(physicians, eq(applications.physicianId, physicians.id))
    .where(eq(applications.id, id))
    .limit(1);
  return row ?? null;
}

export async function findJobPostStatus(jobPostId: string) {
  const [row] = await db
    .select({ status: jobPosts.status })
    .from(jobPosts)
    .where(eq(jobPosts.id, jobPostId))
    .limit(1);
  return row ?? null;
}

export async function findExistingApplication(
  jobPostId: string,
  physicianId: string,
) {
  const [row] = await db
    .select()
    .from(applications)
    .where(
      and(
        eq(applications.jobPostId, jobPostId),
        eq(applications.physicianId, physicianId),
      ),
    )
    .limit(1);
  return row ?? null;
}

export async function createApplication(input: ApplicationCreateInput) {
  const [row] = await db
    .insert(applications)
    .values({
      jobPostId: input.jobPostId,
      physicianId: input.physicianId,
      availabilityDate: input.availabilityDate,
      status: input.status,
    })
    .returning();
  return row;
}

export async function updateApplicationStatus(
  input: ApplicationStatusUpdateInput,
) {
  const [row] = await db
    .update(applications)
    .set({ status: input.status })
    .where(eq(applications.id, input.id))
    .returning();
  return row;
}
