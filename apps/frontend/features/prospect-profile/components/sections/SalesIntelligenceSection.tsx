"use client";

import { Search, Banknote, ShieldAlert, Handshake, TrendingUp, Target, Users, Clock, Briefcase } from "lucide-react";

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

export function SalesIntelligenceSection({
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
  const needs = profileData.needsOpportunities;
  const financial = profileData.financialSituation;
  const competition = profileData.competition;
  const history = profileData.commercialHistory;
  const timing = profileData.timing;
  const probability = profileData.probability;
  const accessibility = profileData.accessibility;
  const urgency = profileData.urgency;
  const compatibility = profileData.compatibility;

  return (
    <>
      <ProspectColumns
        direction="information-ai"
        information={
          <div className="space-y-5">
            <InformationHeading
              title={dictionary.businessNeeds}
              description={dictionary.businessNeedsDesc}
              icon={<Search size={18} strokeWidth={1.7} />}
            />
            <div className="space-y-4 text-sm">
              {needs.categorias.confirmada.length > 0 && (
                <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
                  <p className="text-xs font-medium uppercase tracking-wide text-white/35">
                    {dictionary.confirmed}
                  </p>
                  <p className="mt-1 text-sm text-white/65">
                    {needs.categorias.confirmada.join(" | ")}
                  </p>
                  <span className="inline-flex items-center gap-1 mt-2 text-xs text-emerald-400">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500/20" />
                    Validado por IA
                  </span>
                </div>
              )}
              {needs.categorias.probable.length > 0 && (
                <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
                  <p className="text-xs font-medium uppercase tracking-wide text-white/35">
                    {dictionary.probable}
                  </p>
                  <p className="mt-1 text-sm text-white/65">
                    {needs.categorias.probable.join(" | ")}
                  </p>
                  <span className="inline-flex items-center gap-1 mt-2 text-xs text-yellow-400">
                    <span className="h-1.5 w-1.5 rounded-full bg-yellow-500/20" />
                    Probable
                  </span>
                </div>
              )}
              {needs.categorias.hipotesis.length > 0 && (
                <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
                  <p className="text-xs font-medium uppercase tracking-wide text-white/35">
                    {dictionary.hypothesis}
                  </p>
                  <p className="mt-1 text-sm text-white/65">
                    {needs.categorias.hipotesis.join(" | ")}
                  </p>
                  <span className="inline-flex items-center gap-1 mt-2 text-xs text-slate-400">
                    <span className="h-1.5 w-1.5 rounded-full bg-slate-500/20" />
                    Pendiente de validación
                  </span>
                </div>
              )}
            </div>
            {needs.fuente && (
              <div className="mt-4 pt-4 border-t border-white/10">
                <SourceTag source={needs.fuente.source} date={needs.fuente.date} />
              </div>
            )}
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
            description={dictionary.businessNeedsDesc}
            text={
              "Pregunta a la IA sobre las necesidades comerciales identificadas y el valoración de oportunidad."
            }
          />
        }
      />

      <ProspectColumns
        direction="ai-information"
        ai={
          <AIConversation
            leadId={lead.id}
            workspaceId={workspaceId}
            title={dictionary.aiButton}
            description="Situación financiera y capacidad de inversión del prospecto."
            text={
              "La IA analiza la situación financiera, facturación estimada, endeudamiento y capacidad de inversión del prospecto."
            }
          />
        }
        information={
          <div className="space-y-5">
            <InformationHeading
              title={dictionary.financialTitle}
              description="Situación financiera y capacidad de inversión del prospecto."
              icon={<Banknote size={18} strokeWidth={1.7} />}
            />
            <dl className="space-y-4 text-sm">
              <InfoRow label="Facturación estimada" value={financial.facturacionEstimada ?? "-"} />
              <InfoRow label="Evolución de ingresos" value={financial.evolucionIngresos ?? "-"} />
              <InfoRow label="Rentabilidad" value={financial.rentabilidad ?? "-"} />
              <InfoRow label="Financiación recibida" value={financial.financiacionRecibida ?? "-"} />
              <InfoRow label="Riesgo comercial" value={financial.riesgoComercial ?? "-"} />
            </dl>
            <div className="mt-4 p-4 rounded-xl border border-white/10 bg-white/[0.02]">
              <p className="text-xs font-medium uppercase tracking-wide text-white/35">
                {financial.esConfirmada ? "Confirmada" : "Estimación"}
              </p>
              <p className="mt-1 text-sm text-white/65 leading-snug">
                La IA distingue entre información financiera confirmada y estimaciones. No se inventan facturación ni presupuestos.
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
        direction="information-ai"
        information={
          <div className="space-y-5">
            <InformationHeading
              title={dictionary.competitionTitle}
              description="Competencia y posicionamiento en el mercado."
              icon={<ShieldAlert size={18} strokeWidth={1.7} />}
            />
            <dl className="space-y-4 text-sm">
              <InfoRow
                label="Principales competidores"
                value={
                  competition.principalesCompetidores?.length
                    ? competition.principalesCompetidores.join(", ")
                    : "-"
                }
              />
              <InfoRow label="Posición frente a competidores" value={competition.posicionCompetidores ?? "-"} />
              <InfoRow label="Diferenciación" value={competition.diferenciacion ?? "-"} />
              <InfoRow
                label="Ventajas competitivas"
                value={
                  competition.ventajasCompetitivas?.length
                    ? competition.ventajasCompetitivas.join(", ")
                    : "-"
                }
              />
              <InfoRow
                label="Oportunidades de diferenciación"
                value={
                  competition.oportunidadesDiferenciacion?.length
                    ? competition.oportunidadesDiferenciacion.join(", ")
                    : "-"
                }
              />
            </dl>
          </div>
        }
        informationAction={
          <div className="flex justify-start">
            <CreateProspectWorkspaceButton leadId={lead.id} />
          </div>
        }
        ai={<></>}
      />

      <ProspectColumns
        direction="ai-information"
        ai={
          <AIConversation
            leadId={lead.id}
            workspaceId={workspaceId}
            title={dictionary.aiButton}
            description="Historial y momento comercial del prospecto."
            text={
              "La IA analiza el historial comercial, contactos anteriores y el momento adecuado para acercarse al prospecto."
            }
          />
        }
        information={
          <div className="space-y-5">
            <InformationHeading
              title={dictionary.commercialHistoryTitle}
              description="Historial y momento comercial del prospecto."
              icon={<Handshake size={18} strokeWidth={1.7} />}
            />
            <dl className="space-y-4 text-sm">
              <InfoRow label="Última actividad conocida" value={history.ultimaActividad ?? "-"} />
              <InfoRow label="Interés manifestado" value={history.interésManifestado ?? "-"} />
              <InfoRow label="Próxima oportunidad de contacto" value={history.proximaOportunidadContacto ?? "-"} />
            </dl>
            <div className="mt-4 p-4 rounded-xl border border-white/10 bg-white/[0.02]">
              <p className="text-xs font-medium uppercase tracking-wide text-white/35">
                Contactos anteriores
              </p>
              <p className="mt-1 text-sm text-white/65 leading-snug">
                {history.contactosAnteriores?.length ? history.contactosAnteriores.join(", ") : "Sin contactos registrados"}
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
        direction="information-ai"
        information={
          <div className="space-y-5">
            <InformationHeading
              title={dictionary.timingTitle}
              description="¿Es buen momento para contactar?"
              icon={<TrendingUp size={18} strokeWidth={1.7} />}
            />
            <dl className="space-y-4 text-sm">
              <InfoRow label="Empresa creciendo" value={timing.empresaCreciendo === true ? "Sí" : timing.empresaCreciendo === false ? "No" : "Indeterminado"} />
              <InfoRow label="Empresa reorganizándose" value={timing.empresaReorganizandose === true ? "Sí" : timing.empresaReorganizandose === false ? "No" : "Indeterminado"} />
              <InfoRow label="Empresa invirtiendo" value={timing.empresaInvirtiendo === true ? "Sí" : timing.empresaInvirtiendo === false ? "No" : "Indeterminado"} />
              <InfoRow label="Empresa en dificultades" value={timing.empresaDificultades === true ? "Sí" : timing.empresaDificultades === false ? "No" : "Indeterminado"} />
            </dl>
            {timing.razonTiming && (
              <div className="mt-4 p-4 rounded-xl border border-white/10 bg-white/[0.02]">
                <p className="text-xs font-medium uppercase tracking-wide text-white/35">Razonamiento</p>
                <p className="mt-1 text-sm text-white/65 leading-snug">{timing.razonTiming}</p>
              </div>
            )}
          </div>
        }
        ai={
          <AIConversation
            leadId={lead.id}
            workspaceId={workspaceId}
            title={dictionary.aiButton}
            description="Análisis de timing comercial."
            text="Pregunta a la IA sobre el mejor momento para contactar a este prospecto."
          />
        }
      />

      <ProspectColumns
        direction="ai-information"
        ai={
          <AIConversation
            leadId={lead.id}
            workspaceId={workspaceId}
            title={dictionary.aiButton}
            description="Probabilidad estimada de compra."
            text="Pregunta a la IA sobre la probabilidad de compra y los factores que la influyen."
          />
        }
        information={
          <div className="space-y-5">
            <InformationHeading
              title={dictionary.probabilityTitle}
              description="Probabilidad estimada de compra."
              icon={<Target size={18} strokeWidth={1.7} />}
            />
            <dl className="space-y-4 text-sm">
              <InfoRow label="Probabilidad" value={probability.probabilidad} />
              <InfoRow label="Es estadística validada" value={probability.esEstadisticaValidada ? "Sí" : "No"} />
            </dl>
            {probability.razon && (
              <div className="mt-4 p-4 rounded-xl border border-white/10 bg-white/[0.02]">
                <p className="text-xs font-medium uppercase tracking-wide text-white/35">Razonamiento</p>
                <p className="mt-1 text-sm text-white/65 leading-snug">{probability.razon}</p>
              </div>
            )}
          </div>
        }
      />

      <ProspectColumns
        direction="information-ai"
        information={
          <div className="space-y-5">
            <InformationHeading
              title={dictionary.accessibilityTitle}
              description="Accesibilidad al decisor."
              icon={<Users size={18} strokeWidth={1.7} />}
            />
            <dl className="space-y-4 text-sm">
              <InfoRow label="Sabe quién decide" value={accessibility.sabeQuienDecide ? "Sí" : "No"} />
              <InfoRow label="Tiene acceso al decisor" value={accessibility.tieneAccesoDecisor ? "Sí" : "No"} />
              <InfoRow label="Gatekeeper identificado" value={accessibility.gatekeeperIdentificado ? "Sí" : "No"} />
            </dl>
          </div>
        }
        ai={
          <AIConversation
            leadId={lead.id}
            workspaceId={workspaceId}
            title={dictionary.aiButton}
            description="Accesibilidad al decisor."
            text="Pregunta a la IA sobre cómo acceder al decisor y superar al gatekeeper."
          />
        }
      />

      <ProspectColumns
        direction="ai-information"
        ai={
          <AIConversation
            leadId={lead.id}
            workspaceId={workspaceId}
            title={dictionary.aiButton}
            description="Urgencia de necesidad del prospecto."
            text="Pregunta a la IA sobre la urgencia de las necesidades del prospecto."
          />
        }
        information={
          <div className="space-y-5">
            <InformationHeading
              title={dictionary.urgencyTitle}
              description="Urgencia de necesidad del prospecto."
              icon={<Clock size={18} strokeWidth={1.7} />}
            />
            <dl className="space-y-4 text-sm">
              <InfoRow label="Problema urgente" value={urgency.problemaUrgente === true ? "Sí" : urgency.problemaUrgente === false ? "No" : "Indeterminado"} />
              <InfoRow label="Necesidad futura" value={urgency.necesidadFutura === true ? "Sí" : urgency.necesidadFutura === false ? "No" : "Indeterminado"} />
            </dl>
            {urgency.razonUrgencia && (
              <p className="mt-2 text-sm text-white/65 leading-snug">{urgency.razonUrgencia}</p>
            )}
          </div>
        }
      />

      <ProspectColumns
        direction="information-ai"
        information={
          <div className="space-y-5">
            <InformationHeading
              title={dictionary.compatibilityTitle}
              description="Compatibilidad comercial con los productos ofrecidos."
              icon={<Briefcase size={18} strokeWidth={1.7} />}
            />
            <dl className="space-y-4 text-sm">
              <InfoRow label="Encaja con productos" value={compatibility.encajaProductos === true ? "Sí" : compatibility.encajaProductos === false ? "No" : "Indeterminado"} />
            </dl>
            {compatibility.razonCompatibilidad && (
              <p className="mt-2 text-sm text-white/65 leading-snug">{compatibility.razonCompatibilidad}</p>
            )}
          </div>
        }
        ai={
          <AIConversation
            leadId={lead.id}
            workspaceId={workspaceId}
            title={dictionary.aiButton}
            description="Compatibilidad comercial."
            text="Pregunta a la IA sobre la compatibilidad entre las necesidades del prospecto y los productos ofrecidos."
          />
        }
      />
    </>
  );
}
