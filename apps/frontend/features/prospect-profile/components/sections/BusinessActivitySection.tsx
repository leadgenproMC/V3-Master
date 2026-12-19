"use client";

import { Activity, Zap, Globe } from "lucide-react";

import {
  ProspectColumns,
  InformationHeading,
  InfoRow,
  TagBadge,
  SourceTag,
  ConfidenceBadge,
  AIConversation,
} from "../base";
import CreateProspectWorkspaceButton from "@/features/prospect-workspace/components/CreateProspectWorkspaceButton";

export function BusinessActivitySection({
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
  const activities = profileData.companyActivity;
  const signals = profileData.buyingSignals;
  const tech = profileData.techStack;

  return (
    <>
      <ProspectColumns
        direction="information-ai"
        ai={
          <AIConversation
            leadId={lead.id}
            workspaceId={workspaceId}
            title={dictionary.aiButton}
            description={dictionary.companyActivityDesc}
            text={
              "La IA detecta cambios en la actividad de la empresa: contrataciones, expansiones, inversiones y lanzamientos."
            }
          />
        }
        information={
          <div className="space-y-5">
            <InformationHeading
              title={dictionary.companyActivity}
              description={dictionary.companyActivityDesc}
              icon={<Activity size={18} strokeWidth={1.7} />}
            />
            {activities.length > 0 ? (
              <div className="space-y-4 text-sm">
                {activities.map((activity: any, idx: number) => (
                  <div key={idx} className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-medium uppercase tracking-wide text-white/35">
                          {activity.evento}
                        </p>
                        <p className="mt-1 text-sm text-white/65 leading-snug">
                          {activity.descripcion}
                        </p>
                        <div className="mt-2 flex items-center gap-2 text-[10px] text-white/40">
                          <TagBadge>{activity.relevancia}</TagBadge>
                          <SourceTag source={activity.fuente} date={activity.fecha} />
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-4 text-sm">
                <p className="text-sm text-white/65">
                  No se han detectado actividades relevantes en las fuentes públicas consultadas.
                </p>
              </div>
            )}
            <div className="mt-4 p-4 rounded-xl border border-white/10 bg-white/[0.02]">
              <p className="text-xs font-medium uppercase tracking-wide text-white/35">
                Clasificación de actividad
              </p>
              <p className="mt-1 text-sm text-white/65 leading-snug">
                <TagBadge>{dictionary.stable}</TagBadge>
                <span className="ml-2 text-sm text-white/65">
                  La actividad de la empresa se clasifica según las fuentes públicas consultadas. La ausencia de información pública no implica inactividad.
                </span>
              </p>
            </div>
          </div>
        }
        informationAction={
          <div className="flex justify-end">
            <CreateProspectWorkspaceButton leadId={lead.id} />
          </div>
        }
      />

      <ProspectColumns
        direction="ai-information"
        information={
          <div className="space-y-5">
            <InformationHeading
              title={dictionary.buyingSignals}
              description={dictionary.buyingSignalsDesc}
              icon={<Zap size={18} strokeWidth={1.7} />}
            />
            {signals.length > 0 ? (
              <div className="space-y-4 text-sm">
                {signals.map((signal: any, idx: number) => (
                  <div key={idx} className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
                    <p className="text-xs font-medium uppercase tracking-wide text-white/35">
                      {signal.senal}
                    </p>
                    <p className="mt-1 text-sm text-white/65">{signal.oportunidad}</p>
                    <div className="mt-3 flex flex-wrap gap-2 text-xs">
                      <span className="flex items-center gap-1 text-white/40">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500/20 text-emerald-300" />
                        {signal.fecha}
                      </span>
                      <span className="flex items-center gap-1 text-white/40">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500/20 text-emerald-300" />
                        {signal.fuente}
                      </span>
                      <ConfidenceBadge level={signal.certeza} />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-4 text-sm">
                <p className="text-sm text-white/65">
                  No se han detectado señales de compra en las fuentes públicas consultadas.
                </p>
              </div>
            )}
            <div className="mt-4 p-4 rounded-xl border border-white/10 bg-white/[0.02]">
              <p className="text-xs font-medium uppercase tracking-wide text-white/35">
                Oportunidad identificada
              </p>
              <p className="mt-1 text-sm text-white/65 leading-snug">
                La empresa puede mostrar señales de expansión o contratación que indican necesidad de nuevas herramientas de prospección y automatización.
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
            description={dictionary.buyingSignalsDesc}
            text={
              "Pregunta a la IA sobre las señales de compra y las oportunidades comerciales de este prospecto."
            }
          />
        }
      />

      <ProspectColumns
        direction="information-ai"
        ai={
          <AIConversation
            leadId={lead.id}
            workspaceId={workspaceId}
            title={dictionary.aiButton}
            description={dictionary.techSalesMarketingDesc}
            text={
              "La IA analiza el stack tecnológico, los proveedores, la presencia de ventas y marketing, y la competencia."
            }
          />
        }
        information={
          <div className="space-y-5">
            <InformationHeading
              title={dictionary.techSalesMarketing}
              description={dictionary.techSalesMarketingDesc}
              icon={<Globe size={18} strokeWidth={1.7} />}
            />
            <dl className="space-y-4 text-sm">
              <InfoRow
                label={dictionary.technology}
                value={
                  tech.softwarePlataformas?.length
                    ? tech.softwarePlataformas.join(", ")
                    : "En análisis"
                }
              />
              <InfoRow
                label={dictionary.suppliers}
                value={
                  tech.proveedoresIdentificados?.length
                    ? tech.proveedoresIdentificados.join(", ")
                    : "Por identificar"
                }
              />
              <InfoRow
                label={dictionary.salesChannels}
                value={
                  tech.crmErp?.length
                    ? tech.crmErp.join(", ")
                    : "En investigación"
                }
              />
              <InfoRow
                label={dictionary.marketingPresence}
                value={tech.usandoIA === true ? "Utiliza IA" : "Pendiente"}
              />
            </dl>
            <div className="mt-4 p-4 rounded-xl border border-white/10 bg-white/[0.02]">
              <p className="text-xs font-medium uppercase tracking-wide text-white/35">
                Competencia
              </p>
              <p className="mt-1 text-sm text-white/65 leading-snug">
                El análisis competitivo se construye a partir de la información pública del sector y de la presencia digital de la empresa.
              </p>
            </div>
          </div>
        }
        informationAction={
          <div className="flex justify-end">
            <CreateProspectWorkspaceButton leadId={lead.id} />
          </div>
        }
      />
    </>
  );
}
