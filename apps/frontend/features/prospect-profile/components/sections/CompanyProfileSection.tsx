"use client";

import { Building2 } from "lucide-react";

import {
  ProspectColumns,
  InformationHeading,
  InfoRow,
  TagBadge,
  SourceTag,
  AIConversation,
} from "../base";
import CreateProspectWorkspaceButton from "@/features/prospect-workspace/components/CreateProspectWorkspaceButton";

export function CompanyProfileSection({
  profileData,
  dictionary,
  lead,
  workspaceId,
}: {
  profileData: any;
  dictionary: any;
  lead: any;
  workspaceId: string;
}) {
  const ci = profileData.companyIdentity;

  return (
    <ProspectColumns
      direction="information-ai"
      ai={
        <AIConversation
          leadId={lead.id}
          workspaceId={workspaceId}
          title={dictionary.aiButton}
          description={dictionary.companyProfileDesc}
          text={
            "La IA analizará el perfil de la empresa a partir de la información disponible."
          }
        />
      }
      information={
        <div className="space-y-5">
          <InformationHeading
            title={dictionary.companyProfile}
            description={dictionary.companyProfileDesc}
            icon={<Building2 size={18} strokeWidth={1.7} />}
          />
          <dl className="space-y-4 text-sm">
            <InfoRow label={dictionary.companyName} value={ci.nombreComercial ?? "-"} />
            <InfoRow label={dictionary.niche} value={ci.sector ?? "-"} />
            <InfoRow label={dictionary.location} value={ci.ubicacion ?? "-"} />
            <InfoRow label={dictionary.website} value={ci.paginaWeb ?? "-"} />
            <InfoRow label={dictionary.email} value={ci.email ?? "-"} />
            <InfoRow label={dictionary.phone} value={ci.phone ?? "-"} />
          </dl>
          <div className="mt-4 space-y-3 text-sm text-white/65">
            <div className="flex items-center gap-2">
              <TagBadge>{dictionary.status}</TagBadge>
              <span className="text-white/70">{lead.status ?? "-"}</span>
            </div>
            <div className="flex items-center gap-2">
              <TagBadge>{dictionary.qualification}</TagBadge>
              <span className="text-white/70">{lead.qualification ?? "-"}</span>
            </div>
            <div className="flex items-center gap-2">
              <TagBadge>{dictionary.created}</TagBadge>
              <span className="text-white/70">
                {new Date(lead.createdAt).toLocaleDateString()}
              </span>
            </div>
          </div>
          {ci.fuente && (
            <div className="mt-4 pt-4 border-t border-white/10">
              <SourceTag source={ci.fuente.source} date={ci.fuente.date} />
            </div>
          )}
        </div>
      }
      informationAction={
        <div className="flex justify-end">
          <CreateProspectWorkspaceButton leadId={lead.id} />
        </div>
      }
    />
  );
}
