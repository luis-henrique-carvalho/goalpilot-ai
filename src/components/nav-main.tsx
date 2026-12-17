"use client";

import type { ReactNode } from "react";
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { Link } from "@/i18n/navigation";

export interface NavMainItem {
  title: string;
  url: string;
  icon?: ReactNode;
  isActive?: boolean;
}

/**
 * Primary navigation links rendered inside the application sidebar.
 */
export function NavMain({
  items,
  label,
}: {
  items: NavMainItem[];
  label?: string;
}) {
  return (
    <SidebarGroup>
      {label ? (
        <SidebarGroupLabel className="rotulo">{label}</SidebarGroupLabel>
      ) : null}
      <SidebarGroupContent>
        <SidebarMenu>
          {items.map((item) => (
            <SidebarMenuItem key={item.url}>
              <SidebarMenuButton
                tooltip={item.title}
                isActive={item.isActive}
                className="min-h-11 text-[15px]"
                render={<Link href={item.url} />}
              >
                {item.icon}
                <span>{item.title}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}
