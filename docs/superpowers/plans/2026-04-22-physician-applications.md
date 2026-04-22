# Physician Applications Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship the physician application flow described in [`docs/superpowers/specs/2026-04-22-physician-applications-design.md`](../specs/2026-04-22-physician-applications-design.md) — two new DB tables, two new oRPC routers, an optional physician-status join on the existing job-posts router, an idempotent physicians seed, a client-only persona switcher (Admin/Physician), and persona-aware rendering on the existing `/jobs` list and `/jobs/$id` detail with an Applicants tab + side sheet.

**Architecture:** Drizzle schema for `physicians` and `applications` in `packages/db`; two new routers (`physicians`, `applications`) in `packages/api` with a TDD-built workflow helper for the create-time rules; three new shadcn primitives (`sheet`, `popover`, `command`) in `packages/ui`; persona state as a React context persisted to `localStorage`; new composites under `apps/web/src/components/persona/` and `apps/web/src/components/applications/`; branch rendering inside the existing `/jobs` routes.

**Tech Stack:** TypeScript, TanStack Start/Router/Query/Form, oRPC, Drizzle ORM (Neon HTTP / PostgreSQL), Zod, Better-Auth, Tailwind v4, shadcn (base-lyra style on top of `@base-ui/react`), Vitest.

---

## File Structure

### Created
- `packages/db/src/schema/applications.ts` — `physicians` + `applications` tables and the `application_status` enum.
- `packages/api/src/routers/physicians/physicians.router.ts` — read-only `list` and `getById`.
- `packages/api/src/routers/physicians/physicians.repository.ts` — `findAllPhysicians`, `findPhysicianById`.
- `packages/api/src/routers/physicians/physicians.dto.ts` — `physicianIdInput` Zod schema.
- `packages/api/src/routers/applications/applications.router.ts` — `listForJob`, `getById`, `create`, `updateStatus`.
- `packages/api/src/routers/applications/applications.repository.ts` — join-aware reads + writes.
- `packages/api/src/routers/applications/applications.dto.ts` — Zod input schemas for the procedures.
- `packages/api/src/routers/applications/applications.types.ts` — inferred TS types.
- `packages/api/src/routers/applications/applications.utils.ts` — pure helpers (`canCreateFor`, error-code constants).
- `packages/api/src/routers/applications/applications.utils.test.ts` — unit tests for the helper.
- `apps/web/src/components/persona/persona-context.tsx` — `PersonaProvider`, `usePersona`, localStorage hook.
- `apps/web/src/components/persona/persona-switcher.tsx` — floating bottom-right button + popover.
- `apps/web/src/components/persona/persona-picker-dialog.tsx` — dialog with the seeded-physician picker.
- `apps/web/src/components/persona/persona-banner.tsx` — top banner shown in physician mode.
- `apps/web/src/components/applications/application-status-pill.tsx` — read-only pill (Applied / Shortlisted / Rejected).
- `apps/web/src/components/applications/application-status-control.tsx` — 3-segment toggle used inline and in the sheet.
- `apps/web/src/components/applications/apply-dialog.tsx` — physician "Apply" dialog (availability date only).
- `apps/web/src/components/applications/applicants-table.tsx` — admin Applicants table with inline status control.
- `apps/web/src/components/applications/applicant-sheet.tsx` — side-sheet applicant detail.
- `apps/web/src/components/applications/shortlist-dialog.tsx` — admin "Shortlist a physician" dialog.
- `packages/ui/src/components/sheet.tsx` — shadcn primitive.
- `packages/ui/src/components/popover.tsx` — shadcn primitive.
- `packages/ui/src/components/command.tsx` — shadcn primitive.

### Modified
- `packages/db/src/schema/index.ts` — export the new schema module.
- `packages/db/src/seed.ts` — idempotent physicians seed (job-posts seed stays as-is).
- `packages/db/package.json` — add a `db:seed` script so seeding is reproducible.
- `packages/api/src/routers/index.ts` — register `physicians` and `applications` routers.
- `packages/api/src/routers/job-posts/job-posts.dto.ts` — add optional `physicianId` on `list` / `getById` inputs.
- `packages/api/src/routers/job-posts/job-posts.repository.ts` — `findAllJobPosts` / `findJobPostById` accept an optional `physicianId` and LEFT JOIN the caller's application status.
- `packages/api/src/routers/job-posts/job-posts.router.ts` — pass `physicianId` through to the repository.
- `apps/web/src/routes/__root.tsx` — mount `PersonaProvider`, `PersonaBanner`, `PersonaSwitcher`.
- `apps/web/src/routes/jobs/index.tsx` — read persona, pass `physicianId` to list query, hide "New job post" in physician mode, render the apply/status cell.
- `apps/web/src/routes/jobs/$id.tsx` — admin gains `Details` / `Applicants (N)` tabs; physician gains Apply/status affordance; tabs and edit mode are mutually exclusive.
- `apps/web/src/components/job-posts/job-posts-table.tsx` — extra persona-aware "Application" column slot.

---

## Task 1: DB schema for physicians + applications

**Files:**
- Create: `packages/db/src/schema/applications.ts`
- Modify: `packages/db/src/schema/index.ts`

- [ ] **Step 1.1: Create the schema file**

Create `packages/db/src/schema/applications.ts`:

```ts
import { sql } from "drizzle-orm";
import {
  date,
  index,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import { jobPosts } from "./job-posts";

export const applicationStatus = pgEnum("application_status", [
  "applied",
  "shortlisted",
  "rejected",
]);

export const physicians = pgTable(
  "physicians",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    name: text("name").notNull(),
    specialty: text("specialty").notNull(),
    location: text("location").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    uniqueIndex("physicians_natural_key_unique").on(
      table.name,
      table.specialty,
      table.location,
    ),
  ],
);

export const applications = pgTable(
  "applications",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    jobPostId: uuid("job_post_id")
      .notNull()
      .references(() => jobPosts.id, { onDelete: "cascade" }),
    physicianId: uuid("physician_id")
      .notNull()
      .references(() => physicians.id, { onDelete: "cascade" }),
    availabilityDate: date("availability_date").notNull(),
    status: applicationStatus("status").notNull().default("applied"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    uniqueIndex("applications_job_physician_unique").on(
      table.jobPostId,
      table.physicianId,
    ),
    index("applications_job_created_idx").on(table.jobPostId, table.createdAt),
  ],
);

export type Physician = typeof physicians.$inferSelect;
export type NewPhysician = typeof physicians.$inferInsert;
export type Application = typeof applications.$inferSelect;
export type NewApplication = typeof applications.$inferInsert;
```

- [ ] **Step 1.2: Re-export from the schema index**

Replace `packages/db/src/schema/index.ts` with:

```ts
export * from "./auth";
export * from "./job-posts";
export * from "./applications";
export {};
```

- [ ] **Step 1.3: Push the schema to the database**

Run: `pnpm --filter @dokera/db db:push`
Expected: Drizzle Kit prints a plan creating the `application_status` enum, the `physicians` table with a unique index on `(name, specialty, location)`, and the `applications` table with a unique index on `(job_post_id, physician_id)` plus a composite `(job_post_id, created_at)` index, then applies it. No errors.

- [ ] **Step 1.4: Commit**

```bash
git add packages/db/src/schema/applications.ts packages/db/src/schema/index.ts
git commit -m "feat(db): add physicians and applications tables"
```

---

## Task 2: Applications workflow helper (TDD)

**Files:**
- Create: `packages/api/src/routers/applications/applications.utils.ts`
- Create: `packages/api/src/routers/applications/applications.utils.test.ts`

- [ ] **Step 2.1: Write the failing test**

Create `packages/api/src/routers/applications/applications.utils.test.ts`:

```ts
import { describe, expect, it } from "vitest";

import {
  APPLICATION_ERROR_CODES,
  canCreateFor,
  jobNotOpenError,
} from "./applications.utils";

describe("applications workflow helpers", () => {
  it("canCreateFor returns true only when job status is 'open'", () => {
    expect(canCreateFor({ status: "open" })).toBe(true);
    expect(canCreateFor({ status: "draft" })).toBe(false);
    expect(canCreateFor({ status: "closed" })).toBe(false);
  });

  it("exposes stable error codes", () => {
    expect(APPLICATION_ERROR_CODES.JOB_NOT_OPEN).toBe("JOB_NOT_OPEN");
    expect(APPLICATION_ERROR_CODES.ALREADY_APPLIED).toBe("ALREADY_APPLIED");
  });

  it("jobNotOpenError carries the job status in its data payload", () => {
    const err = jobNotOpenError("closed");
    expect(err.data).toEqual({ code: "JOB_NOT_OPEN", jobStatus: "closed" });
    expect(err.message).toMatch(/closed/i);
  });
});
```

- [ ] **Step 2.2: Run the test to verify it fails**

Run: `pnpm --filter @dokera/api test`
Expected: FAIL — "Cannot find module './applications.utils'" (or equivalent import error).

- [ ] **Step 2.3: Implement the helper**

Create `packages/api/src/routers/applications/applications.utils.ts`:

```ts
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
```

- [ ] **Step 2.4: Run the test to verify it passes**

Run: `pnpm --filter @dokera/api test`
Expected: PASS — 3 tests green in the applications suite (plus the existing job-post suites).

- [ ] **Step 2.5: Commit**

```bash
git add packages/api/src/routers/applications/applications.utils.ts packages/api/src/routers/applications/applications.utils.test.ts
git commit -m "feat(api): add applications workflow helpers with tests"
```

---

## Task 3: Physicians oRPC router

**Files:**
- Create: `packages/api/src/routers/physicians/physicians.dto.ts`
- Create: `packages/api/src/routers/physicians/physicians.repository.ts`
- Create: `packages/api/src/routers/physicians/physicians.router.ts`
- Modify: `packages/api/src/routers/index.ts`

- [ ] **Step 3.1: Create the DTO**

Create `packages/api/src/routers/physicians/physicians.dto.ts`:

```ts
import { z } from "zod";

export const physicianIdInput = z.object({ id: z.string().uuid() });
```

- [ ] **Step 3.2: Create the repository**

Create `packages/api/src/routers/physicians/physicians.repository.ts`:

```ts
import { db } from "@dokera/db";
import { physicians } from "@dokera/db/schema/applications";
import { asc, eq } from "drizzle-orm";

export async function findAllPhysicians() {
  return db.select().from(physicians).orderBy(asc(physicians.name));
}

export async function findPhysicianById(id: string) {
  const [row] = await db
    .select()
    .from(physicians)
    .where(eq(physicians.id, id))
    .limit(1);
  return row ?? null;
}
```

- [ ] **Step 3.3: Create the router**

Create `packages/api/src/routers/physicians/physicians.router.ts`:

```ts
import type { InferRouterOutputs } from "@orpc/server";
import { ORPCError } from "@orpc/server";

import { protectedProcedure } from "../../index";
import { physicianIdInput } from "./physicians.dto";
import { findAllPhysicians, findPhysicianById } from "./physicians.repository";

export const physiciansRouter = {
  list: protectedProcedure.handler(async () => {
    return findAllPhysicians();
  }),

  getById: protectedProcedure.input(physicianIdInput).handler(async ({ input }) => {
    const row = await findPhysicianById(input.id);
    if (!row) throw new ORPCError("NOT_FOUND", { message: "Physician not found" });
    return row;
  }),
};

type Outputs = InferRouterOutputs<typeof physiciansRouter>;
export type PhysicianListOutput = Outputs["list"];
export type PhysicianDetailOutput = Outputs["getById"];
```

- [ ] **Step 3.4: Register the router**

Modify `packages/api/src/routers/index.ts` — add the import and the `physicians` key. The final file should read:

```ts
import type { RouterClient } from "@orpc/server";

import { protectedProcedure, publicProcedure } from "../index";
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
};
export type AppRouter = typeof appRouter;
export type AppRouterClient = RouterClient<typeof appRouter>;
```

- [ ] **Step 3.5: Commit**

```bash
git add packages/api/src/routers/physicians packages/api/src/routers/index.ts
git commit -m "feat(api): add physicians oRPC router"
```

---

## Task 4: Applications oRPC router

**Files:**
- Create: `packages/api/src/routers/applications/applications.dto.ts`
- Create: `packages/api/src/routers/applications/applications.types.ts`
- Create: `packages/api/src/routers/applications/applications.repository.ts`
- Create: `packages/api/src/routers/applications/applications.router.ts`
- Modify: `packages/api/src/routers/index.ts`

- [ ] **Step 4.1: Create the DTO**

Create `packages/api/src/routers/applications/applications.dto.ts`:

```ts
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
```

- [ ] **Step 4.2: Create the types file**

Create `packages/api/src/routers/applications/applications.types.ts`:

```ts
import type { z } from "zod";

import type {
  applicationCreateInput,
  applicationStatusUpdateInput,
} from "./applications.dto";

export type ApplicationCreateInput = z.infer<typeof applicationCreateInput>;
export type ApplicationStatusUpdateInput = z.infer<
  typeof applicationStatusUpdateInput
>;
```

- [ ] **Step 4.3: Create the repository**

Create `packages/api/src/routers/applications/applications.repository.ts`:

```ts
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
```

- [ ] **Step 4.4: Create the router**

Create `packages/api/src/routers/applications/applications.router.ts`:

```ts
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
```

- [ ] **Step 4.5: Register the router**

Modify `packages/api/src/routers/index.ts` — add the applications router alongside the others. The final file should read:

```ts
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
```

- [ ] **Step 4.6: Run the test suite**

Run: `pnpm --filter @dokera/api test`
Expected: PASS — all existing + new suites green. No compile errors.

- [ ] **Step 4.7: Commit**

```bash
git add packages/api/src/routers/applications/applications.dto.ts packages/api/src/routers/applications/applications.types.ts packages/api/src/routers/applications/applications.repository.ts packages/api/src/routers/applications/applications.router.ts packages/api/src/routers/index.ts
git commit -m "feat(api): add applications oRPC router with workflow rules"
```

---

## Task 5: Extend job-posts router with optional physicianId join

**Files:**
- Modify: `packages/api/src/routers/job-posts/job-posts.dto.ts`
- Modify: `packages/api/src/routers/job-posts/job-posts.repository.ts`
- Modify: `packages/api/src/routers/job-posts/job-posts.router.ts`

- [ ] **Step 5.1: Extend the DTO**

Edit `packages/api/src/routers/job-posts/job-posts.dto.ts` — replace the `jobPostIdInput` block and append two new inputs. The final file should read:

```ts
import { z } from "zod";

export const jobStatusValues = ["draft", "open", "closed"] as const;
export const scheduleTypeValues = [
  "full_time",
  "part_time",
  "locum",
  "contract",
  "per_diem",
] as const;

export const jobStatusSchema = z.enum(jobStatusValues);
export const scheduleTypeSchema = z.enum(scheduleTypeValues);

const nonEmpty = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .max(200, `${label} must be at most 200 characters`);

export const jobPostCreateInput = z.object({
  title: nonEmpty("Title"),
  specialty: nonEmpty("Specialty"),
  location: nonEmpty("Location"),
  scheduleType: scheduleTypeSchema.nullable().optional(),
  compensation: z.string().trim().max(200).nullable().optional(),
  startDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")
    .nullable()
    .optional(),
  description: z.string().trim().max(10_000).nullable().optional(),
  status: jobStatusSchema.default("draft"),
});

export const jobPostUpdateInput = jobPostCreateInput.partial().extend({
  id: z.string().uuid(),
});

export const jobPostIdInput = z.object({
  id: z.string().uuid(),
  physicianId: z.string().uuid().optional(),
});

export const jobPostListInput = z
  .object({
    physicianId: z.string().uuid().optional(),
  })
  .optional();

export const jobPostStatusUpdateInput = z.object({
  id: z.string().uuid(),
  status: jobStatusSchema,
});
```

- [ ] **Step 5.2: Extend the repository**

Replace `packages/api/src/routers/job-posts/job-posts.repository.ts` with:

```ts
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
```

- [ ] **Step 5.3: Wire the router**

Replace `packages/api/src/routers/job-posts/job-posts.router.ts` with:

```ts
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
```

- [ ] **Step 5.4: Run the test suite to confirm no regressions**

Run: `pnpm --filter @dokera/api test`
Expected: PASS — existing job-posts and applications suites both green.

- [ ] **Step 5.5: Commit**

```bash
git add packages/api/src/routers/job-posts/job-posts.dto.ts packages/api/src/routers/job-posts/job-posts.repository.ts packages/api/src/routers/job-posts/job-posts.router.ts
git commit -m "feat(api): join caller's application status onto job-posts list/getById"
```

---

## Task 6: Seed physicians (idempotent)

**Files:**
- Modify: `packages/db/src/seed.ts`
- Modify: `packages/db/package.json`

- [ ] **Step 6.1: Add a `db:seed` script**

Edit `packages/db/package.json` — add the script and a `tsx` devDependency. Merge the changes into the existing JSON (do not overwrite the file):

```json
{
  "scripts": {
    "db:seed": "tsx src/seed.ts"
  },
  "devDependencies": {
    "tsx": "^4.19.0"
  }
}
```

Then run: `pnpm install`
Expected: `tsx` is installed at the workspace root. No errors.

- [ ] **Step 6.2: Extend the seed with physicians**

Replace `packages/db/src/seed.ts` with:

```ts
import dotenv from "dotenv";
import { resolve } from "path";

dotenv.config({ path: resolve(process.cwd(), "../../apps/web/.env") });

import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";

import * as schema from "./schema/index.js";
import { jobPosts } from "./schema/job-posts.js";
import { physicians } from "./schema/applications.js";

const sql = neon(process.env.DATABASE_URL!);
const db = drizzle(sql, { schema });

async function seedJobPostsIfEmpty() {
  const existing = await db.select({ id: jobPosts.id }).from(jobPosts).limit(1);
  if (existing.length > 0) {
    console.log("Job posts already seeded, skipping.");
    return;
  }

  await db.insert(jobPosts).values([
    {
      title: "Emergency Medicine Physician",
      specialty: "Emergency Medicine",
      location: "Chicago, IL",
      scheduleType: "full_time",
      compensation: "$350,000 – $420,000 / year",
      startDate: "2026-06-01",
      description:
        "Busy Level I trauma center seeking a board-certified EM physician for full-time coverage.",
      status: "open",
    },
    {
      title: "Locum Hospitalist – Weekend Coverage",
      specialty: "Hospital Medicine",
      location: "Austin, TX",
      scheduleType: "locum",
      compensation: "$175 / hour",
      startDate: "2026-05-01",
      description:
        "Weekend hospitalist coverage needed at a community hospital. 7-on/7-off schedule available.",
      status: "open",
    },
    {
      title: "Part-Time Family Medicine Physician",
      specialty: "Family Medicine",
      location: "Portland, OR",
      scheduleType: "part_time",
      compensation: "$160,000 – $190,000 / year",
      startDate: "2026-07-15",
      description:
        "Join our outpatient clinic for 20 hours per week. Flexible scheduling, no call required.",
      status: "draft",
    },
    {
      title: "Pediatric Intensivist",
      specialty: "Pediatric Critical Care",
      location: "Boston, MA",
      scheduleType: "contract",
      compensation: "$280,000 / year",
      startDate: "2026-04-01",
      description:
        "12-month contract at a top-ranked children's hospital PICU. Possibility of permanent hire.",
      status: "closed",
    },
    {
      title: "Urgent Care NP – Per Diem",
      specialty: "Urgent Care",
      location: "Denver, CO",
      scheduleType: "per_diem",
      compensation: "$85 / hour",
      startDate: "2026-05-15",
      description:
        "Per-diem shifts available at multiple urgent care locations across the metro area.",
      status: "draft",
    },
  ]);
  console.log("Seeded 5 job posts.");
}

async function seedPhysicians() {
  const rows = [
    { name: "Alice Kim", specialty: "Cardiology", location: "Boston, MA" },
    { name: "Ben Alvarez", specialty: "Emergency Medicine", location: "Chicago, IL" },
    { name: "Chidinma Okafor", specialty: "Hospital Medicine", location: "Austin, TX" },
    { name: "Daniel Chen", specialty: "Family Medicine", location: "Portland, OR" },
    { name: "Elena Rossi", specialty: "Pediatric Critical Care", location: "Boston, MA" },
    { name: "Farid Haidari", specialty: "Urgent Care", location: "Denver, CO" },
    { name: "Grace Park", specialty: "Cardiology", location: "Seattle, WA" },
    { name: "Hideo Tanaka", specialty: "Emergency Medicine", location: "Los Angeles, CA" },
    { name: "Iris Johansen", specialty: "Hospital Medicine", location: "Minneapolis, MN" },
    { name: "Julian Abate", specialty: "Family Medicine", location: "Miami, FL" },
  ];

  const inserted = await db
    .insert(physicians)
    .values(rows)
    .onConflictDoNothing({
      target: [physicians.name, physicians.specialty, physicians.location],
    })
    .returning({ id: physicians.id });

  console.log(
    `Seeded ${inserted.length} new physicians (${rows.length - inserted.length} already existed).`,
  );
}

await seedJobPostsIfEmpty();
await seedPhysicians();
```

- [ ] **Step 6.3: Run the seed**

Run: `pnpm --filter @dokera/db db:seed`
Expected: Two lines of output. On a fresh DB: "Seeded 5 job posts." and "Seeded 10 new physicians (0 already existed)." On a re-run: "Job posts already seeded, skipping." and "Seeded 0 new physicians (10 already existed)."

- [ ] **Step 6.4: Commit**

```bash
git add packages/db/src/seed.ts packages/db/package.json pnpm-lock.yaml
git commit -m "feat(db): seed physicians idempotently, add db:seed script"
```

---

## Task 7: Add shadcn primitives (sheet, popover, command)

**Files:**
- Create: `packages/ui/src/components/sheet.tsx`
- Create: `packages/ui/src/components/popover.tsx`
- Create: `packages/ui/src/components/command.tsx`

- [ ] **Step 7.1: Add `sheet` via the shadcn CLI**

Run from the repo root:
```bash
pnpm --filter @dokera/ui exec shadcn@latest add sheet
```
Expected: Creates `packages/ui/src/components/sheet.tsx`, installs any needed Base UI deps into `@dokera/ui` (or no-ops if already present). No errors.

- [ ] **Step 7.2: Add `popover`**

Run:
```bash
pnpm --filter @dokera/ui exec shadcn@latest add popover
```
Expected: Creates `packages/ui/src/components/popover.tsx`.

- [ ] **Step 7.3: Add `command`**

Run:
```bash
pnpm --filter @dokera/ui exec shadcn@latest add command
```
Expected: Creates `packages/ui/src/components/command.tsx`.

- [ ] **Step 7.4: Verify build**

Run: `pnpm --filter @dokera/ui check-types`
Expected: No TypeScript errors.

- [ ] **Step 7.5: Commit**

```bash
git add packages/ui/src/components/sheet.tsx packages/ui/src/components/popover.tsx packages/ui/src/components/command.tsx packages/ui/package.json pnpm-lock.yaml
git commit -m "feat(ui): add sheet, popover, command primitives"
```

---

## Task 8: Persona context + switcher + banner + picker

**Files:**
- Create: `apps/web/src/components/persona/persona-context.tsx`
- Create: `apps/web/src/components/persona/persona-picker-dialog.tsx`
- Create: `apps/web/src/components/persona/persona-switcher.tsx`
- Create: `apps/web/src/components/persona/persona-banner.tsx`
- Modify: `apps/web/src/routes/__root.tsx`

- [ ] **Step 8.1: Create the persona context**

Create `apps/web/src/components/persona/persona-context.tsx`:

```tsx
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type Persona =
  | { kind: "admin" }
  | { kind: "physician"; physicianId: string; physicianName: string };

const STORAGE_KEY = "dokera.persona";
const ADMIN: Persona = { kind: "admin" };

type PersonaContextValue = {
  persona: Persona;
  setPersona: (next: Persona) => void;
  ready: boolean;
};

const PersonaContext = createContext<PersonaContextValue | null>(null);

function readFromStorage(): Persona {
  if (typeof window === "undefined") return ADMIN;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return ADMIN;
    const parsed = JSON.parse(raw) as Persona;
    if (parsed.kind === "admin") return ADMIN;
    if (
      parsed.kind === "physician" &&
      typeof parsed.physicianId === "string" &&
      typeof parsed.physicianName === "string"
    ) {
      return parsed;
    }
    return ADMIN;
  } catch {
    return ADMIN;
  }
}

export function PersonaProvider({ children }: { children: ReactNode }) {
  const [persona, setPersonaState] = useState<Persona>(ADMIN);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setPersonaState(readFromStorage());
    setReady(true);
  }, []);

  const setPersona = useCallback((next: Persona) => {
    setPersonaState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore write failures (private mode, quota, etc.)
    }
  }, []);

  const value = useMemo(() => ({ persona, setPersona, ready }), [persona, setPersona, ready]);

  return <PersonaContext.Provider value={value}>{children}</PersonaContext.Provider>;
}

export function usePersona() {
  const ctx = useContext(PersonaContext);
  if (!ctx) throw new Error("usePersona must be used inside <PersonaProvider>");
  return ctx;
}
```

- [ ] **Step 8.2: Create the picker dialog**

Create `apps/web/src/components/persona/persona-picker-dialog.tsx`:

```tsx
import { Button } from "@dokera/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@dokera/ui/components/dialog";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { orpc } from "@/utils/orpc";

import { usePersona, type Persona } from "./persona-context";

export function PersonaPickerDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (next: boolean) => void;
}) {
  const { setPersona } = usePersona();
  const { data: physicians = [], isLoading } = useQuery({
    ...orpc.physicians.list.queryOptions(),
    enabled: open,
  });
  const [selected, setSelected] = useState<string | null>(null);

  function confirm() {
    if (!selected) return;
    const p = physicians.find((x) => x.id === selected);
    if (!p) return;
    const next: Persona = {
      kind: "physician",
      physicianId: p.id,
      physicianName: p.name,
    };
    setPersona(next);
    setSelected(null);
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>View as physician</DialogTitle>
          <DialogDescription>
            Pick a seeded physician to preview the app from their side.
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[320px] overflow-auto rounded-md border border-border">
          {isLoading ? (
            <div className="p-4 text-sm text-muted-foreground">Loading…</div>
          ) : physicians.length === 0 ? (
            <div className="p-4 text-sm text-muted-foreground">
              No physicians seeded. Run `pnpm --filter @dokera/db db:seed`.
            </div>
          ) : (
            <ul>
              {physicians.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => setSelected(p.id)}
                    className={
                      "block w-full border-b border-border px-3 py-2 text-left text-sm last:border-b-0 hover:bg-muted " +
                      (selected === p.id ? "bg-muted" : "")
                    }
                  >
                    <div className="font-medium text-foreground">{p.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {p.specialty} · {p.location}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button disabled={!selected} onClick={confirm}>
            View as physician
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
```

- [ ] **Step 8.3: Create the switcher**

Create `apps/web/src/components/persona/persona-switcher.tsx`:

```tsx
import { Button } from "@dokera/ui/components/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@dokera/ui/components/popover";
import { UserRound, Stethoscope } from "lucide-react";
import { useState } from "react";

import { usePersona } from "./persona-context";
import { PersonaPickerDialog } from "./persona-picker-dialog";

export function PersonaSwitcher() {
  const { persona, setPersona, ready } = usePersona();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [popoverOpen, setPopoverOpen] = useState(false);

  if (!ready) return null;

  const label =
    persona.kind === "admin"
      ? "Admin"
      : `Dr. ${persona.physicianName.split(" ")[0]}`;
  const Icon = persona.kind === "admin" ? UserRound : Stethoscope;

  return (
    <>
      <div className="fixed bottom-5 right-5 z-50">
        <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
          <PopoverTrigger
            render={
              <Button variant="outline" className="shadow-md">
                <Icon className="size-4" />
                <span className="text-xs font-medium">{label}</span>
              </Button>
            }
          />
          <PopoverContent align="end" className="w-56 p-1">
            <button
              type="button"
              className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-muted"
              onClick={() => {
                setPersona({ kind: "admin" });
                setPopoverOpen(false);
              }}
            >
              <UserRound className="size-4" /> View as Admin
            </button>
            <button
              type="button"
              className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-muted"
              onClick={() => {
                setPopoverOpen(false);
                setPickerOpen(true);
              }}
            >
              <Stethoscope className="size-4" /> View as Physician…
            </button>
          </PopoverContent>
        </Popover>
      </div>

      <PersonaPickerDialog open={pickerOpen} onOpenChange={setPickerOpen} />
    </>
  );
}
```

- [ ] **Step 8.4: Create the banner**

Create `apps/web/src/components/persona/persona-banner.tsx`:

```tsx
import { useState } from "react";

import { usePersona } from "./persona-context";
import { PersonaPickerDialog } from "./persona-picker-dialog";

export function PersonaBanner() {
  const { persona, setPersona } = usePersona();
  const [pickerOpen, setPickerOpen] = useState(false);

  if (persona.kind !== "physician") return null;

  return (
    <>
      <div className="flex items-center justify-between bg-primary/10 px-7 py-2 text-xs text-foreground">
        <span>
          Viewing as <strong>Dr. {persona.physicianName}</strong> — Physician preview mode
        </span>
        <div className="flex items-center gap-3">
          <button
            type="button"
            className="underline underline-offset-2 hover:no-underline"
            onClick={() => setPickerOpen(true)}
          >
            Switch physician
          </button>
          <button
            type="button"
            className="underline underline-offset-2 hover:no-underline"
            onClick={() => setPersona({ kind: "admin" })}
          >
            Return to Admin
          </button>
        </div>
      </div>

      <PersonaPickerDialog open={pickerOpen} onOpenChange={setPickerOpen} />
    </>
  );
}
```

- [ ] **Step 8.5: Mount provider, banner, and switcher at the root**

Replace `apps/web/src/routes/__root.tsx` with:

```tsx
import { Toaster } from "@dokera/ui/components/sonner";
import type { QueryClient } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { HeadContent, Outlet, Scripts, createRootRouteWithContext } from "@tanstack/react-router";
import { TanStackRouterDevtools } from "@tanstack/react-router-devtools";

import type { orpc } from "@/utils/orpc";

import Header from "../components/header";
import { PersonaProvider } from "../components/persona/persona-context";
import { PersonaBanner } from "../components/persona/persona-banner";
import { PersonaSwitcher } from "../components/persona/persona-switcher";

import appCss from "../index.css?url";
export interface RouterAppContext {
  orpc: typeof orpc;
  queryClient: QueryClient;
}

export const Route = createRootRouteWithContext<RouterAppContext>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "My App" },
    ],
    links: [{ rel: "stylesheet", href: appCss }],
  }),

  component: RootDocument,
});

function RootDocument() {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <PersonaProvider>
          <div className="grid h-svh grid-rows-[auto_auto_1fr]">
            <Header />
            <PersonaBanner />
            <Outlet />
          </div>
          <PersonaSwitcher />
        </PersonaProvider>
        <Toaster richColors />
        <TanStackRouterDevtools position="bottom-left" />
        <ReactQueryDevtools position="bottom" buttonPosition="bottom-right" />
        <Scripts />
      </body>
    </html>
  );
}
```

- [ ] **Step 8.6: Smoke-test**

Run: `pnpm --filter web dev`
Expected: Dev server starts. Open `http://localhost:3000`, sign in as an admin. Bottom-right shows an "Admin" pill. Clicking it opens a popover with two options. Clicking "View as Physician…" opens the picker dialog populated with the seeded physicians. Selecting one and confirming switches the pill to "Dr. {first-name}" and renders the banner at the top of the page. Reloading the page keeps the selected persona. Clicking "Return to Admin" in the banner clears the persona.

- [ ] **Step 8.7: Commit**

```bash
git add apps/web/src/components/persona apps/web/src/routes/__root.tsx
git commit -m "feat(web): add persona switcher, picker dialog, and banner"
```

---

## Task 9: Application status pill and status control

**Files:**
- Create: `apps/web/src/components/applications/application-status-pill.tsx`
- Create: `apps/web/src/components/applications/application-status-control.tsx`

- [ ] **Step 9.1: Create the status pill**

Create `apps/web/src/components/applications/application-status-pill.tsx`:

```tsx
import { Badge } from "@dokera/ui/components/badge";
import { cn } from "@dokera/ui/lib/utils";

export type ApplicationStatus = "applied" | "shortlisted" | "rejected";

const STYLES: Record<ApplicationStatus, string> = {
  applied: "border-sky-300 bg-sky-50 text-sky-700",
  shortlisted: "border-violet-300 bg-violet-50 text-violet-700",
  rejected: "border-rose-300 bg-rose-50 text-rose-700",
};

const DOT: Record<ApplicationStatus, string> = {
  applied: "bg-sky-500 shadow-[0_0_0_3px_rgba(14,165,233,0.18)]",
  shortlisted: "bg-violet-500 shadow-[0_0_0_3px_rgba(139,92,246,0.18)]",
  rejected: "bg-rose-500 shadow-[0_0_0_3px_rgba(244,63,94,0.18)]",
};

const LABEL: Record<ApplicationStatus, string> = {
  applied: "Applied",
  shortlisted: "Shortlisted",
  rejected: "Rejected",
};

export function ApplicationStatusPill({
  status,
  className,
}: {
  status: ApplicationStatus;
  className?: string;
}) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-wider uppercase",
        STYLES[status],
        className,
      )}
    >
      <span className={cn("size-1.5 rounded-full", DOT[status])} />
      {LABEL[status]}
    </Badge>
  );
}
```

- [ ] **Step 9.2: Create the status control**

Create `apps/web/src/components/applications/application-status-control.tsx`:

```tsx
import { ToggleGroup, ToggleGroupItem } from "@dokera/ui/components/toggle-group";
import { cn } from "@dokera/ui/lib/utils";

import type { ApplicationStatus } from "./application-status-pill";

const STATUSES: ApplicationStatus[] = ["applied", "shortlisted", "rejected"];

const LABEL: Record<ApplicationStatus, string> = {
  applied: "Applied",
  shortlisted: "Shortlisted",
  rejected: "Rejected",
};

const ITEM_CLASSES =
  "h-8 min-w-24 rounded-none px-3 text-[11px] font-medium transition-colors " +
  "text-muted-foreground hover:bg-transparent hover:text-foreground " +
  "aria-pressed:bg-primary aria-pressed:text-primary-foreground " +
  "aria-pressed:hover:bg-primary aria-pressed:hover:text-primary-foreground";

export function ApplicationStatusControl({
  value,
  onChange,
  disabled,
}: {
  value: ApplicationStatus;
  onChange: (next: ApplicationStatus) => void;
  disabled?: boolean;
}) {
  return (
    <ToggleGroup
      value={[value]}
      onValueChange={(v) => {
        const next = v[0];
        if (!next) return;
        onChange(next as ApplicationStatus);
      }}
      className={cn(
        "inline-flex overflow-hidden rounded-md border border-border bg-muted p-0",
        disabled && "pointer-events-none opacity-60",
      )}
    >
      {STATUSES.map((status, i) => (
        <ToggleGroupItem
          key={status}
          value={status}
          aria-label={LABEL[status]}
          className={cn(ITEM_CLASSES, i > 0 && "border-l border-border")}
        >
          {LABEL[status]}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
```

- [ ] **Step 9.3: Commit**

```bash
git add apps/web/src/components/applications/application-status-pill.tsx apps/web/src/components/applications/application-status-control.tsx
git commit -m "feat(web): add application status pill and status control"
```

---

## Task 10: Apply dialog (physician)

**Files:**
- Create: `apps/web/src/components/applications/apply-dialog.tsx`

- [ ] **Step 10.1: Create the apply dialog**

Create `apps/web/src/components/applications/apply-dialog.tsx`:

```tsx
import { Button } from "@dokera/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@dokera/ui/components/dialog";
import { Input } from "@dokera/ui/components/input";
import { Label } from "@dokera/ui/components/label";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { orpc } from "@/utils/orpc";

export function ApplyDialog({
  open,
  onOpenChange,
  jobPostId,
  jobTitle,
  physicianId,
}: {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  jobPostId: string;
  jobTitle: string;
  physicianId: string;
}) {
  const qc = useQueryClient();
  const [availabilityDate, setAvailabilityDate] = useState("");

  const create = useMutation(
    orpc.applications.create.mutationOptions({
      onSuccess: async () => {
        toast.success("Application submitted");
        await Promise.all([
          qc.invalidateQueries({
            queryKey: orpc.jobPosts.list.queryKey({ input: { physicianId } }),
          }),
          qc.invalidateQueries({
            queryKey: orpc.jobPosts.getById.queryKey({
              input: { id: jobPostId, physicianId },
            }),
          }),
          qc.invalidateQueries({
            queryKey: orpc.applications.listForJob.queryKey({
              input: { jobPostId },
            }),
          }),
        ]);
        onOpenChange(false);
        setAvailabilityDate("");
      },
      onError: (err: unknown) => {
        const message = (err as { message?: string })?.message ?? "Apply failed";
        toast.error(message);
      },
    }),
  );

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!availabilityDate) return;
    create.mutate({
      jobPostId,
      physicianId,
      availabilityDate,
      status: "applied",
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <form onSubmit={submit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>Apply to “{jobTitle}”</DialogTitle>
            <DialogDescription>
              Confirm the date you could start in this role.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-2">
            <Label htmlFor="availability-date">Availability date</Label>
            <Input
              id="availability-date"
              type="date"
              value={availabilityDate}
              onChange={(e) => setAvailabilityDate(e.target.value)}
              required
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={!availabilityDate || create.isPending}>
              {create.isPending ? "Submitting…" : "Submit application"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
```

- [ ] **Step 10.2: Commit**

```bash
git add apps/web/src/components/applications/apply-dialog.tsx
git commit -m "feat(web): add physician Apply dialog"
```

---

## Task 11: Applicants table with inline status control

**Files:**
- Create: `apps/web/src/components/applications/applicants-table.tsx`

- [ ] **Step 11.1: Create the table**

Create `apps/web/src/components/applications/applicants-table.tsx`:

```tsx
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@dokera/ui/components/table";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react";
import { toast } from "sonner";

import { orpc } from "@/utils/orpc";

import {
  ApplicationStatusControl,
} from "./application-status-control";
import type { ApplicationStatus } from "./application-status-pill";

type Row = {
  id: string;
  availabilityDate: string;
  status: ApplicationStatus;
  createdAt: string | Date;
  physician: { id: string; name: string; specialty: string; location: string };
};

export function ApplicantsTable({
  rows,
  jobPostId,
  onRowOpen,
}: {
  rows: Row[];
  jobPostId: string;
  onRowOpen: (id: string) => void;
}) {
  const qc = useQueryClient();

  const updateStatus = useMutation(
    orpc.applications.updateStatus.mutationOptions({
      onSuccess: async () => {
        toast.success("Status updated");
        await qc.invalidateQueries({
          queryKey: orpc.applications.listForJob.queryKey({
            input: { jobPostId },
          }),
        });
      },
      onError: (err: unknown) => {
        const message = (err as { message?: string })?.message ?? "Status change failed";
        toast.error(message);
      },
    }),
  );

  if (rows.length === 0) {
    return (
      <div className="rounded-md border border-border bg-card p-8 text-center text-sm text-muted-foreground">
        No applicants yet.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-md border border-border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Specialty</TableHead>
            <TableHead>Location</TableHead>
            <TableHead>Availability</TableHead>
            <TableHead>Status</TableHead>
            <TableHead aria-label="open" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r.id}>
              <TableCell>
                <button
                  type="button"
                  className="block text-left"
                  onClick={() => onRowOpen(r.id)}
                >
                  <div className="font-semibold text-foreground">
                    {r.physician.name}
                  </div>
                  <div className="font-mono text-xs text-muted-foreground">
                    Applied {new Date(r.createdAt).toISOString().slice(0, 10)}
                  </div>
                </button>
              </TableCell>
              <TableCell>{r.physician.specialty}</TableCell>
              <TableCell>{r.physician.location}</TableCell>
              <TableCell className="font-mono text-xs text-muted-foreground">
                {r.availabilityDate}
              </TableCell>
              <TableCell>
                <ApplicationStatusControl
                  value={r.status}
                  disabled={updateStatus.isPending}
                  onChange={(next) => updateStatus.mutate({ id: r.id, status: next })}
                />
              </TableCell>
              <TableCell className="text-muted-foreground">
                <button type="button" onClick={() => onRowOpen(r.id)}>
                  <ChevronRight className="size-4" />
                </button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
```

- [ ] **Step 11.2: Commit**

```bash
git add apps/web/src/components/applications/applicants-table.tsx
git commit -m "feat(web): add applicants table with inline status control"
```

---

## Task 12: Applicant side-sheet detail

**Files:**
- Create: `apps/web/src/components/applications/applicant-sheet.tsx`

- [ ] **Step 12.1: Create the sheet**

Create `apps/web/src/components/applications/applicant-sheet.tsx`:

```tsx
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@dokera/ui/components/sheet";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { orpc } from "@/utils/orpc";

import {
  ApplicationStatusControl,
} from "./application-status-control";

export function ApplicantSheet({
  applicationId,
  jobPostId,
  open,
  onOpenChange,
}: {
  applicationId: string | null;
  jobPostId: string;
  open: boolean;
  onOpenChange: (next: boolean) => void;
}) {
  const qc = useQueryClient();

  const { data: app } = useQuery({
    ...orpc.applications.getById.queryOptions({
      input: { id: applicationId ?? "" },
    }),
    enabled: Boolean(applicationId) && open,
  });

  const updateStatus = useMutation(
    orpc.applications.updateStatus.mutationOptions({
      onSuccess: async () => {
        toast.success("Status updated");
        await Promise.all([
          qc.invalidateQueries({
            queryKey: orpc.applications.listForJob.queryKey({
              input: { jobPostId },
            }),
          }),
          applicationId
            ? qc.invalidateQueries({
                queryKey: orpc.applications.getById.queryKey({
                  input: { id: applicationId },
                }),
              })
            : Promise.resolve(),
        ]);
      },
      onError: (err: unknown) => {
        const message = (err as { message?: string })?.message ?? "Status change failed";
        toast.error(message);
      },
    }),
  );

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-[420px] sm:w-[480px]">
        <SheetHeader>
          <SheetTitle>{app?.physician.name ?? "Applicant"}</SheetTitle>
          <SheetDescription className="font-mono text-xs">
            {app ? `Application · ${app.id.slice(0, 8)}` : ""}
          </SheetDescription>
        </SheetHeader>

        {app ? (
          <div className="mt-5 flex flex-col gap-5 px-4">
            <div className="grid grid-cols-2 overflow-hidden rounded-md border border-border">
              <Fact k="Specialty" v={app.physician.specialty} />
              <Fact k="Location" v={app.physician.location} />
              <Fact k="Availability" v={app.availabilityDate} mono />
              <Fact
                k="Created"
                v={new Date(app.createdAt).toISOString().slice(0, 10)}
                mono
              />
            </div>

            <div>
              <div className="mb-2 text-[11px] uppercase tracking-wider text-muted-foreground">
                Status
              </div>
              <ApplicationStatusControl
                value={app.status}
                disabled={updateStatus.isPending}
                onChange={(next) =>
                  updateStatus.mutate({ id: app.id, status: next })
                }
              />
            </div>
          </div>
        ) : (
          <div className="mt-5 px-4 text-sm text-muted-foreground">Loading…</div>
        )}
      </SheetContent>
    </Sheet>
  );
}

function Fact({ k, v, mono }: { k: string; v: string; mono?: boolean }) {
  return (
    <div className="border border-border bg-card p-3">
      <div className="mb-1 text-[11px] uppercase tracking-wider text-muted-foreground">
        {k}
      </div>
      <div className={mono ? "font-mono text-sm" : "text-sm font-medium"}>{v}</div>
    </div>
  );
}
```

- [ ] **Step 12.2: Commit**

```bash
git add apps/web/src/components/applications/applicant-sheet.tsx
git commit -m "feat(web): add applicant side-sheet detail"
```

---

## Task 13: Shortlist dialog (admin)

**Files:**
- Create: `apps/web/src/components/applications/shortlist-dialog.tsx`

- [ ] **Step 13.1: Create the dialog**

Create `apps/web/src/components/applications/shortlist-dialog.tsx`:

```tsx
import { Button } from "@dokera/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@dokera/ui/components/dialog";
import { Input } from "@dokera/ui/components/input";
import { Label } from "@dokera/ui/components/label";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { orpc } from "@/utils/orpc";

export function ShortlistDialog({
  open,
  onOpenChange,
  jobPostId,
}: {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  jobPostId: string;
}) {
  const qc = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [availabilityDate, setAvailabilityDate] = useState("");

  const { data: physicians = [] } = useQuery({
    ...orpc.physicians.list.queryOptions(),
    enabled: open,
  });

  const { data: applicants = [] } = useQuery({
    ...orpc.applications.listForJob.queryOptions({ input: { jobPostId } }),
    enabled: open,
  });

  const availablePhysicians = useMemo(() => {
    const appliedIds = new Set(applicants.map((a) => a.physicianId));
    return physicians.filter((p) => !appliedIds.has(p.id));
  }, [physicians, applicants]);

  const create = useMutation(
    orpc.applications.create.mutationOptions({
      onSuccess: async () => {
        toast.success("Physician shortlisted");
        await qc.invalidateQueries({
          queryKey: orpc.applications.listForJob.queryKey({
            input: { jobPostId },
          }),
        });
        setSelectedId(null);
        setAvailabilityDate("");
        onOpenChange(false);
      },
      onError: (err: unknown) => {
        const message = (err as { message?: string })?.message ?? "Shortlist failed";
        toast.error(message);
      },
    }),
  );

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedId || !availabilityDate) return;
    create.mutate({
      jobPostId,
      physicianId: selectedId,
      availabilityDate,
      status: "shortlisted",
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <form onSubmit={submit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>Shortlist a physician</DialogTitle>
            <DialogDescription>
              Pick a physician and an availability date. The application is created with status "Shortlisted".
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-2">
            <Label>Physician</Label>
            <div className="max-h-[260px] overflow-auto rounded-md border border-border">
              {availablePhysicians.length === 0 ? (
                <div className="p-4 text-sm text-muted-foreground">
                  All seeded physicians have already applied to this job.
                </div>
              ) : (
                <ul>
                  {availablePhysicians.map((p) => (
                    <li key={p.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(p.id)}
                        className={
                          "block w-full border-b border-border px-3 py-2 text-left text-sm last:border-b-0 hover:bg-muted " +
                          (selectedId === p.id ? "bg-muted" : "")
                        }
                      >
                        <div className="font-medium text-foreground">{p.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {p.specialty} · {p.location}
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="shortlist-availability">Availability date</Label>
            <Input
              id="shortlist-availability"
              type="date"
              value={availabilityDate}
              onChange={(e) => setAvailabilityDate(e.target.value)}
              required
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={!selectedId || !availabilityDate || create.isPending}
            >
              {create.isPending ? "Shortlisting…" : "Shortlist physician"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
```

- [ ] **Step 13.2: Commit**

```bash
git add apps/web/src/components/applications/shortlist-dialog.tsx
git commit -m "feat(web): add admin shortlist-physician dialog"
```

---

## Task 14: Persona-aware `/jobs` list

**Files:**
- Modify: `apps/web/src/components/job-posts/job-posts-table.tsx`
- Modify: `apps/web/src/routes/jobs/index.tsx`

- [ ] **Step 14.1: Extend the jobs table with an optional application cell**

Replace `apps/web/src/components/job-posts/job-posts-table.tsx` with:

```tsx
import { Button } from "@dokera/ui/components/button";
import { Input } from "@dokera/ui/components/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@dokera/ui/components/table";
import { cn } from "@dokera/ui/lib/utils";
import { Link } from "@tanstack/react-router";
import { ChevronRight, Search } from "lucide-react";
import { useMemo, useState } from "react";

import { ApplicationStatusPill, type ApplicationStatus } from "@/components/applications/application-status-pill";

import { StatusPill, type JobPostStatus } from "./status-pill";

type Row = {
  id: string;
  title: string;
  specialty: string;
  location: string;
  scheduleType: string | null;
  startDate: string | null;
  status: JobPostStatus;
  createdAt: string | Date;
  application?: {
    id: string;
    status: ApplicationStatus;
    availabilityDate: string;
  } | null;
};

const STATUSES: Array<"all" | JobPostStatus> = ["all", "draft", "open", "closed"];

const SCHEDULE_LABEL: Record<string, string> = {
  full_time: "Full-time",
  part_time: "Part-time",
  locum: "Locum",
  contract: "Contract",
  per_diem: "Per diem",
};

export function JobPostsTable({
  rows,
  mode = "admin",
  onApply,
}: {
  rows: Row[];
  mode?: "admin" | "physician";
  onApply?: (row: Row) => void;
}) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<(typeof STATUSES)[number]>("all");

  const counts = useMemo(() => {
    const c = { all: rows.length, draft: 0, open: 0, closed: 0 } as Record<
      (typeof STATUSES)[number],
      number
    >;
    for (const r of rows) c[r.status] += 1;
    return c;
  }, [rows]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (status !== "all" && r.status !== status) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.specialty.toLowerCase().includes(q) ||
        r.location.toLowerCase().includes(q)
      );
    });
  }, [rows, query, status]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card p-3">
        <div className="flex flex-1 items-center gap-2 rounded-md border border-border bg-background px-3 py-1.5">
          <Search className="size-4 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search title, specialty, or location…"
            className="h-6 border-0 bg-transparent p-0 shadow-none focus-visible:ring-0"
          />
        </div>
        <div className="flex gap-1 rounded-md border border-border bg-background p-0.5">
          {STATUSES.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatus(s)}
              className={cn(
                "flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium text-muted-foreground hover:text-foreground",
                status === s && "bg-muted text-foreground",
              )}
            >
              <span className="capitalize">{s}</span>
              <span className="font-mono text-[11px] text-muted-foreground">
                {counts[s]}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Title</TableHead>
              <TableHead>Specialty</TableHead>
              <TableHead>Location</TableHead>
              <TableHead>Schedule</TableHead>
              <TableHead>Start</TableHead>
              <TableHead>Status</TableHead>
              {mode === "physician" ? <TableHead>Application</TableHead> : null}
              <TableHead aria-label="open" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={mode === "physician" ? 8 : 7}
                  className="py-12 text-center text-sm text-muted-foreground"
                >
                  {rows.length === 0
                    ? "No job posts available."
                    : "No job posts match this filter."}
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((r) => (
                <TableRow key={r.id} className="hover:bg-muted">
                  <TableCell>
                    <Link to="/jobs/$id" params={{ id: r.id }} className="block">
                      <div className="font-semibold text-foreground">{r.title}</div>
                      <div className="font-mono text-xs text-muted-foreground">
                        {new Date(r.createdAt).toISOString().slice(0, 10)}
                      </div>
                    </Link>
                  </TableCell>
                  <TableCell>{r.specialty}</TableCell>
                  <TableCell>{r.location}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {r.scheduleType ? SCHEDULE_LABEL[r.scheduleType] : "—"}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {r.startDate ?? "—"}
                  </TableCell>
                  <TableCell>
                    <StatusPill status={r.status} />
                  </TableCell>
                  {mode === "physician" ? (
                    <TableCell>
                      {r.application ? (
                        <ApplicationStatusPill status={r.application.status} />
                      ) : r.status === "open" ? (
                        <Button
                          size="sm"
                          onClick={(e) => {
                            e.preventDefault();
                            onApply?.(r);
                          }}
                        >
                          Apply
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          {r.status === "closed" ? "Closed" : "Draft"}
                        </span>
                      )}
                    </TableCell>
                  ) : null}
                  <TableCell className="text-muted-foreground">
                    <Link to="/jobs/$id" params={{ id: r.id }}>
                      <ChevronRight className="size-4" />
                    </Link>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
```

- [ ] **Step 14.2: Branch the list route on persona**

Replace `apps/web/src/routes/jobs/index.tsx` with:

```tsx
import { Button } from "@dokera/ui/components/button";
import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute, redirect } from "@tanstack/react-router";
import { FileText, Plus } from "lucide-react";
import { useState } from "react";

import { ApplyDialog } from "@/components/applications/apply-dialog";
import { EmptyState } from "@/components/job-posts/empty-state";
import { JobPostsTable } from "@/components/job-posts/job-posts-table";
import { usePersona } from "@/components/persona/persona-context";
import { getUser } from "@/functions/get-user";
import { orpc } from "@/utils/orpc";

export const Route = createFileRoute("/jobs/")({
  component: JobsListPage,
  beforeLoad: async () => {
    const session = await getUser();
    return { session };
  },
  loader: async ({ context }) => {
    if (!context.session) {
      throw redirect({ to: "/login" });
    }
  },
});

function JobsListPage() {
  const { persona } = usePersona();
  const physicianId = persona.kind === "physician" ? persona.physicianId : undefined;

  const { data: jobs = [], isLoading } = useQuery(
    orpc.jobPosts.list.queryOptions({
      input: physicianId ? { physicianId } : undefined,
    }),
  );

  const [applyTarget, setApplyTarget] = useState<{ id: string; title: string } | null>(null);

  return (
    <div className="mx-auto w-full max-w-[1180px] px-7 py-7">
      <div className="mb-6 flex items-end justify-between gap-5">
        <div>
          <p className="font-mono text-xs tracking-wide text-muted-foreground">
            dokera / jobs
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Job Posts
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {persona.kind === "admin"
              ? "Create and manage hospital job postings."
              : "Browse open roles and submit your application."}
          </p>
        </div>
        {persona.kind === "admin" ? (
          <Link to="/jobs/new">
            <Button>
              <Plus className="size-4" /> New job post
            </Button>
          </Link>
        ) : null}
      </div>

      {isLoading ? (
        <div className="rounded-lg border border-border bg-card p-8 text-sm text-muted-foreground">
          Loading…
        </div>
      ) : jobs.length === 0 ? (
        <div className="rounded-lg border border-border bg-card">
          <EmptyState
            icon={<FileText className="size-5" />}
            title={persona.kind === "admin" ? "No job posts available" : "No openings yet"}
            description={
              persona.kind === "admin"
                ? "Create your first job post to get started."
                : "Check back later for new opportunities."
            }
            action={
              persona.kind === "admin" ? (
                <Link to="/jobs/new">
                  <Button>
                    <Plus className="size-4" /> Create job post
                  </Button>
                </Link>
              ) : undefined
            }
          />
        </div>
      ) : (
        <JobPostsTable
          rows={jobs}
          mode={persona.kind === "admin" ? "admin" : "physician"}
          onApply={(row) => setApplyTarget({ id: row.id, title: row.title })}
        />
      )}

      {persona.kind === "physician" && applyTarget ? (
        <ApplyDialog
          open
          onOpenChange={(next) => {
            if (!next) setApplyTarget(null);
          }}
          jobPostId={applyTarget.id}
          jobTitle={applyTarget.title}
          physicianId={persona.physicianId}
        />
      ) : null}
    </div>
  );
}
```

- [ ] **Step 14.3: Smoke-test the list route**

Run (if not already running): `pnpm --filter web dev`
Expected on `http://localhost:3000/jobs`:
- Admin mode — page looks unchanged from before.
- Physician mode — no "New job post" button; each row has a new Application cell showing either "Apply" (only on `open` jobs), a muted "Closed" / "Draft" label, or the physician's status pill. Clicking Apply opens the availability dialog. Submitting creates an application and the cell flips to an "Applied" pill without a page refresh. A second apply attempt is impossible because the button is gone; hitting the endpoint directly (via devtools) produces an `ALREADY_APPLIED` error toast.

- [ ] **Step 14.4: Commit**

```bash
git add apps/web/src/components/job-posts/job-posts-table.tsx apps/web/src/routes/jobs/index.tsx
git commit -m "feat(web): persona-aware /jobs list with apply affordance"
```

---

## Task 15: Persona-aware `/jobs/$id` detail with tabs

**Files:**
- Modify: `apps/web/src/routes/jobs/$id.tsx`

- [ ] **Step 15.1: Rework the detail route**

Replace `apps/web/src/routes/jobs/$id.tsx` with:

```tsx
import { Button } from "@dokera/ui/components/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@dokera/ui/components/tabs";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { Pencil, Trash2, UserPlus } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { ApplicantSheet } from "@/components/applications/applicant-sheet";
import { ApplicantsTable } from "@/components/applications/applicants-table";
import { ApplicationStatusPill } from "@/components/applications/application-status-pill";
import { ApplyDialog } from "@/components/applications/apply-dialog";
import { ShortlistDialog } from "@/components/applications/shortlist-dialog";
import { JobPostForm } from "@/components/job-posts/job-post-form";
import { StatusControl } from "@/components/job-posts/status-control";
import { StatusPill } from "@/components/job-posts/status-pill";
import { usePersona } from "@/components/persona/persona-context";
import { getUser } from "@/functions/get-user";
import { orpc } from "@/utils/orpc";

import { canOpen, missingRequired } from "@dokera/api/routers/job-posts/job-posts.utils";

export const Route = createFileRoute("/jobs/$id")({
  component: JobDetailPage,
  beforeLoad: async () => {
    const session = await getUser();
    return { session };
  },
  loader: async ({ context }) => {
    if (!context.session) {
      throw redirect({ to: "/login" });
    }
  },
});

const SCHEDULE_LABEL: Record<string, string> = {
  full_time: "Full-time",
  part_time: "Part-time",
  locum: "Locum",
  contract: "Contract",
  per_diem: "Per diem",
};

function JobDetailPage() {
  const { id } = Route.useParams();
  const { persona } = usePersona();
  const physicianId = persona.kind === "physician" ? persona.physicianId : undefined;

  const qc = useQueryClient();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [tab, setTab] = useState<"details" | "applicants">("details");
  const [shortlistOpen, setShortlistOpen] = useState(false);
  const [applyOpen, setApplyOpen] = useState(false);
  const [sheetAppId, setSheetAppId] = useState<string | null>(null);
  const [serverError, setServerError] = useState<
    { message: string; missing?: string[] } | null
  >(null);

  const { data: job, isLoading } = useQuery(
    orpc.jobPosts.getById.queryOptions({
      input: physicianId ? { id, physicianId } : { id },
    }),
  );

  const { data: applicants = [] } = useQuery({
    ...orpc.applications.listForJob.queryOptions({ input: { jobPostId: id } }),
    enabled: persona.kind === "admin",
  });

  const updateStatus = useMutation(
    orpc.jobPosts.updateStatus.mutationOptions({
      onSuccess: async () => {
        toast.success("Status updated");
        await qc.invalidateQueries({
          queryKey: orpc.jobPosts.getById.queryKey({
            input: physicianId ? { id, physicianId } : { id },
          }),
        });
        await qc.invalidateQueries({ queryKey: orpc.jobPosts.list.queryKey() });
      },
      onError: (err: unknown) => {
        const data = (err as { data?: { missing?: string[] } })?.data;
        const message = (err as { message?: string })?.message ?? "Status change failed";
        setServerError({ message, missing: data?.missing });
        toast.error(message);
      },
    }),
  );

  const update = useMutation(
    orpc.jobPosts.update.mutationOptions({
      onSuccess: async () => {
        toast.success("Saved");
        setEditing(false);
        await qc.invalidateQueries({
          queryKey: orpc.jobPosts.getById.queryKey({
            input: physicianId ? { id, physicianId } : { id },
          }),
        });
        await qc.invalidateQueries({ queryKey: orpc.jobPosts.list.queryKey() });
      },
      onError: (err: unknown) => {
        const data = (err as { data?: { missing?: string[] } })?.data;
        const message = (err as { message?: string })?.message ?? "Save failed";
        setServerError({ message, missing: data?.missing });
        toast.error(message);
      },
    }),
  );

  const remove = useMutation(
    orpc.jobPosts.delete.mutationOptions({
      onSuccess: async () => {
        toast.success("Deleted");
        await qc.invalidateQueries({ queryKey: orpc.jobPosts.list.queryKey() });
        void navigate({ to: "/jobs" });
      },
    }),
  );

  const workflow = useMemo(() => {
    if (!job) return { canOpen: false, missing: [] as string[] };
    return { canOpen: canOpen(job), missing: missingRequired(job) };
  }, [job]);

  if (isLoading) {
    return (
      <div className="mx-auto max-w-3xl p-8 text-sm text-muted-foreground">Loading…</div>
    );
  }
  if (!job) {
    return (
      <div className="mx-auto max-w-3xl p-8 text-sm text-muted-foreground">Not found.</div>
    );
  }

  const isAdmin = persona.kind === "admin";
  const application = "application" in job ? job.application : null;

  // Admin edit mode — replaces the Details tab content in place.
  if (isAdmin && editing) {
    return (
      <div className="mx-auto w-full max-w-3xl px-7 py-7">
        <p className="font-mono text-xs tracking-wide text-muted-foreground">
          dokera / jobs / {id.slice(0, 8)} / edit
        </p>
        <h1 className="mb-6 text-2xl font-semibold tracking-tight">Edit job post</h1>
        <JobPostForm
          defaultValues={{
            title: job.title,
            specialty: job.specialty,
            location: job.location,
            scheduleType: job.scheduleType,
            compensation: job.compensation,
            startDate: job.startDate,
            description: job.description,
            status: job.status,
          }}
          submitLabel="Save changes"
          onSubmit={async (values) => {
            setServerError(null);
            await update.mutateAsync({ id, ...values });
          }}
          onCancel={() => setEditing(false)}
          serverError={serverError}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-7 py-7">
      <p className="font-mono text-xs tracking-wide text-muted-foreground">
        dokera / jobs / {id.slice(0, 8)}
      </p>
      <div className="mb-4 flex items-start justify-between gap-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{job.title}</h1>
          <div className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
            <StatusPill status={job.status} />
            <span>·</span>
            <span>{job.specialty}</span>
            <span>·</span>
            <span>{job.location}</span>
          </div>
        </div>
        {isAdmin ? (
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setEditing(true)}>
              <Pencil className="size-4" /> Edit
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (confirm("Delete this job post?")) remove.mutate({ id });
              }}
            >
              <Trash2 className="size-4" /> Delete
            </Button>
          </div>
        ) : (
          <div>
            {application ? (
              <ApplicationStatusPill status={application.status} />
            ) : job.status === "open" ? (
              <Button onClick={() => setApplyOpen(true)}>Apply</Button>
            ) : (
              <span className="text-xs text-muted-foreground">
                {job.status === "closed" ? "Closed" : "Draft"}
              </span>
            )}
          </div>
        )}
      </div>

      {isAdmin ? (
        <Tabs
          value={tab}
          onValueChange={(v) => setTab(v as "details" | "applicants")}
          className="w-full"
        >
          <TabsList>
            <TabsTrigger value="details">Details</TabsTrigger>
            <TabsTrigger value="applicants">
              Applicants ({applicants.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="details" className="mt-4">
            <div className="mb-6">
              <StatusControl
                value={job.status}
                canOpen={workflow.canOpen}
                missing={workflow.missing}
                disabled={updateStatus.isPending}
                onChange={(next) => {
                  setServerError(null);
                  updateStatus.mutate({ id, status: next });
                }}
              />
              {serverError ? (
                <div className="mt-3 rounded-md border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                  {serverError.message}
                  {serverError.missing && serverError.missing.length > 0 ? (
                    <>
                      {" "}
                      Missing: <strong>{serverError.missing.join(", ")}</strong>.
                    </>
                  ) : null}
                </div>
              ) : null}
            </div>

            <JobFactGrid job={job} />

            {job.description ? (
              <div className="mt-6">
                <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Description
                </h2>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                  {job.description}
                </p>
              </div>
            ) : null}
          </TabsContent>

          <TabsContent value="applicants" className="mt-4">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-foreground">Applicants</h2>
              <Button
                variant="outline"
                disabled={job.status !== "open"}
                title={
                  job.status !== "open"
                    ? "Reopen this job to shortlist new physicians."
                    : undefined
                }
                onClick={() => setShortlistOpen(true)}
              >
                <UserPlus className="size-4" /> Shortlist a physician
              </Button>
            </div>

            <ApplicantsTable
              rows={applicants}
              jobPostId={id}
              onRowOpen={(appId) => setSheetAppId(appId)}
            />

            <ShortlistDialog
              open={shortlistOpen}
              onOpenChange={setShortlistOpen}
              jobPostId={id}
            />

            <ApplicantSheet
              applicationId={sheetAppId}
              jobPostId={id}
              open={Boolean(sheetAppId)}
              onOpenChange={(next) => {
                if (!next) setSheetAppId(null);
              }}
            />
          </TabsContent>
        </Tabs>
      ) : (
        <>
          <JobFactGrid job={job} />

          {job.description ? (
            <div className="mt-6">
              <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Description
              </h2>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                {job.description}
              </p>
            </div>
          ) : null}
        </>
      )}

      {persona.kind === "physician" ? (
        <ApplyDialog
          open={applyOpen}
          onOpenChange={setApplyOpen}
          jobPostId={id}
          jobTitle={job.title}
          physicianId={persona.physicianId}
        />
      ) : null}
    </div>
  );
}

function JobFactGrid({
  job,
}: {
  job: {
    specialty: string;
    location: string;
    scheduleType: string | null;
    startDate: string | null;
    compensation: string | null;
    createdAt: string | Date;
  };
}) {
  return (
    <div className="mb-6 grid grid-cols-2 overflow-hidden rounded-md border border-border">
      <Fact k="Specialty" v={job.specialty} />
      <Fact k="Location" v={job.location} />
      <Fact
        k="Schedule"
        v={job.scheduleType ? SCHEDULE_LABEL[job.scheduleType] : "—"}
      />
      <Fact k="Start date" v={job.startDate ?? "—"} mono />
      <Fact k="Compensation" v={job.compensation ?? "—"} />
      <Fact
        k="Created"
        v={new Date(job.createdAt).toISOString().slice(0, 10)}
        mono
      />
    </div>
  );
}

function Fact({ k, v, mono }: { k: string; v: string; mono?: boolean }) {
  return (
    <div className="border border-border bg-card p-3">
      <div className="mb-1 text-[11px] uppercase tracking-wider text-muted-foreground">
        {k}
      </div>
      <div className={mono ? "font-mono text-sm" : "text-sm font-medium"}>{v}</div>
    </div>
  );
}
```

- [ ] **Step 15.2: Commit**

```bash
git add apps/web/src/routes/jobs/\$id.tsx
git commit -m "feat(web): persona-aware /jobs/\$id detail with Applicants tab and sheet"
```

---

## Task 16: Manual verification against acceptance criteria

**No files modified.** This is a manual pass against the acceptance criteria in §11 of the spec.

- [ ] **Step 16.1: Run the full suite once**

Run: `pnpm --filter @dokera/api test`
Expected: All job-posts and applications tests pass.

Run: `pnpm --filter @dokera/ui check-types`
Expected: No TypeScript errors.

Run: `pnpm --filter web check-types` (if the package has this script; otherwise skip)

- [ ] **Step 16.2: Walk the admin path**

Boot `pnpm --filter web dev`. Sign in as an admin. Confirm:

- Persona switcher shows "Admin", persists across reload.
- `/jobs` looks unchanged.
- `/jobs/$id` on an `open` job shows **Details** and **Applicants (0)** tabs.
- Applicants tab: "Shortlist a physician" button is enabled. Click it, pick a seeded physician, set an availability date, submit. New row appears with status "Shortlisted".
- Inline status control moves the row between Applied / Shortlisted / Rejected; toast confirms each change.
- Clicking a row opens the side sheet; changing status in the sheet updates the row without a refetch.
- Close the job (set status Closed). Reopen the Applicants tab. "Shortlist a physician" is disabled; tooltip explains why. Inline status control still works for existing applicants.

- [ ] **Step 16.3: Walk the physician path**

Switch persona to a seeded physician. Confirm:

- Top banner appears with the physician name, "Switch physician" and "Return to Admin" actions.
- `/jobs` list hides "New job post"; each row shows either an Apply button (`open` jobs), a "Closed" / "Draft" label, or the physician's current status pill.
- Click Apply on an `open` job. Enter a date. Submit. Toast confirms. Cell flips to "Applied" pill without a page refresh.
- Re-applying is impossible via the UI (button is gone). Manually hitting the `create` endpoint with the same `(jobPostId, physicianId)` returns `ALREADY_APPLIED` (verify via network tab if needed).
- Switch to a different physician → the Apply button reappears for jobs that physician has not applied to.
- On `/jobs/$id` for an open job where the active physician has applied, the header shows the status pill (not the Apply button). The job fact grid is unchanged.

- [ ] **Step 16.4: Walk the cross-persona consistency path**

- Switch to Admin. On a job where a physician applied, open the Applicants tab. Confirm the applicant row shows status "Applied".
- Move that application's status to "Shortlisted" (inline control). Switch back to that physician. On `/jobs`, confirm the cell now shows the "Shortlisted" pill.
- Move the status to "Rejected". Reload. Physician still sees "Rejected" (no re-apply option, which is the intended behaviour).

- [ ] **Step 16.5: Confirm every acceptance-criterion bullet from §11 of the spec**

Walk each of the 10 numbered criteria; check them off in the spec or note any gap here. Fix gaps before closing the plan.

- [ ] **Step 16.6: Commit (if any fixes were required)**

If the manual verification surfaced issues, fix them in their respective task areas, write focused commits, and return to Step 16.2 until clean.

---

## Self-review results

Checked the plan against the spec before handoff:

- **Spec coverage:** §2 scope, §3 architecture, §4 data model, §5 API + §5.3 `job-posts` extension, §5.4 workflow rules, §6 persona switcher (all four components + banner behaviour), §7.1 list, §7.2 detail + tab/edit interaction, §7.3 applicants tab, §7.4 side sheet, §7.5 shortlist dialog, §7.6 persona picker, §8 shadcn additions + file layout, §9 seeding (idempotency via unique index + `onConflictDoNothing`), §11 acceptance criteria (Task 16 manual verification). All covered.
- **Type consistency:** `usePersona` / `Persona` discriminator, `ApplicationStatus` enum values, and `orpc.*.queryOptions`/`mutationOptions` query-key shapes match across all tasks. `jobPostIdInput` gains an optional `physicianId` — confirmed every consumer in the plan updated accordingly. The plan's `Row` type in the jobs table matches the repository's LEFT JOIN shape.
- **Placeholders:** None found. Every code block is complete; every command has an expected output.
- **Gaps:** A new `physicians_natural_key_unique` index on `(name, specialty, location)` is added in Task 1 — the spec's §9 idempotency clause requires it, so this is an intentional small addition beyond the text of §4's schema.
