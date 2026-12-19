import Link from "next/link";

import {
  ArrowUpRight,
} from "lucide-react";

interface PerfilDelProspectoButtonProps {
  leadId: string;
  locale: string;
  workspaceId: string;
  label: string;
}

export default function PerfilDelProspectoButton({
  leadId,
  locale,
  workspaceId,
  label,
}: PerfilDelProspectoButtonProps) {
  return (
    <Link
      href={`/${locale}/workspace/${workspaceId}/leads/prospecto/${leadId}`}
      aria-label={label}
      className="
        inline-flex
        items-center
        gap-2
        rounded-lg
        border
        border-[#6000FF]/25
        bg-[#6000FF]/[0.08]
        px-3
        py-2
        text-xs
        font-medium
        text-white/80
        transition
        hover:border-[#6000FF]/50
        hover:bg-[#6000FF]/[0.12]
      "
    >
      <ArrowUpRight size={14} strokeWidth={1.8} />
      {label}
    </Link>
  );
}
