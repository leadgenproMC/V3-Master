export type StrategyType =
  | "business"
  | "segment"
  | "prospect"
  | "campaign"
  | "growth";

export type StrategyStatus =
  | "draft"
  | "in_review"
  | "approved"
  | "active"
  | "completed"
  | "archived";

export interface StrategyCapability {
  id: string;
  name: string;
  description: string;
  order: number;
}

export const STRATEGY_CAPABILITIES: StrategyCapability[] = [
  {
    id: "market-audience",
    name: "Market & Audience Strategy",
    description: "Segmentos, público objetivo, ICP, buyer personas y decisores.",
    order: 1,
  },
  {
    id: "value-proposition",
    name: "Value Proposition Strategy",
    description: "Propuesta de valor, beneficios y diferenciadores.",
    order: 2,
  },
  {
    id: "competitive-positioning",
    name: "Competitive Positioning",
    description: "Posicionamiento competitivo, ventajas y diferenciación.",
    order: 3,
  },
  {
    id: "messaging",
    name: "Messaging & Communication Strategy",
    description: "Mensajes, argumentos, tono y tratamiento de objeciones.",
    order: 4,
  },
  {
    id: "acquisition",
    name: "Acquisition Strategy",
    description: "Estrategias de captación y generación de demanda.",
    order: 5,
  },
  {
    id: "conversion",
    name: "Conversion Strategy",
    description: "Estrategias para convertir leads en oportunidades.",
    order: 6,
  },
  {
    id: "engagement",
    name: "Engagement & Follow-up Strategy",
    description: "Seguimiento, relación, confianza y fidelización.",
    order: 7,
  },
  {
    id: "objection",
    name: "Objection & Sales Strategy",
    description: "Barreras de compra, objeciones y respuestas recomendadas.",
    order: 8,
  },
  {
    id: "goals-kpis",
    name: "Goals & KPI Strategy",
    description: "Objetivos, indicadores, metas y criterios de éxito.",
    order: 9,
  },
  {
    id: "action-planning",
    name: "Strategic Action Planning",
    description: "Plan de actuación priorizado con fases y criterios de ejecución.",
    order: 10,
  },
];

export interface MarketingStrategyBlueprint {
  id: string;
  workspaceId: string;
  prospectWorkspaceId?: string | null;
  leadId?: string | null;
  type: StrategyType;
  name: string;
  description: string;
  status: StrategyStatus;
  version: number;
  sections: BlueprintSection[];
  createdAt: string;
  updatedAt: string;
  approvedBy?: string | null;
  approvedAt?: string | null;
}

export interface BlueprintSection {
  id: string;
  key: string;
  title: string;
  content: string;
  order: number;
  isCompleted: boolean;
}

export const BLUEPRINT_SECTIONS: BlueprintSection[] = [
  {
    id: "executive-summary",
    key: "executive_summary",
    title: "Executive Summary",
    content: "",
    order: 1,
    isCompleted: false,
  },
  {
    id: "business-market-analysis",
    key: "business_market_analysis",
    title: "Business & Market Analysis",
    content: "",
    order: 2,
    isCompleted: false,
  },
  {
    id: "target-audience",
    key: "target_audience",
    title: "Target Audience",
    content: "",
    order: 3,
    isCompleted: false,
  },
  {
    id: "customer-needs",
    key: "customer_needs",
    title: "Customer Needs",
    content: "",
    order: 4,
    isCompleted: false,
  },
  {
    id: "value-proposition",
    key: "value_proposition",
    title: "Value Proposition",
    content: "",
    order: 5,
    isCompleted: false,
  },
  {
    id: "competitive-positioning",
    key: "competitive_positioning",
    title: "Competitive Positioning",
    content: "",
    order: 6,
    isCompleted: false,
  },
  {
    id: "messaging-strategy",
    key: "messaging_strategy",
    title: "Messaging Strategy",
    content: "",
    order: 7,
    isCompleted: false,
  },
  {
    id: "acquisition-strategy",
    key: "acquisition_strategy",
    title: "Acquisition Strategy",
    content: "",
    order: 8,
    isCompleted: false,
  },
  {
    id: "conversion-strategy",
    key: "conversion_strategy",
    title: "Conversion Strategy",
    content: "",
    order: 9,
    isCompleted: false,
  },
  {
    id: "engagement-strategy",
    key: "engagement_strategy",
    title: "Engagement Strategy",
    content: "",
    order: 10,
    isCompleted: false,
  },
  {
    id: "objection-handling",
    key: "objection_handling",
    title: "Objection Handling",
    content: "",
    order: 11,
    isCompleted: false,
  },
  {
    id: "goals-kpis",
    key: "goals_kpis",
    title: "Goals & KPIs",
    content: "",
    order: 12,
    isCompleted: false,
  },
  {
    id: "action-roadmap",
    key: "action_roadmap",
    title: "Action Roadmap",
    content: "",
    order: 13,
    isCompleted: false,
  },
  {
    id: "recommendations",
    key: "recommendations",
    title: "Recommendations",
    content: "",
    order: 14,
    isCompleted: false,
  },
];

export interface StrategyResultProps {
  workspaceId: string;
  locale: string;
  dictionary: Record<string, any>;
}
