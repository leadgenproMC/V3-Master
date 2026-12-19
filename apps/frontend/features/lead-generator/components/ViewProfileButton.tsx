"use client";

import Link from "next/link";

interface ViewProfileButtonProps {
  leadId: string;
}

export default function ViewProfileButton({
  leadId,
}: ViewProfileButtonProps) {
  return (
    <Link
      href={`/es/leads/prospecto/${leadId}`}
      className="
        inline-flex
        items-center
        gap-1.5
        rounded-lg
        border
        border-white/10
        bg-white/[0.03]
        px-2
        py-1
        text-xs
        text-zinc-300
        transition-all
        hover:border-[#6000FC]/40
        hover:text-[#6000FC]
      "
    >
      Ver perfil
    </Link>
  );
}
