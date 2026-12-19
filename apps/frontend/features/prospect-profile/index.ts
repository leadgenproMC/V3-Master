export {
  analyzeProspectApplication,
  buildProfileDataFromLead,
} from "./application/analyze-prospect.application";

export type {
  AnalyzeProspectInput,
  AnalyzeProspectContext,
  AnalyzeProspectInputValidated,
} from "./dto/analyze-prospect.dto";

export {
  analyzeProspectInputSchema,
  validateAnalyzeProspectInput,
} from "./dto/analyze-prospect.dto";

export type {
  ConfidenceLevel,
  DatedSource,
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
  ProspectProfileData,
} from "./dto/prospect-profile.types";
