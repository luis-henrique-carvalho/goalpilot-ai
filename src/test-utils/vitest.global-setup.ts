import { startTestPostgres, stopTestPostgres } from "./test-postgres-lifecycle";

export function setup() {
  if (process.env.SKIP_TEST_DB === "1") {
    return;
  }
  startTestPostgres();
}

export function teardown() {
  if (process.env.SKIP_TEST_DB === "1") {
    return;
  }
  stopTestPostgres();
}
