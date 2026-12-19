"use client";

import Link from "next/link";

interface SidebarItemProps {
  icon: React.ReactNode;
  label: string;
  href: string;
  active?: boolean;
  collapsed?: boolean;
  accent?: boolean;
  onNavigate?: () => void;
}

export default function SidebarItem({
  icon,
  label,
  href,
  active = false,
  collapsed = false,
  accent = false,
  onNavigate,
}: SidebarItemProps) {
  return (
    <Link
      href={href}
      title={collapsed ? label : undefined}
      onClick={onNavigate}
      className={`
        group
        flex
        min-h-10
        w-full
        items-center
        justify-start
        gap-3
        overflow-hidden
        rounded-lg
        border
        px-3
        transition-all
        duration-200
        ease-out

        ${
          active
            ? "border-white/[0.08] bg-white/[0.06] text-white"
            : accent
              ? "border-[#6000CF]/20 bg-[#6000CF]/[0.08] text-[#6000CF] hover:border-[#6000CF]/30 hover:bg-[#6000CF]/[0.12]"
              : "border-transparent text-white/60 hover:border-white/[0.06] hover:bg-white/[0.04] hover:text-white"
        }
      `}
    >
      <span
        className={`
          flex
          h-8
          w-8
          shrink-0
          items-center
          justify-center
          rounded-md
          transition-colors
          duration-200

          ${
            active
              ? "text-white"
              : accent
                ? "text-[#6000CF]"
                : "text-white/50 group-hover:text-white/80"
          }
        `}
      >
        {icon}
      </span>

      <span
        className={`
          min-w-0
          truncate
          whitespace-nowrap
          text-sm
          transition-all
          duration-200

          ${
            collapsed
              ? "max-w-[180px] opacity-100 lg:max-w-0 lg:opacity-0 lg:group-hover/sidebar:max-w-[180px] lg:group-hover/sidebar:opacity-100"
              : "max-w-[180px] opacity-100"
          }
        `}
      >
        {label}
      </span>
    </Link>
  );
}
