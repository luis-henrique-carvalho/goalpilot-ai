"use client";

import type { ComponentProps } from "react";
import {
  CompassIcon,
  CreditCardIcon,
  HomeIcon,
  RouteIcon,
  SunMediumIcon,
  UserRoundIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { NavMain } from "@/components/nav-main";
import { NavSecondary } from "@/components/nav-secondary";
import { NavUser } from "@/components/nav-user";
import { Separator } from "@/components/ui/separator";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { Link, usePathname } from "@/i18n/navigation";
import type { SessionUser } from "@/lib/auth/session.types";
import { getAppConfig } from "@/lib/shared/app-config";

interface AppSidebarProps extends ComponentProps<typeof Sidebar> {
  user: SessionUser;
}

/**
 * Authenticated application sidebar with consolidated Today and Goals & Roadmaps navigation
 * and footer links for Profile and Billing.
 */
export function AppSidebar({ user, ...props }: AppSidebarProps) {
  const pathname = usePathname();
  const tCommon = useTranslations("Common");
  const tDashboard = useTranslations("Dashboard");

  const navMain = [
    {
      title: tDashboard("sidebar.dashboard"),
      url: "/dashboard",
      icon: <SunMediumIcon aria-hidden="true" />,
      isActive: pathname === "/dashboard" || pathname.startsWith("/dashboard/"),
    },
    {
      title: tCommon("nav.goals"),
      url: "/goals",
      icon: <RouteIcon aria-hidden="true" />,
      isActive: pathname === "/goals" || pathname.startsWith("/goals/"),
    },
  ];

  const navSecondary = [
    {
      title: tDashboard("sidebar.home"),
      url: "/",
      icon: <HomeIcon aria-hidden="true" />,
    },
  ];

  return (
    <Sidebar collapsible="offcanvas" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              className="min-h-12 data-[slot=sidebar-menu-button]:p-1.5!"
              render={<Link href="/dashboard" />}
            >
              <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <CompassIcon className="size-4" aria-hidden="true" />
              </div>
              <span className="font-display text-base font-bold tracking-tight">
                {tCommon("brandName", { appName: getAppConfig().name })}
              </span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={navMain} label={tDashboard("sidebar.navigation")} />
        <NavSecondary items={navSecondary} className="mt-auto" />
      </SidebarContent>
      <SidebarFooter className="border-t border-border">
        <NavUser user={user} />
        <div className="flex items-center gap-3 px-2 text-[var(--t-rotulo)] text-muted-foreground">
          <Link
            href="/profile"
            className="inline-flex min-h-11 items-center gap-1.5 transition-colors hover:text-foreground"
          >
            <UserRoundIcon className="size-3.5" aria-hidden="true" />
            <span>{tCommon("nav.profile")}</span>
          </Link>
          <Separator orientation="vertical" className="h-4" />
          <Link
            href="/billing"
            className="inline-flex min-h-11 items-center gap-1.5 transition-colors hover:text-foreground"
          >
            <CreditCardIcon className="size-3.5" aria-hidden="true" />
            <span>{tCommon("nav.billing")}</span>
          </Link>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
