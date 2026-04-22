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
