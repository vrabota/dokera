import dotenv from "dotenv";
import { resolve } from "path";

dotenv.config({ path: resolve(process.cwd(), "../../apps/web/.env") });

import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";

import * as schema from "./schema/index.js";
import { jobPosts } from "./schema/job-posts.js";

const sql = neon(process.env.DATABASE_URL!);
const db = drizzle(sql, { schema });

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
