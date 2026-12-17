import { render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import enCommon from "../../messages/en/common.json";
import enDashboard from "../../messages/en/dashboard.json";
import ptBrCommon from "../../messages/pt-BR/common.json";
import ptBrDashboard from "../../messages/pt-BR/dashboard.json";
import { SidebarProvider } from "@/components/ui/sidebar";

let mockPathname = "/dashboard";

vi.mock("@/i18n/navigation", () => ({
  Link: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: ReactNode;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
  usePathname: () => mockPathname,
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
}));

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => false,
}));

vi.mock("@/lib/auth/auth-client", () => ({
  authClient: {
    signOut: vi.fn(),
  },
}));

vi.mock("@/components/shared/locale-switcher", () => ({
  LocaleSwitcher: () => <div data-testid="locale-switcher" />,
}));

vi.mock("@/components/shared/mode-toggle", () => ({
  ModeToggle: () => <div data-testid="mode-toggle" />,
}));

vi.mock("@/features/dashboard/components/sign-out-button", () => ({
  SignOutButton: () => <div data-testid="sign-out-button" />,
}));

import { AppSidebar } from "./app-sidebar";
import { SiteHeader } from "./site-header";

const sampleUser = {
  id: "usr_1",
  name: "Ada Lovelace",
  email: "ada@example.com",
  emailVerified: true,
  image: null,
};

describe("AppSidebar & SiteHeader consolidated navigation", () => {
  beforeEach(() => {
    mockPathname = "/dashboard";
  });

  it("renders only Hoje and Metas e Roteiros in navMain with Profile and Billing in footer (pt-BR)", () => {
    mockPathname = "/goals/goal_1/roadmap";

    render(
      <NextIntlClientProvider
        locale="pt-BR"
        messages={{ Common: ptBrCommon, Dashboard: ptBrDashboard }}
      >
        <SidebarProvider>
          <AppSidebar user={sampleUser} />
        </SidebarProvider>
      </NextIntlClientProvider>,
    );

    const todayLink = screen.getByRole("link", { name: "Hoje" });
    const goalsLink = screen.getByRole("link", { name: "Metas e Roteiros" });
    const profileLink = screen.getByRole("link", { name: "Perfil" });
    const billingLink = screen.getByRole("link", { name: "Assinatura" });

    expect(todayLink.getAttribute("href")).toBe("/dashboard");
    expect(goalsLink.getAttribute("href")).toBe("/goals");
    expect(goalsLink.getAttribute("data-active")).not.toBeNull();
    expect(profileLink.getAttribute("href")).toBe("/profile");
    expect(billingLink.getAttribute("href")).toBe("/billing");

    expect(screen.queryByRole("link", { name: "Nova meta" })).toBeNull();
    expect(screen.queryByText("Nova meta")).toBeNull();
  });

  it("renders Today and Goals & Roadmaps in English and resolves SiteHeader title for /goals/* subroutes", () => {
    mockPathname = "/goals/goal_42/roadmap";

    render(
      <NextIntlClientProvider
        locale="en"
        messages={{ Common: enCommon, Dashboard: enDashboard }}
      >
        <SidebarProvider>
          <AppSidebar user={sampleUser} />
          <SiteHeader />
        </SidebarProvider>
      </NextIntlClientProvider>,
    );

    expect(screen.getByRole("link", { name: "Today" })).toBeTruthy();
    expect(
      screen.getAllByText("Goals & Roadmaps").length,
    ).toBeGreaterThanOrEqual(2);
    expect(screen.queryByText("New goal")).toBeNull();
  });
});
