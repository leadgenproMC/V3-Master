"use client";

import { ChevronRight, X } from "lucide-react";
import Link from "next/link";

interface PanelLeadProps {
  lead: {
    id: string;
    companyName: string | null;
    niche: string | null;
    location: string | null;
    website: string | null;
    email: string | null;
    phone: string | null;
    qualification: string | null;
    status: string | null;
    createdAt: string;
  };
  locale: string;
  dictionary: Record<string, any>;
  onViewProfile?: (leadId: string) => void;
}

export function PanelLead({
  lead,
  locale,
  dictionary,
  onViewProfile,
}: PanelLeadProps) {
  const t = (key: string, fallback: string) =>
    dictionary.panelLeads?.[key] ?? fallback;

  return (
    <div className="rounded-xl border border-white/10 bg-zinc-900 p-4 mb-4">
      <div className="mb-3">
        <p className="text-sm font-medium text-white truncate">
          {lead.companyName ?? t("leadWithoutName", "Empresa sin nombre")}
        </p>
        <p className="text-xs text-zinc-500">
          {lead.niche ?? "—"}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2 mb-3">
        <div className="flex flex-col gap-1">
          <span className="text-[10px] uppercase tracking-wider text-zinc-500">
            {t("website", "Sitio web")}
          </span>
          <span className="text-xs text-zinc-300 truncate">
            {lead.website ?? "—"}
          </span>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-[10px] uppercase tracking-wider text-zinc-500">
            {t("email", "Email")}
          </span>
          <span className="text-xs text-zinc-300 truncate">
            {lead.email ?? "—"}
          </span>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-[10px] uppercase tracking-wider text-zinc-500">
            {t("phone", "Teléfono")}
          </span>
          <span className="text-xs text-zinc-300 truncate">
            {lead.phone ?? "—"}
          </span>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-[10px] uppercase tracking-wider text-zinc-500">
            {t("qualification", "Calificación")}
          </span>
          <span className={`text-xs font-medium ${
            lead.qualification === "Alta oportunidad"
              ? "text-[#0CB740]"
              : lead.qualification === "Oportunidad"
                ? "text-[#6000FC]"
                : "text-zinc-400"
          }`}>
            {lead.qualification ?? "—"}
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between pt-3 border-t border-white/5">
        <div className="flex items-center gap-2">
          <span className="text-[10px] uppercase tracking-wider text-zinc-500">
            {t("status", "Estado")}
          </span>
          <span className="text-xs text-zinc-300">
            {lead.status ?? "—"}
          </span>
        </div>
        {onViewProfile && (
          <button
            type="button"
            onClick={() => onViewProfile(lead.id)}
            className="
              inline-flex
              items-center
              gap-1.5
              rounded-lg
              border
              border-white/10
              bg-white/[0.03]
              px-2
              py-1.5
              text-xs
              text-zinc-300
              transition-all
              hover:border-[#6000FC]/40
              hover:text-[#6000FC]
            "
          >
            {t("viewDetails", "Ver perfil")} <ChevronRight size={12} />
          </button>
        )}
      </div>
    </div>
  );
}

interface PanelLeadsProps {
  leads: {
    id: string;
    companyName: string | null;
    niche: string | null;
    location: string | null;
    website: string | null;
    email: string | null;
    phone: string | null;
    qualification: string | null;
    status: string | null;
    createdAt: string;
  }[];
  locale: string;
  dictionary: Record<string, any>;
  onViewProfile?: (leadId: string) => void;
  onClose: () => void;
  mode?: "horizontal" | "sheet";
}

export default function PanelLeads({
  leads,
  locale,
  dictionary,
  onViewProfile,
  onClose,
  mode = "sheet",
}: PanelLeadsProps) {
  const t = (key: string, fallback: string) =>
    dictionary.panelLeads?.[key] ?? fallback;

  if (mode === "horizontal") {
    return (
      <div className="
        min-w-0
        overflow-hidden
        rounded-xl
        border
        border-white/10
        bg-[#030011]
        p-4
      ">
        <div className="mb-4">
          <h3 className="text-sm font-semibold text-white">
            {t("title", "Panel Leads")}
          </h3>
          <p className="text-[10px] text-zinc-500">
            {t("subtitle", "Información básica del prospecto")}
          </p>
        </div>

        <div className="
          flex
          flex-col
          gap-3
          lg:flex-row
          lg:gap-4
          overflow-x-auto
          lg:overflow-x-auto
          scrollbar-hide
        ">
          {leads.length === 0 ? (
            <div className="
              flex
              flex-col
              items-center
              justify-center
              py-8
              lg:py-12
              text-center
              min-w-[200px]
            ">
              <p className="text-sm text-zinc-500">
                {t("noLeads", "Aún no hay leads generados")}
              </p>
            </div>
          ) : (
            leads.map((lead) => (
              <PanelLead
                key={lead.id}
                lead={lead}
                locale={locale}
                dictionary={dictionary}
                onViewProfile={onViewProfile}
              />
            ))
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="
      fixed
      right-0
      top-20
      z-50
      w-full
      max-w-[420px]
      h-[calc(100vh-5rem)]
      min-h-0
      overflow-hidden
      rounded-2xl
      border
      border-white/10
      bg-[#030011]
      shadow-2xl
      flex
      flex-col
    ">
      <div className="
        flex
        shrink-0
        items-center
        justify-between
        border-b
        border-white/10
        px-5
        py-4
        bg-[#030011]
      ">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#6000FC]/30 bg-[#6000FC]/[0.10] text-[#6000FC]">
            <ChevronRight size={16} strokeWidth={1.7} />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">
              {t("title", "Panel Leads")}
            </h3>
            <p className="text-[10px] text-zinc-500">
              {t("subtitle", "Información básica del prospecto")}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar panel"
          className="
            rounded-lg
            p-1.5
            text-zinc-500
            transition-colors
            hover:bg-white/[0.05]
            hover:text-white
          "
        >
          <X size={16} strokeWidth={1.7} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-5">
        {leads.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <p className="text-sm text-zinc-500 mb-4">
              {t("noLeads", "Aún no hay leads generados")}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {leads.map((lead) => (
              <PanelLead
                key={lead.id}
                lead={lead}
                locale={locale}
                dictionary={dictionary}
                onViewProfile={onViewProfile}
              />
            ))}
          </div>
        )}
      </div>

      <div className="
        shrink-0
        border-t
        border-white/5
        px-5
        py-4
        bg-[#030011]
      ">
        <Link
          href={`/es/leads`}
          className="
            flex
            w-full
            items-center
            justify-center
            gap-2
            rounded-xl
            border
            border-[#0CB740]/50
            bg-[#0CB740]/[0.16]
            px-6
            py-3
            font-medium
            text-white
            transition-all
            duration-300
            hover:border-[#6000FC]/60
            hover:bg-[#6000FC]/[0.16]
            hover:text-white
          "
        >
          {t("viewDetails", "Ver perfil completo")}
        </Link>
      </div>
    </div>
  );
}
