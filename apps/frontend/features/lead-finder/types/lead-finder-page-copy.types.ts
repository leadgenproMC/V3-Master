import type {
  LeadQualification,
  LeadStatus,
} from "@/core/domain/lead";

export type LeadContextTab =
  | "overview"
  | "analysis"
  | "ai"
  | "activity"
  | "notes";

export interface LeadFinderPageCopy {
  header: {
    title: string;
    description: string;
    aiAction: string;
  };
  search: {
    placeholder: string;
    ariaLabel: string;
    clear: string;
    statusLabel: string;
    qualificationLabel: string;
    allStatuses: string;
    allQualifications: string;
  };
  metrics: {
    total: string;
    thisWeek: string;
    thisMonth: string;
  };
  results: {
    title: string;
    description: string;
    loading: string;
    empty: string;
    emptySearch: string;
    errorTitle: string;
    retry: string;
    count: string;
    selected: string;
    clearSelection: string;
    sortLabel: string;
    newest: string;
    oldest: string;
    company: string;
    priority: string;
  };
  table: {
    selectAll: string;
    selectLead: string;
    company: string;
    website: string;
    email: string;
    phone: string;
    location: string;
    sector: string;
    status: string;
    qualification: string;
    added: string;
    actions: string;
    notProvided: string;
    analyze: string;
    expandLead: string;
    collapseLead: string;
    viewProfile: string;
  };
  status: Record<LeadStatus, string>;
  qualification: Record<LeadQualification, string>;
  context: {
    title: string;
    close: string;
    back: string;
    resizePanel: string;
    tabs: {
      overview: string;
      analysis: string;
      ai: string;
      activity: string;
      notes: string;
    };
    selectPromptTitle: string;
    selectPromptDescription: string;
    details: string;
    recordNotice: string;
    unavailableFields: string;
    company: string;
    website: string;
    email: string;
    phone: string;
    location: string;
    sector: string;
    status: string;
    qualification: string;
    added: string;
    readOnly: string;
    analysisTitle: string;
    analysisNotice: string;
    noAnalysis: string;
    openAnalysis: string;
    summary: string;
    claimsToVerify: string;
    noClaims: string;
    signals: string;
    noSignals: string;
    missingData: string;
    noMissingData: string;
    recommendedAction: string;
    nextStep: string;
    activityEmpty: string;
    notesDescription: string;
    notesPlaceholder: string;
    addNote: string;
    notesEmpty: string;
    notesLocalNotice: string;
  };
  ai: {
    title: string;
    description: string;
    loading: string;
    loadingDescription: string;
    errorTitle: string;
    retry: string;
    selectTitle: string;
    selectDescription: string;
    summary: string;
    priority: string;
    claimsToVerify: string;
    noClaims: string;
    signals: string;
    noSignals: string;
    missingData: string;
    noMissingData: string;
    recommendedAction: string;
    nextStep: string;
    disclaimer: string;
  };
}
