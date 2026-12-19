"use client";

import { Users } from "lucide-react";

import {
  ProspectColumns,
  InformationHeading,
  TagBadge,
  ConfidenceBadge,
  SourceTag,
  AIConversation,
} from "../base";
import CreateProspectWorkspaceButton from "@/features/prospect-workspace/components/CreateProspectWorkspaceButton";

export function PeopleIntelligenceSection({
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
  const dm = profileData.decisionMaker;
  const gk = profileData.gatekeeper;
  const im = profileData.influenceMap;

  return (
    <ProspectColumns
      direction="ai-information"
      information={
        <div className="space-y-5">
          <InformationHeading
            title={dictionary.peopleIntelligence}
            description={dictionary.peopleIntelligenceDesc}
            icon={<Users size={18} strokeWidth={1.7} />}
          />
          <dl className="space-y-4 text-sm">
            <div className="flex items-center justify-between gap-4">
              <dt className="text-white/35">{dictionary.decisionMakers}</dt>
              <dd className="flex items-center gap-2">
                <ConfidenceBadge level={dm?.certeza ?? "hipotesis"} />
                <span className="text-white/70">{dm?.nombre ?? "No identificado"}</span>
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-white/35">{dictionary.gatekeepers}</dt>
              <dd className="flex items-center gap-2">
                <ConfidenceBadge level={gk?.certeza ?? "hipotesis"} />
                <span className="text-white/70">{gk?.nombre ?? "No identificado"}</span>
              </dd>
            </div>
            {im.economicBuyer && (
              <div className="flex items-center justify-between gap-4">
                <dt className="text-white/35">{dictionary.economicBuyers}</dt>
                <dd className="flex items-center gap-2">
                  <ConfidenceBadge level={im.economicBuyer.certeza} />
                  <span className="text-white/70">{im.economicBuyer.nombre ?? "Por definir"}</span>
                </dd>
              </div>
            )}
            {im.champion && (
              <div className="flex items-center justify-between gap-4">
                <dt className="text-white/35">{dictionary.champions}</dt>
                <dd className="flex items-center gap-2">
                  <ConfidenceBadge level={im.champion.certeza} />
                  <span className="text-white/70">{im.champion.nombre ?? "Por identificar"}</span>
                </dd>
              </div>
            )}
            {im.influencer && (
              <div className="flex items-center justify-between gap-4">
                <dt className="text-white/35">{dictionary.influencers}</dt>
                <dd className="flex items-center gap-2">
                  <ConfidenceBadge level={im.influencer.certeza} />
                  <span className="text-white/70">{im.influencer.nombre ?? "En investigación"}</span>
                </dd>
              </div>
            )}
            {im.technicalEvaluator && (
              <div className="flex items-center justify-between gap-4">
                <dt className="text-white/35">{dictionary.technicalEvaluators}</dt>
                <dd className="flex items-center gap-2">
                  <ConfidenceBadge level={im.technicalEvaluator.certeza} />
                  <span className="text-white/70">{im.technicalEvaluator.nombre ?? "Pendiente"}</span>
                </dd>
              </div>
            )}
            {im.endUser && (
              <div className="flex items-center justify-between gap-4">
                <dt className="text-white/35">{dictionary.endUsers}</dt>
                <dd className="flex items-center gap-2">
                  <ConfidenceBadge level={im.endUser.certeza} />
                  <span className="text-white/70">{im.endUser.nombre ?? "Por validar"}</span>
                </dd>
              </div>
            )}
          </dl>
          <div className="mt-4 p-4 rounded-xl border border-white/10 bg-white/[0.02]">
            <p className="text-xs font-medium uppercase tracking-wide text-white/35">
              Mapa de decisión
            </p>
            <p className="mt-1 text-sm text-white/65 leading-snug">
              Cada rol se clasifica con su nivel de certeza: confirmada, probable o hipótesis pendiente de validación.
            </p>
          </div>
        </div>
      }
      informationAction={
        <div className="flex justify-start">
          <CreateProspectWorkspaceButton leadId={lead.id} />
        </div>
      }
      ai={
        <AIConversation
          leadId={lead.id}
          workspaceId={workspaceId}
          title={dictionary.aiButton}
          description={dictionary.peopleIntelligenceDesc}
          text={
            "Pregunta a la IA sobre los decisores, gatekeepers y el mapa de influencia de esta empresa."
          }
        />
      }
    />
  );
}
