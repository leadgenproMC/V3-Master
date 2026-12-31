import { analyzeWithAIEngineServer } from "@/core/ai-engine/server/ai-engine.server";
import { getWorkspaceTenantInfo } from "@/core/tenant/services/tenant.service";
import { buildProspectEvidence } from "@/core/ai-engine/services/build-prospect-evidence.service";
import {
  AIContextService,
  type RecoverAIContextInput,
  type RecoveredAIContext,
} from "@/core/ai-engine/persistence/service";
import type {
  ProspectAnalysisResult,
} from "@/core/ai-engine/contracts/prospect-analysis.contract";
import { prospectAnalysisResultSchema } from "@/core/ai-engine/contracts/prospect-analysis.contract";
import { getLeadApplication } from "@/features/lead-finder/application/get-lead.application";

import type {
  AnalyzeProspectInput,
  AnalyzeProspectContext,
} from "../dto/analyze-prospect.dto";
import type { DatedSource } from "../dto/prospect-profile.types";

import type {
  ProspectProfileData,
  CompanyIdentity,
  DecisionMaker,
  Gatekeeper,
  CompanyActivity,
  BuyingSignal,
  TechStack,
  CommercialMarketing,
  FinancialSituation,
  InfluenceMap,
  NeedsOpportunities,
  CompetitionPositioning,
  CommercialHistory,
  TimingCommercial,
  ProbabilityPurchase,
  Accessibility,
  UrgencyNeed,
  CompatibilityCommercial,
  AIExecutiveAssessment,
  ConfidenceLevel,
} from "../dto/prospect-profile.types";

const DEFAULT_SOURCE = "sistema_interno";

function datedSource(
  confidence: ConfidenceLevel = "hipotesis",
): DatedSource {
  return {
    source: DEFAULT_SOURCE,
    date: new Date().toISOString(),
    confidence,
  };
}

function emptyCompanyIdentity(): CompanyIdentity {
  return {
    nombreComercial: null,
    razonSocial: null,
    paginaWeb: null,
    dominios: null,
    sector: null,
    actividad: null,
    productosServicios: null,
    ubicacion: null,
    sedes: null,
    mercados: null,
    tamanoEmpresa: null,
    numEmpleados: null,
    facturacionEstimada: null,
    antiguedad: null,
    filialesMatriz: null,
    modeloNegocio: null,
    fuente: datedSource(),
  };
}

function emptyDecisionMaker(): DecisionMaker | null {
  return {
    nombre: null,
    cargo: null,
    departamento: null,
    nivelJerarquico: null,
    responsabilidadCompras: null,
    capacidadDecisionPresupuesto: null,
    influenciaContratacion: null,
    experienciaTrayectoria: null,
    antiguedadEmpresa: null,
    perfilPublico: null,
    temasEstrategicos: null,
    necesidadesObjetivos: null,
    relacionDecisores: null,
    canalesContacto: null,
    papel: "decision_maker",
    certeza: "hipotesis",
    fuente: datedSource(),
  };
}

function emptyGatekeeper(): Gatekeeper | null {
  return {
    nombre: null,
    cargo: null,
    tipo: "filtro_propuestas",
    influenciaDecisor: null,
    relacionDecisor: null,
    canalesContacto: null,
    procedimientoAcceso: null,
    certeza: "hipotesis",
    fuente: datedSource(),
  };
}

function emptyTechStack(): TechStack {
  return {
    softwarePlataformas: null,
    crmErp: null,
    tecnologiaVentaComunicacion: null,
    proveedoresIdentificados: null,
    solucionesObsoletas: null,
    incorporandoNuevasTecnologias: null,
    usandoIA: null,
    procesosManuales: null,
    sustituyendoHerramientas: null,
    fuente: datedSource(),
  };
}

function emptyCommercialMarketing(): CommercialMarketing {
  return {
    captacionClientes: null,
    canales: null,
    presenciaRedes: null,
    frecuenciaPublicacion: null,
    calidadComunicacion: null,
    posicionamientoMarca: null,
    estrategiaContenidos: null,
    campañasPublicitarias: null,
    reputacionOnline: null,
    opinionesValoraciones: null,
    problemasCaptacionConversion: null,
    competidores: null,
    fuente: datedSource(),
  };
}

function emptyFinancialSituation(): FinancialSituation {
  return {
    facturacionEstimada: null,
    evolucionIngresos: null,
    rentabilidad: null,
    financiacionRecibida: null,
    inversionesAnunciadas: null,
    endeudamiento: null,
    crecimientoReduccion: null,
    capacidadContratarServicios: null,
    riesgoComercial: null,
    esConfirmada: false,
    fuente: datedSource(),
  };
}

function emptyInfluenceMap(): InfluenceMap {
  return {
    economicBuyer: null,
    decisionMaker: null,
    gatekeeper: null,
    champion: null,
    influencer: null,
    technicalEvaluator: null,
    procurement: null,
    endUser: null,
    relaciones: null,
    certezaGlobal: "hipotesis",
    fuente: datedSource(),
  };
}

function emptyNeedsOpportunities(): NeedsOpportunities {
  return {
    necesidadesVisibles: null,
    problemasOperativos: null,
    problemasComerciales: null,
    problemasMarketing: null,
    oportunidadesCrecimiento: null,
    procesosOptimizar: null,
    productosServiciosNecesarios: null,
    hipotesisComercial: null,
    categorias: {
      confirmada: [],
      probable: [],
      hipotesis: [],
    },
    fuente: datedSource(),
  };
}

function emptyCompetition(): CompetitionPositioning {
  return {
    principalesCompetidores: null,
    posicionCompetidores: null,
    diferenciacion: null,
    nuevosCompetidores: null,
    cambiosMercado: null,
    ventajasCompetitivas: null,
    debilidadesDetectables: null,
    amenazasPosibles: null,
    oportunidadesDiferenciacion: null,
    fuente: datedSource(),
  };
}

function emptyCommercialHistory(): CommercialHistory {
  return {
    contactosAnteriores: null,
    reunionesRealizadas: null,
    propuestasEnviadas: null,
    productosServiciosAdquiridos: null,
    interaccionesOrganizacion: null,
    respuestasObjeciones: null,
    interésManifestado: null,
    ultimaActividad: null,
    proximaOportunidadContacto: null,
    motivosFalloOperacionAnterior: null,
    fuente: datedSource(),
  };
}

function emptyTiming(): TimingCommercial {
  return {
    esBuenMomento: null,
    razonTiming: null,
    empresaCreciendo: null,
    empresaReorganizandose: null,
    empresaInvirtiendo: null,
    empresaDificultades: null,
    fuente: datedSource(),
  };
}

function emptyProbability(): ProbabilityPurchase {
  return {
    probabilidad: "indeterminada",
    razon: null,
    esEstadisticaValidada: false,
    fuente: datedSource(),
  };
}

function emptyAccessibility(): Accessibility {
  return {
    sabeQuienDecide: false,
    tieneAccesoDecisor: false,
    gatekeeperIdentificado: false,
    fuente: datedSource(),
  };
}

function emptyUrgency(): UrgencyNeed {
  return {
    problemaUrgente: null,
    razonUrgencia: null,
    necesidadFutura: null,
    fuente: datedSource(),
  };
}

function emptyCompatibility(): CompatibilityCommercial {
  return {
    encajaProductos: null,
    razonCompatibilidad: null,
    fuente: datedSource(),
  };
}

function emptyAIExecutiveAssessment(): AIExecutiveAssessment {
  return {
    estadoActual: null,
    cambiosSenalesRecientes: null,
    personasClaveContactar: null,
    necesidadesDetectadas: null,
    oportunidadesComerciales: null,
    riesgosObjeciones: null,
    recomendacionSiguientePaso: null,
    fuente: datedSource(),
  };
}

function buildCompanyIdentityFromLead(
  lead: {
    companyName: string | null;
    niche: string | null;
    location: string | null;
    website: string | null;
    email: string | null;
    phone: string | null;
  },
): CompanyIdentity {
  return {
    nombreComercial: lead.companyName,
    razonSocial: null,
    paginaWeb: lead.website,
    dominios: null,
    sector: lead.niche,
    actividad: null,
    productosServicios: null,
    ubicacion: lead.location,
    sedes: null,
    mercados: null,
    tamanoEmpresa: null,
    numEmpleados: null,
    facturacionEstimada: null,
    antiguedad: null,
    filialesMatriz: null,
    modeloNegocio: null,
    fuente: datedSource("confirmada"),
  };
}

function buildCompanyActivityFromIntelligence(
  intelligence: {
    signals: string[];
    facts: string[];
  },
): CompanyActivity[] {
  const activities: CompanyActivity[] = [];

  for (const signal of intelligence.signals) {
    activities.push({
      evento: "señal_detectada",
      descripcion: signal,
      fecha: new Date().toISOString(),
      fuente: "analisis_ia",
      relevancia: "media",
      tipo: "estable",
    });
  }

  for (const fact of intelligence.facts) {
    activities.push({
      evento: "hecho_confirmado",
      descripcion: fact,
      fecha: new Date().toISOString(),
      fuente: "analisis_ia",
      relevancia: "alta",
      tipo: "estable",
    });
  }

  return activities;
}

function buildBuyingSignalsFromIntelligence(
  intelligence: {
    signals: string[];
  },
): BuyingSignal[] {
  return intelligence.signals.map((signal, index) => ({
    senal: signal,
    oportunidad: "posible_oportunidad_comercial",
    fecha: new Date().toISOString(),
    fuente: "analisis_ia",
    certeza: "probable",
    tipo: "busca_proveedores",
  }));
}

function buildInfluenceMapFromLead(
  lead: {
    qualification: string | null;
    status: string | null;
  },
): InfluenceMap {
  return {
    economicBuyer: null,
    decisionMaker: null,
    gatekeeper: null,
    champion: null,
    influencer: null,
    technicalEvaluator: null,
    procurement: null,
    endUser: null,
    relaciones: null,
    certezaGlobal: "hipotesis",
    fuente: datedSource(),
  };
}

function buildNeedsFromIntelligence(
  intelligence: {
    recommendedAction: string;
    nextStep: string;
    summary: string;
    missingData: string[];
  },
): NeedsOpportunities {
  const confirmada: string[] = [];
  const probable: string[] = [];
  const hipotesis: string[] = [];

  if (intelligence.recommendedAction) {
    confirmada.push(intelligence.recommendedAction);
  }

  if (intelligence.nextStep) {
    probable.push(intelligence.nextStep);
  }

  if (intelligence.summary) {
    hipotesis.push(intelligence.summary);
  }

  for (const missing of intelligence.missingData) {
    hipotesis.push(`Dato pendiente: ${missing}`);
  }

  return {
    necesidadesVisibles: confirmada.length > 0 ? confirmada : null,
    problemasOperativos: null,
    problemasComerciales: null,
    problemasMarketing: null,
    oportunidadesCrecimiento: null,
    procesosOptimizar: null,
    productosServiciosNecesarios: null,
    hipotesisComercial: intelligence.summary ?? null,
    categorias: {
      confirmada,
      probable,
      hipotesis,
    },
    fuente: datedSource(),
  };
}

export async function analyzeProspect(
  input: AnalyzeProspectInput
): Promise<{
  profileData: ProspectProfileData;
  aiAnalysis: ProspectAnalysisResult;
}> {
  const lead = await getLeadApplication({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    userId: input.userId,
  });

  if (!lead) {
    throw new Error("LEAD_NOT_FOUND");
  }

  const context: AnalyzeProspectContext = {
    company_name: lead.companyName,
    niche: lead.niche,
    location: lead.location,
    website: lead.website,
    email: lead.email,
    phone: lead.phone,
  };

  const evidence = buildProspectEvidence(
    {
      companyName: context.company_name ?? "",
      niche: context.niche ?? "",
      location: context.location ?? "",
      website: context.website ?? null,
      email: context.email ?? null,
      phone: context.phone ?? null,
      qualification: lead.qualification ?? null,
    },
    "prospect_lead"
  );

  const tenantInfo = await getWorkspaceTenantInfo(input.workspaceId);

  const previousContextInput: RecoverAIContextInput = {
    workspaceId: input.workspaceId,
    userId: input.userId,
    domain: "prospect-profile",
    capability: "prospect_analysis",
    prospectId: input.leadId,
    limit: 1,
  };

  let previousContext: RecoveredAIContext = { records: [], total: 0 };

  try {
    const recovered = await AIContextService.recoverContext(
      previousContextInput,
    );
    previousContext = recovered;
  } catch (recoverError) {
    previousContext = { records: [], total: 0 };
    console.error(
      "AI_CONTEXT_RECOVERY_FAILED",
      recoverError instanceof Error ? recoverError.message : String(recoverError)
    );
  }

  const aiResponse =
    await analyzeWithAIEngineServer<ProspectAnalysisResult>({
      workspace_id: input.workspaceId,
      tenant_type: tenantInfo.tenantType,
      owner_type: tenantInfo.ownerType,
      owner_id: tenantInfo.ownerId,
      capability: "prospect_analysis",
      question: input.question,
      context: {
        prospect_id: lead.id,
        evidence,
        previous_ai_context:
          previousContext.records.length > 0
            ? previousContext.records[0].result
            : null,
      },
      language: input.language,
    });

  const aiAnalysis = prospectAnalysisResultSchema.parse(aiResponse.result);

  const intelligence = lead.intelligence;

  const profileData: ProspectProfileData = {
    companyIdentity: buildCompanyIdentityFromLead({
      companyName: lead.companyName,
      niche: lead.niche,
      location: lead.location,
      website: lead.website,
      email: lead.email,
      phone: lead.phone,
    }),
    decisionMaker: emptyDecisionMaker(),
    gatekeeper: emptyGatekeeper(),
    companyActivity: intelligence
      ? buildCompanyActivityFromIntelligence(intelligence)
      : [],
    buyingSignals: intelligence
      ? buildBuyingSignalsFromIntelligence(intelligence)
      : [],
    techStack: emptyTechStack(),
    commercialMarketing: emptyCommercialMarketing(),
    financialSituation: emptyFinancialSituation(),
    influenceMap: buildInfluenceMapFromLead({
      qualification: lead.qualification,
      status: lead.status,
    }),
    needsOpportunities: intelligence
      ? buildNeedsFromIntelligence(intelligence)
      : emptyNeedsOpportunities(),
    competition: emptyCompetition(),
    commercialHistory: emptyCommercialHistory(),
    timing: emptyTiming(),
    probability: emptyProbability(),
    accessibility: emptyAccessibility(),
    urgency: emptyUrgency(),
    compatibility: emptyCompatibility(),
    aiExecutiveAssessment: emptyAIExecutiveAssessment(),
  };

  return {
    profileData,
    aiAnalysis,
  };
}

export function buildProfileDataFromLead(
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
    intelligence: {
      priority: string;
      facts: string[];
      signals: string[];
      missingData: string[];
      recommendedAction: string;
      nextStep: string;
      summary: string;
    } | null;
    createdAt: string;
  },
): ProspectProfileData {
  const intelligence = lead.intelligence;

  return {
    companyIdentity: buildCompanyIdentityFromLead({
      companyName: lead.companyName,
      niche: lead.niche,
      location: lead.location,
      website: lead.website,
      email: lead.email,
      phone: lead.phone,
    }),
    decisionMaker: emptyDecisionMaker(),
    gatekeeper: emptyGatekeeper(),
    companyActivity: intelligence
      ? buildCompanyActivityFromIntelligence(intelligence)
      : [],
    buyingSignals: intelligence
      ? buildBuyingSignalsFromIntelligence(intelligence)
      : [],
    techStack: emptyTechStack(),
    commercialMarketing: emptyCommercialMarketing(),
    financialSituation: emptyFinancialSituation(),
    influenceMap: buildInfluenceMapFromLead({
      qualification: lead.qualification,
      status: lead.status,
    }),
    needsOpportunities: intelligence
      ? buildNeedsFromIntelligence(intelligence)
      : emptyNeedsOpportunities(),
    competition: emptyCompetition(),
    commercialHistory: emptyCommercialHistory(),
    timing: emptyTiming(),
    probability: emptyProbability(),
    accessibility: emptyAccessibility(),
    urgency: emptyUrgency(),
    compatibility: emptyCompatibility(),
    aiExecutiveAssessment: emptyAIExecutiveAssessment(),
  };
}
