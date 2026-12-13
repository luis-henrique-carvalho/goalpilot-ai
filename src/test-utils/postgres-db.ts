import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "@/db/schema";
import { getTestDatabaseUrl } from "./test-postgres-lifecycle";

export function createTestDb() {
  const client = postgres(getTestDatabaseUrl(), { max: 5, prepare: false });
  const db = drizzle({ client, schema });

  return {
    db,
    client,
    cleanup: async () => {
      await client.end({ timeout: 5 });
    },
  };
}
