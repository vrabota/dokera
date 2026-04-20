# Job Posts — Design Spec

**Date:** 2026-04-20
**Status:** Approved
**Context:** Test-task brief — "Job Post Creation & Display (Healthcare Context)." The evaluator is assessing structure, data flow, backend thinking, and workflow logic. Implementation must stay deliberately simple; no heavy UI polish beyond the supplied design.

## 1. Goal

Let an authenticated hospital administrator create, list, view, and status-manage job posts. Match the supplied `Job Posts.html` prototype visually (light mode, Dokera purple `#774BE3`, Inter + JetBrains Mono) while using real backend persistence.

## 2. Scope

**In scope**

- `jobPosts` table in Postgres via Drizzle.
- oRPC router with `list`, `getById`, `create`, `update`, `updateStatus`, `delete`.
- Three routes in `apps/web`: `/jobs` (list), `/jobs/new` (create), `/jobs/$id` (detail + edit).
- Header nav entry "Job Posts" (visible when signed in).
- Shared UI primitives added to `packages/ui` via shadcn CLI.
- Design system doc (`docs/DESIGN.md`) + Claude skill (`.claude/skills/dokera-design/SKILL.md`).

**Out of scope (deferred — see §9)**

- Multi-tenancy / organizations.
- Per-user ownership and role gating.
- Physician-facing application flow.
- Pagination, advanced filters, Storybook, E2E.

## 3. Architecture

Monorepo layout is already established (TanStack Start + oRPC + Drizzle + Better-Auth + shadcn in `packages/ui`). The feature slots into the existing structure:

- **`packages/db`** — new schema file `src/schema/job-posts.ts`, exported from `src/schema/index.ts`.
- **`packages/api`** — new router `src/routers/job-posts.ts` registered in `src/routers/index.ts`. All procedures are protected (require Better-Auth session). Zod input schemas are co-located and exported for client reuse.
- **`apps/web`** — routes under `src/routes/jobs/`. TanStack Query (via existing `orpc` client) for reads and mutations. TanStack Form + Zod for the form. Toasts via existing `sonner`.
- **`packages/ui`** — add shadcn primitives listed in §7. App-level composites live in `apps/web/src/components/job-posts/`.

## 4. Data model

```ts
// packages/db/src/schema/job-posts.ts
export const jobStatus = pgEnum('job_status', ['draft', 'open', 'closed']);
export const scheduleType = pgEnum('schedule_type', [
  'full_time',
  'part_time',
  'locum',
  'contract',
  'per_diem',
]);

export const jobPosts = pgTable('job_posts', {
  id: uuid('id').primaryKey().defaultRandom(),
  title: text('title').notNull(),
  specialty: text('specialty').notNull(),
  location: text('location').notNull(),
  scheduleType: scheduleType('schedule_type'),          // nullable
  compensation: text('compensation'),                    // free text
  startDate: date('start_date'),                         // nullable
  description: text('description'),                      // nullable
  status: jobStatus('status').notNull().default('draft'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  createdAtIdx: index('job_posts_created_at_idx').on(t.createdAt.desc()),
}));
```

Newest-first is enforced by `orderBy(desc(createdAt))` in the `list` procedure; the index makes this efficient as data grows.

## 5. Validation & workflow rule

**Always required:** `title`, `specialty`, `location`.

**Workflow rule (single source of truth on the server):**

> A job post may be set to `open` only if `title`, `specialty`, and `location` are all non-empty.

- Enforced in `createJobPost` and `updateJobPostStatus` oRPC procedures. On violation the procedure throws a structured error: `code: 'REQUIRES_FIELDS', missing: string[]`.
- Mirrored client-side so the UI can preemptively disable the "Open" control and display which fields are missing. The server remains authoritative.
- Transitions allowed: `draft ↔ open`, `draft ↔ closed`, `open ↔ closed` (fully bidirectional — no hard lifecycle).

## 6. Screens

### 6.1 `/jobs` — list

- Top bar (shared header) with "Job Posts" nav link active.
- Page head: title "Job Posts", subtitle, primary button "New job post" → `/jobs/new`.
- Toolbar: search input (filters by title + specialty + location, client-side over the fetched list for simplicity) and status filter chips (`All` / `Draft` / `Open` / `Closed`) with counts.
- Table columns: **Title** (bold) + created-at mono sub-line · **Specialty** · **Location** · **Schedule** · **Start** · **Status** (pill) · chevron.
- Row click → navigate to `/jobs/$id`.
- Empty state when no rows exist: icon + "No job posts available" + CTA "Create your first job post".
- Filtered-empty state (has rows but none match): "No job posts match this filter."

### 6.2 `/jobs/new` — create

- Reuses `<JobPostForm>` in create mode. On submit: call `create`, toast success, navigate to `/jobs/$id`.

### 6.3 `/jobs/$id` — detail + edit

- Header: title, breadcrumb "jobs / <id>", `StatusControl` segmented control (Draft / Open / Closed). Disabled states carry a tooltip with the missing-field reason.
- Body: fact grid (Specialty, Location, Schedule, Start date, Compensation, Created, Updated) then description prose.
- "Edit" button toggles the detail page into edit mode, rendering the same `<JobPostForm>` inline (no separate route, no modal).
- Status changes go through `updateStatus`. Server rule violation → toast + inline notice banner above the fact grid.

### 6.4 Shared form — `<JobPostForm>`

- Built with TanStack Form + Zod (shadcn TanStack-Form adapter).
- Layout matches the prototype's modal body (two-column grid on wide viewports; fields: Title, Specialty, Location, Schedule, Compensation, Start date, Description, Status).
- Required fields marked with a purple asterisk; inline error messages on submit.
- Status control inside the form follows the same workflow rule.

## 7. Shared UI additions (`packages/ui`)

Add via shadcn CLI: `dialog`, `select`, `textarea`, `badge`, `table`, `form` (TanStack-Form variant per shadcn docs), `tabs`, `toggle-group`.

App-level composites in `apps/web/src/components/job-posts/`:

- `status-pill.tsx` — wraps `Badge` with the three variants.
- `status-control.tsx` — segmented `ToggleGroup` with workflow-rule-aware disabled states and tooltip.
- `job-post-form.tsx` — TanStack Form + Zod, shared between create and edit.
- `job-posts-table.tsx` — the list table with search/filter chips.
- `empty-state.tsx` — reusable empty-state primitive (generalized for future reuse).

## 8. Design system — `docs/DESIGN.md` + skill

- **`docs/DESIGN.md`** — palette tokens, typography, spacing, radii, component rules (button variants, pill variants, form states, modal/toast patterns), accessibility notes. Single source of truth.
- **Tailwind theme** extended in `packages/ui/src/styles` so the token set (`--accent: #774BE3`, ink scale, etc.) is available to every app. Fonts wired to `font-sans` → Inter and `font-mono` → JetBrains Mono.
- **`.claude/skills/dokera-design/SKILL.md`** — short skill with a description that triggers on UI work ("Use whenever creating or modifying UI in this repo"). Body points to `docs/DESIGN.md` and summarises the non-negotiable rules.

## 9. Trade-offs & Next Steps

### Key decisions

1. **Real DB + oRPC** over the prototype's `localStorage`. Matches how the project is built and what the evaluator is assessing ("backend thinking").
2. **Global scoping (no `userId` / `orgId`)** — any authenticated user is "the hospital administrator." Directly matches the brief's single persona; keeps the schema minimal.
3. **Dedicated detail page** at `/jobs/$id` instead of a modal — deep-linkable, shareable, and clearer data flow for the evaluator.
4. **Server-authoritative workflow rule** — the required-fields guard lives in the oRPC procedure, not just the UI.
5. **Shared primitives in `packages/ui`** and app composites in `apps/web` — respects the existing monorepo boundary and the DRY ask in the prompt.
6. **TanStack Form + Zod** (not React Hook Form) — aligns with the rest of the TanStack stack already in use.
7. **Nullable optional fields** (`scheduleType`, `compensation`, `startDate`, `description`) — only the brief's three are required.

### Assumptions

- Single admin persona; authenticated = authorised.
- Compensation is free text (no currency / min-max split).
- "Newest first" means by `createdAt`, not `startDate`.
- Data volume is small; client-side search/filter over the fetched list is fine.
- No soft delete; `delete` is a hard delete (not in the brief but useful for cleanup during evaluation).

### If given more time

- Optimistic updates and toast-based undo on destructive actions.
- Per-user audit (`createdBy` FK) and "Created by {name}" in the detail fact grid.
- Role gating (`admin` vs read-only) via Better-Auth roles.
- Richer compensation (min / max / currency / period) with formatter.
- Server-side search, filter, and pagination.
- Structured specialty taxonomy (enum or reference table) instead of free text.
- Storybook for `packages/ui`; Playwright E2E covering the workflow rule end-to-end.
- Migration system wired into CI; audit-log table for status transitions.

### Extending to physician applications

- New `physicians` table (or reuse Better-Auth users with a `physician` role / profile table).
- New `applications` table with FK to `jobPosts.id` and `physicians.id`, fields for resume/cover-letter refs, and an application status enum (`submitted → under_review → interview → offer → hired / rejected`).
- New oRPC router `applications` with `apply`, `listForJob`, `listForPhysician`, `updateStatus`.
- Routes: `/jobs/$id/applications` (admin view) and `/physician/applications` (physician view). A physician-facing `/jobs` becomes read-only with an "Apply" CTA.
- This is where **multi-tenancy** (`organizationId`) becomes motivated: hospitals need to see only their own applications. Introducing it at that point is cheaper than speculatively doing it now — it's a single `organizationId` column on `jobPosts` and the middleware that scopes queries.
- Related: notifications on status change, interview scheduling, document uploads, and a unified `auditLog` table covering both job and application transitions.

## 10. Acceptance criteria

1. Authenticated user can create a job post with all fields; validation rejects empty required fields.
2. List at `/jobs` shows posts newest-first; search and status filters work; counts on chips match the underlying data.
3. Empty state renders when no posts exist and when filters produce zero matches (distinct messages).
4. Status can be changed from both the list row and the detail page.
5. Attempting to set status `open` with any required field empty fails on the server with `REQUIRES_FIELDS` and surfaces an inline notice in the UI.
6. Header nav includes "Job Posts"; deep-linking to `/jobs/$id` works after refresh.
7. UI matches the prototype's palette, typography, spacing, and overall structure; `docs/DESIGN.md` and the skill are in place and consistent with the implementation.
