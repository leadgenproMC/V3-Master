"use client";

import {
  BarChart3,
  CalendarDays,
  Database,
  LayoutDashboard,
  Megaphone,
  Plug,
  Search,
  X,
  Zap,
} from "lucide-react";
import { usePathname } from "next/navigation";

import SidebarItem from "./SidebarItem";

interface WorkspaceSidebarProps {
  locale: string;
  workspaceId: string;
  mobileOpen?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  onMobileClose?: () => void;
}

export default function WorkspaceSidebar({
  locale,
  workspaceId,
  mobileOpen = false,
  onExpandedChange,
  onMobileClose,
}: WorkspaceSidebarProps) {
  const base = `/${locale}/workspace/${workspaceId}`;
  const isStatisticsActive = usePathname() === `${base}/statistics`;

  return (
    <>
      {mobileOpen && (
        <button
          type="button"
          aria-label="Cerrar navegación"
          onClick={onMobileClose}
          className="
            fixed
            inset-0
            z-40
            bg-black/60
            backdrop-blur-sm
            lg:hidden
          "
        />
      )}

      <aside
        onMouseEnter={() => onExpandedChange?.(true)}
        onMouseLeave={() => onExpandedChange?.(false)}
        className={`
          fixed
          left-0
          top-16
          z-50
          h-[calc(100vh-4rem)]
          w-64
          overflow-hidden
          border-r
          border-white/10
          bg-[#09090b]
          group/sidebar
          transition-transform
          duration-200
          ease-out

          lg:w-20
          lg:hover:w-64
          lg:transition-[width]

          ${
            mobileOpen
              ? "translate-x-0"
              : "-translate-x-full lg:translate-x-0"
          }
        `}
      >
        <div
          className="
            flex
            h-14
            items-center
            justify-between
            border-b
            border-white/10
            px-4
            lg:hidden
          "
        >
          <span className="text-sm font-semibold text-white">
            Navegación
          </span>

          <button
            type="button"
            aria-label="Cerrar navegación"
            onClick={onMobileClose}
            className="
              flex
              h-9
              w-9
              items-center
              justify-center
              rounded-lg
              border
              border-white/10
              text-white/60
              transition
              hover:bg-white/[0.05]
              hover:text-white
            "
          >
            <X size={18} />
          </button>
        </div>

        <nav
          className="
            flex
            h-[calc(100%-3.5rem)]
            flex-col
            gap-1
            overflow-y-auto
            px-3
            py-4
          "
        >
          <SidebarItem
            icon={
              <Zap
                size={18}
                strokeWidth={1.6}
              />
            }
            label="Generator Leads"
            href={`${base}/generator-leads`}
            collapsed
            onNavigate={onMobileClose}
          />

          <SidebarItem
            icon={
              <Database
                size={18}
                strokeWidth={1.6}
              />
            }
            label="Leads Finder"
            href={`${base}/leads`}
            collapsed
            onNavigate={onMobileClose}
          />

          <SidebarItem
            icon={
              <Megaphone
                size={18}
                strokeWidth={1.6}
              />
            }
            label="Campaigns"
            href={`${base}/campaign`}
            collapsed
            onNavigate={onMobileClose}
          />

          <SidebarItem
            icon={
              <BarChart3
                size={18}
                strokeWidth={1.6}
              />
            }
            label="Analytics"
            href={`${base}/analytics`}
            collapsed
            onNavigate={onMobileClose}
          />

          <SidebarItem
            icon={
              <BarChart3
                size={18}
                strokeWidth={1.6}
              />
            }
            label="Stadistics"
            href={`${base}/statistics`}
            active={isStatisticsActive}
            collapsed
            onNavigate={onMobileClose}
          />

          <SidebarItem
            icon={
              <Search
                size={18}
                strokeWidth={1.6}
              />
            }
            label="Mercados"
            href={`${base}/markets`}
            collapsed
            onNavigate={onMobileClose}
          />

          <SidebarItem
            icon={
              <LayoutDashboard
                size={18}
                strokeWidth={1.6}
              />
            }
            label="Dashboard"
            href={`${base}/dashboard`}
            active={!isStatisticsActive}
            collapsed
            onNavigate={onMobileClose}
          />

          <div className="border-t border-white/10 pt-3" />

          <SidebarItem
            icon={
              <CalendarDays
                size={18}
                strokeWidth={1.6}
              />
            }
            label="Calendar"
            href={`${base}/calendar`}
            collapsed
            onNavigate={onMobileClose}
          />

          <SidebarItem
            icon={
              <Plug
                size={18}
                strokeWidth={1.6}
              />
            }
            label="Integration"
            href={`${base}/integration`}
            collapsed
            onNavigate={onMobileClose}
          />

          <div className="pt-3">
            <SidebarItem
              icon={
                <Zap
                  size={18}
                  strokeWidth={1.6}
                />
              }
              label="Planes"
              href={`/${locale}/precios`}
              collapsed
              accent
              onNavigate={onMobileClose}
            />
          </div>
        </nav>
      </aside>
    </>
  );
}
