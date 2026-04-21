---
name: db-design-rules
description: "Enforces database design rules for Drizzle ORM PostgreSQL tables: UUID primary keys, shared timestamps, naming conventions, soft/hard delete patterns, and cascade deletion. Use this skill whenever creating, modifying, or reviewing any table schema in packages/db/src/. Also use when the user mentions database tables, schema design, migrations, or adding new entities to the database — even if they don't mention 'design rules' explicitly."
applyTo: "packages/db/src/**/*.ts"
---

# Database Design Rules for Drizzle ORM

These rules ensure consistency across all PostgreSQL table definitions in this project. They apply to every file under `packages/db/src/`.

> **Auth tables:** Better Auth tables must also follow these rules. Configure Better Auth to use UUID for all IDs and ensure the generated schema matches project conventions.

## 1. Shared Timestamp Columns

Define timestamps once and spread them into every table. This avoids repeating the same boilerplate and keeps the pattern consistent.

Create a `packages/db/src/schema/columns.helpers.ts` file (if it doesn't exist) with:

```typescript
import { timestamp } from "drizzle-orm/pg-core";

export const timestamps = {
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at")
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
};
```

Then spread `...timestamps` into every new table definition. This is the Drizzle-recommended pattern for reusable columns.

## 2. UUID Primary Keys

Every table must use `uuid` for its primary key with `defaultRandom()` for auto-generation:

```typescript
import { uuid } from "drizzle-orm/pg-core";

// Correct
id: uuid("id").defaultRandom().primaryKey(),

// Wrong - don't use text, serial, or integer for IDs
id: text("id").primaryKey(),
id: serial("id").primaryKey(),
```

This produces `gen_random_uuid()` at the database level — no application-side UUID generation needed.

## 3. Naming Conventions

**Database level (SQL column names):** Use `snake_case`. This is what gets stored in PostgreSQL.

**TypeScript level (JS property names):** Use `camelCase`. Drizzle maps between the two automatically via the column name argument.

```typescript
// Correct — camelCase property, snake_case DB column
userId: uuid("user_id").notNull(),
createdAt: timestamp("created_at").defaultNow().notNull(),
firstName: text("first_name").notNull(),

// Wrong — camelCase in DB column name
createdAt: timestamp("createdAt"),  // should be "created_at"
firstName: text("firstName"),        // should be "first_name"
```

**Table names:** Use `snake_case`, singular nouns (e.g., `"project"`, `"team_member"`, `"invoice_line_item"`).

## 4. Soft Delete Pattern

When a table supports soft deletion, add a nullable `deletedAt` column. Do not include it in the shared `timestamps` helper — only tables that need soft delete should have it.

```typescript
deletedAt: timestamp("deleted_at"),
```

When querying soft-deletable tables, filter out deleted records by default:

```typescript
import { isNull } from "drizzle-orm";
db.select().from(projects).where(isNull(projects.deletedAt));
```

## 5. Hard Delete & Cascade Rules

For tables that use hard deletion (no `deletedAt`), set up `onDelete: "cascade"` on foreign keys where orphaned rows would be meaningless without their parent. This ensures referential integrity without manual cleanup.

**Use cascade when:** The child record has no meaning without the parent (e.g., `session` without a `user`, `comment` without a `post`, `order_item` without an `order`).

**Avoid cascade when:** The child record has independent value or the deletion could be destructive at scale (e.g., don't cascade-delete all `invoice` records when deleting a `customer` — those may need to be retained for compliance).

```typescript
// Safe to cascade — session is meaningless without user
userId: uuid("user_id")
  .notNull()
  .references(() => user.id, { onDelete: "cascade" }),

// Risky to cascade — use set null or restrict instead
customerId: uuid("customer_id")
  .references(() => customer.id, { onDelete: "set null" }),
```

When in doubt, prefer `{ onDelete: "restrict" }` and discuss with the team — it's safer to fail loudly than to silently delete data.

## 6. Indexing

Add indexes on columns that will be used for lookups, filtering, or joins. At minimum:

- **All foreign keys** should be indexed. Drizzle doesn't create indexes on foreign keys automatically — you must add them explicitly.
- **Columns used in WHERE clauses** frequently (e.g., `status`, `email`, `slug`) should be indexed.
- **Unique constraints** already create an index, so no need to double up.

```typescript
import { pgTable, uuid, text, index } from "drizzle-orm/pg-core";

export const task = pgTable(
  "task",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => project.id, { onDelete: "cascade" }),
    status: text("status").notNull().default("pending"),
    ...timestamps,
  },
  (table) => [
    index("task_project_id_idx").on(table.projectId),
    index("task_status_idx").on(table.status),
  ],
);
```

Don't over-index — each index adds write overhead. Only index columns that are actually queried against.

## 7. Complete Table Example

```typescript
import { pgTable, uuid, text, timestamp } from "drizzle-orm/pg-core";
import { timestamps } from "./columns.helpers";

export const project = pgTable("project", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  ownerId: uuid("owner_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  deletedAt: timestamp("deleted_at"),
  ...timestamps,
});
```

## Checklist

When creating or reviewing a table, verify:

- [ ] Primary key is `uuid("id").defaultRandom().primaryKey()`
- [ ] Table spreads `...timestamps` from `columns.helpers.ts`
- [ ] All DB column names use `snake_case` (the string argument)
- [ ] All TS property names use `camelCase`
- [ ] Table name is `snake_case` singular
- [ ] Soft-delete tables have `deletedAt: timestamp("deleted_at")`
- [ ] Hard-delete foreign keys have appropriate `onDelete` behavior
- [ ] No orphan-risk foreign keys are missing `onDelete`
- [ ] All foreign key columns have an explicit index
- [ ] Frequently filtered columns have indexes where it makes sense
