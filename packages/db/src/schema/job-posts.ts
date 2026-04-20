import { sql } from "drizzle-orm";
import {
  date,
  index,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const jobStatus = pgEnum("job_status", ["draft", "open", "closed"]);
export const scheduleType = pgEnum("schedule_type", [
  "full_time",
  "part_time",
  "locum",
  "contract",
  "per_diem",
]);

export const jobPosts = pgTable(
  "job_posts",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    title: text("title").notNull(),
    specialty: text("specialty").notNull(),
    location: text("location").notNull(),
    scheduleType: scheduleType("schedule_type"),
    compensation: text("compensation"),
    startDate: date("start_date"),
    description: text("description"),
    status: jobStatus("status").notNull().default("draft"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index("job_posts_created_at_idx").on(table.createdAt)],
);

export type JobPost = typeof jobPosts.$inferSelect;
export type NewJobPost = typeof jobPosts.$inferInsert;
