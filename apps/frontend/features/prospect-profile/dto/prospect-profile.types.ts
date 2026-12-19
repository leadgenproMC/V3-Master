export type ConfidenceLevel = "confirmada" | "probable" | "hipotesis";

export interface DatedSource {
  source: string;
  date: string;
  confidence: ConfidenceLevel;
}

export interface CompanyIdentity {
  nombreComercial: string | null;
  razonSocial: string | null;
  paginaWeb: string | null;
  dominios: string[] | null;
  sector: string | null;
  actividad: string | null;
  productosServicios: string[] | null;
  ubicacion: string | null;
  sedes: string[] | null;
  mercados: string[] | null;
  tamanoEmpresa: string | null;
  numEmpleados: string | null;
  facturacionEstimada: string | null;
  antiguedad: string | null;
  filialesMatriz: string | null;
  modeloNegocio: string | null;
  fuente: DatedSource;
}

export interface DecisionMaker {
  nombre: string | null;
  cargo: string | null;
  departamento: string | null;
  nivelJerarquico: string | null;
  responsabilidadCompras: string | null;
  capacidadDecisionPresupuesto: string | null;
  influenciaContratacion: string | null;
  experienciaTrayectoria: string | null;
  antiguedadEmpresa: string | null;
  perfilPublico: string | null;
  temasEstrategicos: string[] | null;
  necesidadesObjetivos: string[] | null;
  relacionDecisores: string | null;
  canalesContacto: string[] | null;
  papel: "economic_buyer" | "decision_maker" | "champion" | "influencer" | "technical_evaluator" | "procurement" | "end_user";
  certeza: ConfidenceLevel;
  fuente: DatedSource;
}

export interface Gatekeeper {
  nombre: string | null;
  cargo: string | null;
  tipo: "asistente_direccion" | "secretaria" | "responsable_compras" | "responsable_administrativo" | "director_departamento" | "filtro_propuestas";
  influenciaDecisor: string | null;
  relacionDecisor: string | null;
  canalesContacto: string[] | null;
  procedimientoAcceso: string | null;
  certeza: ConfidenceLevel;
  fuente: DatedSource;
}

export interface CompanyActivity {
  evento: string;
  descripcion: string;
  fecha: string;
  fuente: string;
  relevancia: "alta" | "media" | "baja";
  tipo: "contratacion" | "despido" | "expansion" | "mercado_nuevo" | "producto_nuevo" | "compra_equipamiento" | "nuevo_proveedor" | "inversion" | "financiacion" | "adquisicion" | "fusion" | "cambio_directivo" | "reorganizacion" | "cierre" | "dificultades" | "estable";
}

export interface BuyingSignal {
  senal: string;
  oportunidad: string;
  fecha: string;
  fuente: string;
  certeza: ConfidenceLevel;
  tipo: "contratacion_comercial" | "contratacion_marketing" | "nuevas_oficinas" | "lanzamiento_producto" | "busca_proveedores" | "inversion_tecnologia" | "expansion_negocio" | "cambio_direccion" | "problemas_operativos" | "aumento_plantilla";
}

export interface TechStack {
  softwarePlataformas: string[] | null;
  crmErp: string[] | null;
  tecnologiaVentaComunicacion: string[] | null;
  proveedoresIdentificados: string[] | null;
  solucionesObsoletas: string[] | null;
  incorporandoNuevasTecnologias: boolean | null;
  usandoIA: boolean | null;
  procesosManuales: string[] | null;
  sustituyendoHerramientas: string[] | null;
  fuente: DatedSource;
}

export interface CommercialMarketing {
  captacionClientes: string[] | null;
  canales: string[] | null;
  presenciaRedes: string[] | null;
  frecuenciaPublicacion: string | null;
  calidadComunicacion: string | null;
  posicionamientoMarca: string | null;
  estrategiaContenidos: string | null;
  campañasPublicitarias: string[] | null;
  reputacionOnline: string | null;
  opinionesValoraciones: string | null;
  problemasCaptacionConversion: string | null;
  competidores: string[] | null;
  fuente: DatedSource;
}

export interface FinancialSituation {
  facturacionEstimada: string | null;
  evolucionIngresos: string | null;
  rentabilidad: string | null;
  financiacionRecibida: string | null;
  inversionesAnunciadas: string | null;
  endeudamiento: string | null;
  crecimientoReduccion: string | null;
  capacidadContratarServicios: string | null;
  riesgoComercial: string | null;
  esConfirmada: boolean;
  fuente: DatedSource;
}

export interface InfluenceMap {
  economicBuyer: DecisionMaker | null;
  decisionMaker: DecisionMaker | null;
  gatekeeper: Gatekeeper | null;
  champion: DecisionMaker | null;
  influencer: DecisionMaker | null;
  technicalEvaluator: DecisionMaker | null;
  procurement: DecisionMaker | null;
  endUser: DecisionMaker | null;
  relaciones: string[] | null;
  certezaGlobal: ConfidenceLevel;
  fuente: DatedSource;
}

export interface NeedsOpportunities {
  necesidadesVisibles: string[] | null;
  problemasOperativos: string[] | null;
  problemasComerciales: string[] | null;
  problemasMarketing: string[] | null;
  oportunidadesCrecimiento: string[] | null;
  procesosOptimizar: string[] | null;
  productosServiciosNecesarios: string[] | null;
  hipotesisComercial: string | null;
  categorias: {
    confirmada: string[];
    probable: string[];
    hipotesis: string[];
  };
  fuente: DatedSource;
}

export interface CompetitionPositioning {
  principalesCompetidores: string[] | null;
  posicionCompetidores: string | null;
  diferenciacion: string | null;
  nuevosCompetidores: string[] | null;
  cambiosMercado: string[] | null;
  ventajasCompetitivas: string[] | null;
  debilidadesDetectables: string[] | null;
  amenazasPosibles: string[] | null;
  oportunidadesDiferenciacion: string[] | null;
  fuente: DatedSource;
}

export interface CommercialHistory {
  contactosAnteriores: string[] | null;
  reunionesRealizadas: string[] | null;
  propuestasEnviadas: string[] | null;
  productosServiciosAdquiridos: string[] | null;
  interaccionesOrganizacion: string[] | null;
  respuestasObjeciones: string[] | null;
  interésManifestado: string | null;
  ultimaActividad: string | null;
  proximaOportunidadContacto: string | null;
  motivosFalloOperacionAnterior: string[] | null;
  fuente: DatedSource;
}

export interface TimingCommercial {
  esBuenMomento: boolean | null;
  razonTiming: string | null;
  empresaCreciendo: boolean | null;
  empresaReorganizandose: boolean | null;
  empresaInvirtiendo: boolean | null;
  empresaDificultades: boolean | null;
  fuente: DatedSource;
}

export interface ProbabilityPurchase {
  probabilidad: "alta" | "media" | "baja" | "indeterminada";
  razon: string | null;
  esEstadisticaValidada: boolean;
  fuente: DatedSource;
}

export interface Accessibility {
  sabeQuienDecide: boolean;
  tieneAccesoDecisor: boolean;
  gatekeeperIdentificado: boolean;
  fuente: DatedSource;
}

export interface UrgencyNeed {
  problemaUrgente: boolean | null;
  razonUrgencia: string | null;
  necesidadFutura: boolean | null;
  fuente: DatedSource;
}

export interface CompatibilityCommercial {
  encajaProductos: boolean | null;
  razonCompatibilidad: string | null;
  fuente: DatedSource;
}

export interface AIExecutiveAssessment {
  estadoActual: string | null;
  cambiosSenalesRecientes: string | null;
  personasClaveContactar: string | null;
  necesidadesDetectadas: string | null;
  oportunidadesComerciales: string | null;
  riesgosObjeciones: string | null;
  recomendacionSiguientePaso: string | null;
  fuente: DatedSource;
}

export interface ProspectProfileData {
  companyIdentity: CompanyIdentity;
  decisionMaker: DecisionMaker | null;
  gatekeeper: Gatekeeper | null;
  companyActivity: CompanyActivity[];
  buyingSignals: BuyingSignal[];
  techStack: TechStack;
  commercialMarketing: CommercialMarketing;
  financialSituation: FinancialSituation;
  influenceMap: InfluenceMap;
  needsOpportunities: NeedsOpportunities;
  competition: CompetitionPositioning;
  commercialHistory: CommercialHistory;
  timing: TimingCommercial;
  probability: ProbabilityPurchase;
  accessibility: Accessibility;
  urgency: UrgencyNeed;
  compatibility: CompatibilityCommercial;
  aiExecutiveAssessment: AIExecutiveAssessment;
}
