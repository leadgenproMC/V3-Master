"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import LeadGeneratorAITrigger from "@/features/lead-generator/components/LeadGeneratorAITrigger";
import ViewProfileButton from "@/features/lead-generator/components/ViewProfileButton";
import type { GeneratedLeadReadDTO } from "@/features/lead-generator/dto/generated-lead-read.dto";

interface GeneratedLeadsProps {
  workspaceId: string;
  locale: string;
  refreshKey: number;
  aiOpen: boolean;
  onAIToggle: () => void;
  dictionary: Record<string, any>;
  aiDictionary: Record<string, any>;
  onLeadsLoad?: (leads: GeneratedLeadReadDTO[]) => void;
}

export default function GeneratedLeads({
  workspaceId,
  locale,
  refreshKey,
  aiOpen,
  onAIToggle,
  dictionary,
  aiDictionary,
  onLeadsLoad,
}: GeneratedLeadsProps) {
  const router = useRouter();

  const [leads, setLeads] = useState<GeneratedLeadReadDTO[]>([]);

  async function loadLeads() {
    try {
      const response = await fetch("/api/leads/generated", {
        cache: "no-store",
      });

      if (!response.ok) {
        return;
      }

      const data = await response.json();

      const loadedLeads =
        Array.isArray(data.leads)
          ? data.leads
          : [];

      setLeads(loadedLeads);
      onLeadsLoad?.(loadedLeads);
    } catch (error) {
      console.error(
        "Error cargando leads generados de las últimas 24 horas:",
        error,
      );
    }
  }

  useEffect(() => {
    if (!workspaceId) {
      return;
    }

    loadLeads();
  }, [workspaceId, refreshKey]);

  if (leads.length === 0) {
    return null;
  }

  return (
    <div
      className="
        mt-10
        rounded-2xl
        border
        border-white/10
        bg-white/[0.025]
        p-4
        sm:p-6
      "
    >
      <div
        className="
          mb-5
          flex
          items-start
          justify-between
          gap-4
        "
      >
        <div className="min-w-0">
          <h3 className="text-lg font-semibold text-white">
            {dictionary.title}
          </h3>

          <p className="mt-1 text-sm text-zinc-400">
            {dictionary.subtitle}
          </p>
        </div>

        <div className="shrink-0">
          <LeadGeneratorAITrigger
            open={aiOpen}
            onClick={onAIToggle}
            dictionary={aiDictionary}
          />
        </div>
      </div>

      <div className="space-y-3">
        {leads.map((lead) => (
          <div
            key={lead.id}
            className="
              rounded-xl
              border
              border-white/10
              bg-white/[0.03]
              p-4
              transition-all
              duration-200
              ease-out
              hover:border-[#6000FC]/50
              hover:bg-[#6000FC]/[0.10]
            "
          >
            <div
              className="
                flex
                flex-col
                gap-3
                md:flex-row
                md:items-center
                md:justify-between
              "
            >
              <div className="min-w-0">
                <p className="truncate font-medium text-white">
                  {lead.companyName ?? dictionary.leadWithoutName}
                </p>

                <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-zinc-400">
                  {lead.niche && (
                    <span>{lead.niche}</span>
                  )}

                  {lead.location && (
                    <span>{lead.location}</span>
                  )}

                  {lead.email && (
                    <span>{lead.email}</span>
                  )}
                </div>
              </div>

              
              <div className="shrink-0">
                <ViewProfileButton leadId={lead.id} />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-8 flex justify-center sm:mt-12">
        <button
          type="button"
          onClick={() =>
            router.push(
              `/${locale}/workspace/${workspaceId}/leads`,
            )
          }
          className="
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
            ease-out
            hover:border-[#6000FC]/60
            hover:bg-[#6000FC]/[0.16]
            hover:text-white
          "
        >
          {dictionary.button}
        </button>
      </div>
    </div>
  );
}





