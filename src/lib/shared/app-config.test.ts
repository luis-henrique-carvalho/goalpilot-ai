import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_APP_NAME,
  getAppConfig,
  toAppSlug,
  toDbName,
} from "./app-config";

describe("app-config", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("exports GoalPilot AI as DEFAULT_APP_NAME", () => {
    expect(DEFAULT_APP_NAME).toBe("GoalPilot AI");
  });

  it("derives kebab-case slugs with toAppSlug and falls back when empty", () => {
    expect(toAppSlug("GoalPilot AI")).toBe("goalpilot-ai");
    expect(toAppSlug("My Cool App")).toBe("my-cool-app");
    expect(toAppSlug("  Café & Co.! ")).toBe("cafe-co");
    expect(toAppSlug("GoalPilot AI")).toBe("goalpilot-ai");
    expect(toAppSlug("   ")).toBe("goalpilot-ai");
    expect(toAppSlug("!!!")).toBe("goalpilot-ai");
  });

  it("derives snake_case database names with toDbName", () => {
    expect(toDbName("GoalPilot AI")).toBe("goalpilot_ai");
    expect(toDbName("My Cool App")).toBe("my_cool_app");
    expect(toDbName("   ")).toBe("goalpilot_ai");
  });

  it("resolves default AppConfig when env vars are unset or blank", () => {
    expect(
      getAppConfig({
        NEXT_PUBLIC_APP_NAME: "   ",
        OTEL_SERVICE_NAME: "",
      }),
    ).toEqual({
      name: "GoalPilot AI",
      slug: "goalpilot-ai",
      dbName: "goalpilot_ai",
      serviceName: "goalpilot-ai",
      defaultFromEmail: "GoalPilot AI <onboarding@resend.dev>",
      legalEmail: "legal@goalpilot-ai.example",
      privacyEmail: "privacy@goalpilot-ai.example",
    });
  });

  it("derives branding fields from NEXT_PUBLIC_APP_NAME and honors OTEL_SERVICE_NAME override", () => {
    expect(
      getAppConfig({
        NEXT_PUBLIC_APP_NAME: "  Acme Workspace  ",
      }),
    ).toEqual({
      name: "Acme Workspace",
      slug: "acme-workspace",
      dbName: "acme_workspace",
      serviceName: "acme-workspace",
      defaultFromEmail: "Acme Workspace <onboarding@resend.dev>",
      legalEmail: "legal@acme-workspace.example",
      privacyEmail: "privacy@acme-workspace.example",
    });

    expect(
      getAppConfig({
        NEXT_PUBLIC_APP_NAME: "Acme Workspace",
        OTEL_SERVICE_NAME: "custom-otel-svc",
      }).serviceName,
    ).toBe("custom-otel-svc");
  });

  it("reads process.env.NEXT_PUBLIC_APP_NAME when called without arguments", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_NAME", "Studio Pulse");
    vi.stubEnv("OTEL_SERVICE_NAME", "");

    const config = getAppConfig();
    expect(config.name).toBe("Studio Pulse");
    expect(config.slug).toBe("studio-pulse");
    expect(config.dbName).toBe("studio_pulse");
    expect(config.serviceName).toBe("studio-pulse");
  });
});
