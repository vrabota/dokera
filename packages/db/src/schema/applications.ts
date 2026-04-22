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
