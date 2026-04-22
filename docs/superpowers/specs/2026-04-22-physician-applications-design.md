# Physician Applications — Design Spec

**Date:** 2026-04-22
**Status:** Approved
**Context:** Follow-on to the 2026-04-20 Job Posts spec. Extends the existing job-posts implementation with a physician application flow. The evaluator is still assessing structure, data flow, and workflow logic — implementation stays deliberately simple, builds on top of the current repo, and does not rebuild anything from scratch.

## 1. Goal

Let a hospital administrator open a job post and manage a simple list of physician applicants, and let a "physician" persona apply to open jobs. Application status flows between `applied`, `shortlisted`, and `rejected`, with the core workflow rule that applications can only be *created* against a job post whose status is `open`.

## 2. Scope

**In scope**

- `physicians` and `applications` tables in Postgres via Drizzle.
- `applications` oRPC router with `listForJob`, `getById`, `create`, `updateStatus`.
- `physicians` oRPC router with `list`, `getById`.
- Extension of the existing `job-posts.list` / `job-posts.getById` procedures with an optional `physicianId` input that joins the caller's application status onto each row.
- Seed script creating 8–12 physicians spanning varied specialties and locations.
- Client-only persona switcher (floating bottom-right) with Admin and Physician modes; physician selection via a picker of seeded physicians. Persona is persisted to `localStorage`.
- Persona-aware rendering on the existing `/jobs` list and `/jobs/$id` detail: physician view gains an Apply affordance and a status pill; admin view gains an Applicants tab on the detail page.
- Side-sheet applicant detail opened from the Applicants tab; shared inline `StatusControl` on the table and in the sheet.
- "Shortlist a physician" dialog for the admin, gated on `jobPosts.status === "open"`.

**Out of scope**

- Physician authentication via Better-Auth. Persona is a client demo flag, not a real session.
- Multi-tenancy / organisation scoping.
- Physician "my applications" standalone page — status is visible next to each job on the list.
- Email, phone, résumé upload, notifications, interview scheduling, audit log.
- Status filter chips on the Applicants tab (the admin list is unfiltered; revisit if volumes grow).

## 3. Architecture

The feature slots into the existing monorepo without structural change:

- **`packages/db`** — new schema file `src/schema/applications.ts` (contains both `physicians` and `applications` tables and the `application_status` enum), exported from `src/schema/index.ts`.
- **`packages/api`** — new routers under `src/routers/physicians/` and `src/routers/applications/`, following the file layout already established by `src/routers/job-posts/` (`*.router.ts`, `*.repository.ts`, `*.dto.ts`, and — for `applications` — `*.utils.ts` + `*.utils.test.ts`). Both routers are registered in `src/routers/index.ts`. All procedures use `protectedProcedure`.
- **`apps/web`** — persona context at the root layout; persona-aware branching inside the existing `/jobs` and `/jobs/$id` routes; new composites under `src/components/persona/` and `src/components/applications/`.
- **`packages/ui`** — add `sheet`, `popover`, and `command` shadcn primitives if not already present. Everything else reuses existing primitives (`dialog`, `table`, `badge`, `toggle-group`, `tabs`, `button`, `form`, `select`).

## 4. Data model

```ts
// packages/db/src/schema/applications.ts
export const applicationStatus = pgEnum("application_status", [
  "applied",
  "shortlisted",
  "rejected",
]);

export const physicians = pgTable("physicians", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  specialty: text("specialty").notNull(),
  location: text("location").notNull(),        // current location
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
});

export const applications = pgTable(
  "applications",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    jobPostId: uuid("job_post_id")
      .notNull()
      .references(() => jobPosts.id, { onDelete: "cascade" }),
    physicianId: uuid("physician_id")
      .notNull()
      .references(() => physicians.id, { onDelete: "cascade" }),
    availabilityDate: date("availability_date").notNull(),
    status: applicationStatus("status").notNull().default("applied"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (t) => [
    uniqueIndex("applications_job_physician_unique").on(t.jobPostId, t.physicianId),
    index("applications_job_created_idx").on(t.jobPostId, t.createdAt),
  ],
);

export type Physician = typeof physicians.$inferSelect;
export type Application = typeof applications.$inferSelect;
```

**Model decisions**

1. **Cascade delete** on both FKs. Removing a job post removes its applications; removing a physician removes their applications. Matches the existing hard-delete stance for job posts.
2. **Unique `(jobPostId, physicianId)`** enforces "one application per physician per job" at the DB level, not just in the API handler.
3. **`availabilityDate` is `NOT NULL`** — it is a per-application answer ("when can you start for *this* role"), not a physician profile attribute. Captured both on the physician apply dialog and on the admin shortlist dialog.
4. **`status` defaults to `applied`** (the physician path). Admin shortlist explicitly passes `"shortlisted"` at insert time.
5. **Composite index on `(jobPostId, createdAt)`** matches the `listForJob` query shape (filter by job, sort newest-first).
6. **No actor / `createdBy` column.** Persona is a UI-only lens; the application is attributed to the `physician` regardless of how it was created.

## 5. API surface & workflow rules

### 5.1 `physicians` router (reads only)

| Procedure | Input | Output | Purpose |
|---|---|---|---|
| `list` | — | `Physician[]` | Persona picker and admin shortlist picker. |
| `getById` | `{ id }` | `Physician` | Persona-switcher label and fallback. |

### 5.2 `applications` router

| Procedure | Input | Output | Notes |
|---|---|---|---|
| `listForJob` | `{ jobPostId }` | `ApplicantRow[]` joined with physician name, specialty, location | Newest-first. |
| `getById` | `{ id }` | `ApplicationDetail` joined with physician | Side-sheet detail. |
| `create` | `{ jobPostId, physicianId, availabilityDate, status }` | `Application` | Single create procedure; `status` distinguishes physician-apply (`applied`) from admin-shortlist (`shortlisted`). |
| `updateStatus` | `{ id, status }` | `Application` | Any → any transition, no sequencing. |

Separate `create` and `updateStatus` mirrors the existing `job-posts` router convention (which also splits `create` from `updateStatus`).

### 5.3 Extension to the existing `job-posts` router

`job-posts.list` and `job-posts.getById` gain an optional `physicianId` input. When supplied, each returned row includes `application: { id, status, availabilityDate } | null` — the status of that physician's application for the job, or `null` if none. Implemented as a `LEFT JOIN` on `applications` filtered by `physicianId`. Powers the physician jobs list and detail without requiring a second round-trip.

When `physicianId` is omitted, behaviour is unchanged.

### 5.4 Workflow rules (server-authoritative)

1. **Job must be `open` at create time.** `create` re-reads `jobPosts.status` inside the handler. If not `open`, throw:
   ```
   ORPCError("BAD_REQUEST", { data: { code: "JOB_NOT_OPEN", jobStatus } })
   ```
   Mirrored client-side (Apply button disabled on non-open jobs; Shortlist dialog disabled with a tooltip on closed jobs), but the server remains the source of truth.

2. **Unique `(jobPostId, physicianId)`** — enforced by the DB unique index. The API catches the Postgres unique-violation and rethrows as:
   ```
   ORPCError("CONFLICT", { data: { code: "ALREADY_APPLIED" } })
   ```

3. **Free-form status transitions** — `applied ↔ shortlisted ↔ rejected`, any direction.

4. **No gate on `updateStatus` by job status** — once an application exists, the admin can manage it regardless of the job's current status. Only *creating* is gated on `open`. Matches normal ATS behaviour.

A small helper module `applications.utils.ts` exposes pure functions (`canCreateFor(jobPost)`, error-code constants) with matching `applications.utils.test.ts`. Mirrors the `job-posts.utils` pattern already in the repo.

## 6. Persona switcher (demo mechanics)

The switcher is a client-only concept. There is no physician auth, no server-side persona check, no per-persona API filtering.

**State**

```ts
type Persona =
  | { kind: "admin" }
  | { kind: "physician"; physicianId: string; physicianName: string };
```

- Stored in a React context (`PersonaProvider`) mounted in `src/routes/__root.tsx`.
- Persisted to `localStorage` under `dokera.persona`. First-visit default: `{ kind: "admin" }`.

**UI**

- Floating bottom-right button, always visible when signed in. Shows "Admin" or "Dr. {firstName}".
- Click opens a popover with two actions:
  - **View as Admin** — sets persona to `{ kind: "admin" }`.
  - **View as Physician** — opens the persona picker dialog (a searchable list of seeded physicians via `physicians.list`). Selecting one sets `{ kind: "physician", physicianId, physicianName }`.
- A top banner renders whenever a physician persona is active: "Viewing as Dr. {name} — Physician preview mode · [Switch]". The **Switch** affordance opens the same popover the floating switcher uses, so the admin can return to Admin mode or pick a different physician without scrolling to the bottom-right. Keeps demo mode visible at all times.

**Consumers**

- `/jobs` list and `/jobs/$id` detail read the persona from context and branch their render (§7).
- Apply mutations read `physicianId` straight from the persona context.
- No other routes care about the persona.

**Server trust model**

- The admin's Better-Auth session is the only real auth surface. The server does not verify that "this physician is actually the caller" — persona is a UI lens on the same dataset. Explicitly in scope as a demo trade-off.

## 7. Screens

### 7.1 `/jobs` — list

- **Admin persona** — unchanged from the current implementation.
- **Physician persona**
  - Hide the "New job post" CTA.
  - Add a right-aligned cell per row with three mutually exclusive states:
    - **An application exists** for this (job, physician) pair → read-only status pill (`Applied` / `Shortlisted` / `Rejected`). Takes precedence over job status, so rejected applications on jobs that were later closed still display as `Rejected`.
    - **No application, job is `open`** → **Apply** button.
    - **No application, job is `draft` or `closed`** → muted label ("Closed" / "Draft — not open"). No Apply button; the physician cannot create an application against a non-open job.
  - Application-status data piggybacks on the list fetch: `job-posts.list` gains an optional `physicianId` input and joins each row with that physician's application status if present. Zero extra round-trips.
  - Clicking **Apply** opens a small dialog asking only for `availabilityDate` (the physician's name, specialty, and location are already known from the active persona). Submit → `applications.create({ …, status: "applied" })`.

### 7.2 `/jobs/$id` — detail

- **Admin persona**
  - Existing detail content moves into a **Details** tab; the existing inline edit mode (toggled by the "Edit" button) still replaces the Details tab content in place — no route change, no modal.
  - New **Applicants (N)** tab (`Tabs` primitive already in `packages/ui`). Switching to edit mode is disabled while the Applicants tab is active (tabs and edit are mutually exclusive surfaces).
- **Physician persona**
  - No tabs; detail renders as today.
  - Adds the same Apply / status-pill affordance in the page header area.
  - Edit and status-control UI are hidden.

### 7.3 Applicants tab (admin only)

- Toolbar: title "Applicants", right-aligned **Shortlist a physician** button. Disabled with a tooltip when `jobPost.status !== "open"`: "This job is closed. Reopen it to shortlist new physicians."
- Table columns:
  - **Name** (bold) with a mono sub-line of the relative created-at ("Applied 3 days ago").
  - **Specialty**
  - **Location**
  - **Availability** (date)
  - **Status** — inline `StatusControl` segmented toggle (Applied / Shortlisted / Rejected). Clicking a segment optimistically calls `updateStatus`.
  - Chevron → opens the side sheet.
- Empty state: "No applicants yet."

### 7.4 Side-sheet applicant detail

- Opened by clicking an applicant row.
- Header: physician name, mono sub-line ("Application · {id}").
- Fact grid: Specialty, Location, Availability, Created, Updated.
- Status block: the same three-segment `StatusControl` as the inline control. Changes sync live with the underlying row through TanStack Query's cache, not a full refetch.
- Footer: **Close**. No delete action at this stage.

### 7.5 Shortlist a physician (admin dialog)

- Dialog body:
  - Physician picker — combobox over `physicians.list` minus anyone already present in `applications.listForJob({ jobPostId })`. Each option shows name · specialty · location.
  - `availabilityDate` input.
- Submit → `applications.create({ …, status: "shortlisted" })`. On success: toast, close dialog, new row appears in the Applicants table via cache update.

### 7.6 Persona picker (on switch to Physician)

- Searchable list of seeded physicians. Presentation matches the shortlist picker for visual consistency.
- Selecting a physician closes the dialog and sets the persona.

## 8. Shared UI additions & file layout

**New primitives added to `packages/ui` via shadcn CLI** (only if not already present): `sheet`, `popover`, `command`.

**App-level composites:**

```
apps/web/src/components/
  persona/
    persona-context.tsx          # React context + localStorage hook
    persona-switcher.tsx         # floating bottom-right button + popover
    persona-picker-dialog.tsx    # "View as Physician" list dialog
    persona-banner.tsx           # top banner while in physician mode
  applications/
    applicants-table.tsx         # admin list with inline status control
    applicant-sheet.tsx          # side-sheet detail
    application-status-control.tsx  # 3-segment toggle (Applied/Shortlisted/Rejected)
    application-status-pill.tsx     # read-only pill for the physician view
    shortlist-dialog.tsx         # admin "Shortlist a physician" action
    apply-dialog.tsx             # physician "Apply" dialog (availability date)
```

**New API files:**

```
packages/api/src/routers/
  physicians/
    physicians.router.ts
    physicians.repository.ts
    physicians.dto.ts
  applications/
    applications.router.ts
    applications.repository.ts
    applications.dto.ts
    applications.utils.ts
    applications.utils.test.ts
```

Both routers are registered in `packages/api/src/routers/index.ts`.

**Touched existing files:**

- `packages/db/src/schema/index.ts` — export the new schema.
- `packages/api/src/routers/job-posts/job-posts.router.ts` — extend `list` and `getById` to accept an optional `physicianId` and join the caller's application status onto each row.
- `apps/web/src/routes/__root.tsx` — mount `PersonaProvider`, `PersonaBanner`, and `PersonaSwitcher`.
- `apps/web/src/routes/jobs/index.tsx` and `apps/web/src/routes/jobs/$id.tsx` — persona-aware rendering.
- `apps/web/src/components/job-posts/job-posts-table.tsx` — persona-aware extra column for physician mode.

## 9. Seeding

- New script `packages/db/src/seed/applications.ts` (or extend existing seed, if present).
- Creates 8–12 physicians spanning 4–5 specialties and 5–6 locations.
- Idempotent: `onConflictDoNothing` keyed by `(name, specialty, location)` on physicians so re-runs do not duplicate.
- Does **not** seed applications — admin and physician personas create them live during the demo.
- Invoked via `pnpm --filter @dokera/db seed` (matches existing seed conventions).

## 10. Trade-offs & next steps

### Key decisions

1. **Two tables from day one** — `physicians` separate from `applications`. Even without a physician portal today, the separation sets up a real identity column for future auth to attach to, and keeps per-physician attributes out of the per-application row.
2. **Single `create` procedure with status input** — replaces the earlier idea of separate `apply` and `shortlist` procedures. The actor distinction is purely a UI concern; matches the existing `job-posts` router style.
3. **Free-form status transitions** — `applied ↔ shortlisted ↔ rejected` in any direction. No hard lifecycle; keeps the demo simple and the admin fully in control.
4. **Create gated on `open`, updates not** — only insertion is restricted to open jobs. Once an application exists, the admin can continue managing it on a closed job. Normal ATS behaviour.
5. **Persona is client-only** — no server enforcement. Acceptable because the only real user is the admin; acknowledged trade-off.
6. **Application-status join onto `job-posts.list`** — one query instead of a second round-trip for the physician list view. Tiny router complexity, visible UX benefit.
7. **Availability lives on the application, not the physician** — it is a per-apply answer, not a global profile field.

### Assumptions

- Only one active admin session at a time during the demo; no concurrency concerns on seeded data.
- Data volume remains small; unfiltered Applicants list is fine (no pagination).
- "Shortlist a physician" picker excludes already-applied physicians (visible in the main list already — no need to re-add).
- Relative timestamps in the table are client-rendered (no server-side formatting).

### If given more time

- Physician auth via Better-Auth with a `physician` role plugging into the existing `physicians` table by `userId`.
- Per-status transition audit log (`application_status_events`) with actor, old/new status, timestamp.
- Optimistic UI for the apply flow including a toast-based undo.
- Status filter chips on the Applicants tab (mirror the jobs list) plus server-side filter.
- Notifications on status change (in-app + email).
- Richer physician profile: résumé link, licence, years of experience.
- E2E coverage of the workflow rule (apply to a closed job → blocked; duplicate apply → blocked).

## 11. Acceptance criteria

1. Seed creates ≥8 physicians with varied specialties and locations; running the seed twice does not duplicate rows.
2. The floating persona switcher is visible bottom-right when signed in, and the chosen persona persists across page reloads.
3. In physician mode, `/jobs` hides the create CTA; each row's right-aligned cell shows the physician's application-status pill when an application exists, the Apply button when the job is `open` and no application exists, or a muted "Closed" / "Draft" label otherwise.
4. Applying to a non-open job fails on the server with `JOB_NOT_OPEN`; the Apply button is also disabled client-side for non-open jobs.
5. Applying twice to the same job fails with `ALREADY_APPLIED`; the DB unique index on `(jobPostId, physicianId)` is present.
6. In admin mode, `/jobs/$id` shows **Details** and **Applicants (N)** tabs. The Applicants tab lists all applicants with an inline status control; clicking a row opens the side sheet.
7. "Shortlist a physician" is disabled when `jobPost.status !== "open"`. When enabled, it inserts an application with status `shortlisted`; already-applied physicians are hidden from the picker.
8. The admin can change any application's status from both the inline control and the side sheet. Updates reflect immediately in both surfaces without a full refetch.
9. Status changes succeed regardless of the job's current status.
10. The feature ships as additive migrations; no destructive SQL against existing tables.
