import {
  startTestPostgres,
  stopTestPostgres,
} from "../src/test-utils/test-postgres-lifecycle";

export default function globalSetup() {
  startTestPostgres();
  return () => {
    stopTestPostgres();
  };
}
