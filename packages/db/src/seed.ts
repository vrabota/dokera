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
