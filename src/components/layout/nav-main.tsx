"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, ChartColumn, FilePlus, FileText, Landmark, ShieldCheck, type LucideIcon } from "lucide-react";
import type { Role } from "@/generated/prisma/client";
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";

type NavItem = { href: string; label: string; icon: LucideIcon; roles: Role[] };

const ALL_ROLES: Role[] = ["SOLICITANTE", "SUPERVISOR", "FINANZAS"];

/**
 * Navegación por rol. Ocultar una opción es solo en front
 * la seguridad real está en requireRole() dentro de cada página.
 */
const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: "Solicitudes",
    items: [
      { href: "/solicitudes", label: "Mis solicitudes", icon: FileText, roles: ALL_ROLES },
      { href: "/solicitudes/nueva", label: "Nueva solicitud", icon: FilePlus, roles: ALL_ROLES },
    ],
  },
  {
    label: "Gestión",
    items: [
      { href: "/autorizaciones", label: "Autorizaciones", icon: ShieldCheck, roles: ["SUPERVISOR"] },
      { href: "/finanzas", label: "Bandeja de Finanzas", icon: Landmark, roles: ["FINANZAS"] },
      { href: "/presupuesto", label: "Presupuesto 2027", icon: ChartColumn, roles: ["SUPERVISOR", "FINANZAS"] },
    ],
  },
  {
    label: "Cuenta",
    items: [{ href: "/notificaciones", label: "Notificaciones", icon: Bell, roles: ALL_ROLES }],
  },
];

/** El enlace activo es el más específico que coincide: /solicitudes/nueva no activa también "Mis solicitudes". */
function findActiveHref(pathname: string, hrefs: string[]): string | undefined {
  return hrefs
    .filter((href) => pathname === href || pathname.startsWith(`${href}/`))
    .sort((a, b) => b.length - a.length)[0];
}

export function NavMain({ role }: { role: Role }) {
  const pathname = usePathname();
  const { isMobile, setOpenMobile } = useSidebar();

  const groups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => item.roles.includes(role)),
  })).filter((group) => group.items.length > 0);

  const activeHref = findActiveHref(
    pathname,
    groups.flatMap((group) => group.items.map((item) => item.href)),
  );

  return (
    <>
      {groups.map((group) => (
        <SidebarGroup key={group.label}>
          <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
          <SidebarMenu>
            {group.items.map((item) => (
              <SidebarMenuItem key={item.href}>
                <SidebarMenuButton
                  isActive={item.href === activeHref}
                  tooltip={item.label}
                  render={<Link href={item.href} />}
                  // En celular el sidebar es un panel: se cierra al elegir una opción.
                  onClick={() => isMobile && setOpenMobile(false)}
                >
                  <item.icon />
                  <span>{item.label}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroup>
      ))}
    </>
  );
}
