import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";

import esDict from "@/core/i18n/dictionaries/es.json";
import enDict from "@/core/i18n/dictionaries/en.json";
import itDict from "@/core/i18n/dictionaries/it.json";

import LeadProfile from "@/features/prospect-profile/components/LeadProfile";
import type { Lead } from "@/core/domain/lead";
import type { ProspectProfileData } from "@/features/prospect-profile/dto/prospect-profile.types";

interface ProspectProfileDictionary {
  title: string;
  openingTitle: string;
  openingDesc: string;
  openingText: string;
  companyProfile: string;
  companyProfileDesc: string;
  peopleIntelligence: string;
  peopleIntelligenceDesc: string;
  companyActivity: string;
  companyActivityDesc: string;
  buyingSignals: string;
  buyingSignalsDesc: string;
  techSalesMarketing: string;
  techSalesMarketingDesc: string;
  businessNeeds: string;
  businessNeedsDesc: string;
  closingTitle: string;
  closingDesc: string;
  closingText: string;
  createWorkspace: string;
  createWorkspaceDesc: string;
  viewLeads: string;
  leadNotFound: string;
  leadNotFoundDesc: string;
  aiButton: string;
  closeAi: string;
  companyName: string;
  niche: string;
  location: string;
  website: string;
  email: string;
  phone: string;
  status: string;
  qualification: string;
  created: string;
  decisionMakers: string;
  gatekeepers: string;
  economicBuyers: string;
  champions: string;
  influencers: string;
  technicalEvaluators: string;
  endUsers: string;
  hiring: string;
  expansion: string;
  investments: string;
  productLaunches: string;
  managementChanges: string;
  buyingSignalDescription: string;
  buyingSignalDate: string;
  buyingSignalSource: string;
  buyingSignalConfidence: string;
  technology: string;
  suppliers: string;
  salesChannels: string;
  marketingPresence: string;
  confirmed: string;
  probable: string;
  hypothesis: string;
  growing: string;
  expanding: string;
  stable: string;
  contracting: string;
  difficulties: string;
  insufficientInfo: string;
  executiveAssessment: string;
  decisionMakerTitle: string;
  gatekeeperTitle: string;
  companyActivityTitle: string;
  buyingSignalsTitle: string;
  technologyTitle: string;
  businessNeedsTitle: string;
  financialTitle: string;
  competitionTitle: string;
  commercialHistoryTitle: string;
  timingTitle: string;
  probabilityTitle: string;
  accessibilityTitle: string;
  urgencyTitle: string;
  compatibilityTitle: string;
  sourceLabel: string;
  confidenceLabel: string;
  dateLabel: string;
}

const mockLead = {
  id: "lead-1",
  workspaceId: "ws-1",
  companyName: "Acme Corp",
  niche: "Marketing",
  location: "Madrid",
  website: "https://acme.com",
  email: "contact@acme.com",
  phone: "+34 600 000 000",
  status: "contacted",
  qualification: "Alta oportunidad",
  createdAt: "2024-01-15T10:00:00Z",
  intelligence: {},
};

const mockProfileData = {
  companyIdentity: {},
  decisionMaker: {},
  gatekeeper: {},
  influenceMap: {},
  companyProfile: {},
  companyActivity: [],
  buyingSignals: [],
  techStack: {},
  needsOpportunities: {
    categorias: { confirmada: [], probable: [], hipotesis: [] },
    fuente: { source: "web", date: "2024-01-15" },
  },
  financialSituation: {},
  competition: {},
  commercialHistory: {},
  timing: {},
  probability: {},
  accessibility: {},
  urgency: {},
  compatibility: {},
  aiExecutiveAssessment: {},
};

const mockDictionary: ProspectProfileDictionary = {
  aiButton: "AI Assistant",
  closeAi: "Close AI Assistant",
  companyName: "Company",
  niche: "Niche",
  location: "Location",
  website: "Website",
  email: "Email",
  phone: "Phone",
  status: "Status",
  qualification: "Qualification",
  created: "Created",
  decisionMakers: "Decision Makers",
  gatekeepers: "Gatekeepers",
  economicBuyers: "Economic Buyers",
  champions: "Champions",
  influencers: "Influencers",
  technicalEvaluators: "Technical Evaluators",
  endUsers: "End Users",
  hiring: "Hiring",
  expansion: "Expansion",
  investments: "Investments",
  productLaunches: "Product Launches",
  managementChanges: "Management Changes",
  buyingSignalDescription: "Signal description",
  buyingSignalDate: "Detection date",
  buyingSignalSource: "Source",
  buyingSignalConfidence: "Confidence level",
  technology: "Technology",
  suppliers: "Suppliers",
  salesChannels: "Sales channels",
  marketingPresence: "Marketing presence",
  confirmed: "Confirmed",
  probable: "Probable",
  hypothesis: "Hypothesis",
  growing: "Growing",
  expanding: "Expanding",
  stable: "Stable",
  contracting: "Contracting",
  difficulties: "Experiencing difficulties",
  insufficientInfo: "Insufficient information",
  executiveAssessment: "AI Executive Assessment",
  decisionMakerTitle: "Decision Makers",
  gatekeeperTitle: "Gatekeepers",
  companyActivityTitle: "Company Activity",
  buyingSignalsTitle: "Buying Signals",
  technologyTitle: "Technology",
  businessNeedsTitle: "Business Needs",
  financialTitle: "Financial Situation",
  competitionTitle: "Competition",
  commercialHistoryTitle: "Commercial History",
  timingTitle: "Timing",
  probabilityTitle: "Probability",
  accessibilityTitle: "Accessibility",
  urgencyTitle: "Urgency",
  compatibilityTitle: "Compatibility",
  sourceLabel: "Source",
  confidenceLabel: "Confidence",
  dateLabel: "Date",
  title: "Prospect Profile",
  openingTitle: "Research this prospect",
  openingDesc: "Start a conversation with the AI to understand this company.",
  openingText: "Ask the AI anything about this prospect.",
  companyProfile: "Company Profile",
  companyProfileDesc: "Identity, activity and business context",
  peopleIntelligence: "People and Decisions",
  peopleIntelligenceDesc: "Decision makers, gatekeepers, champions",
  companyActivity: "Company Activity",
  companyActivityDesc: "Hiring, expansion, investments",
  buyingSignals: "Buying Signals and Opportunities",
  buyingSignalsDesc: "Potential needs, buying signals",
  techSalesMarketing: "Technology, Sales and Marketing",
  techSalesMarketingDesc: "Tech stack, suppliers, digital presence",
  businessNeeds: "Business Needs and Commercial Assessment",
  businessNeedsDesc: "Confirmed needs, probable needs, hypotheses",
  closingTitle: "Commercial Assessment",
  closingDesc: "The AI synthesizes all prospect information",
  closingText: "Continue the conversation to deepen, contrast information",
  createWorkspace: "Create Workspace",
  createWorkspaceDesc: "Take this prospect to a workspace",
  viewLeads: "Back to Leads",
  leadNotFound: "Prospect not found",
  leadNotFoundDesc: "This prospect does not exist.",
};

const capturedProps: Array<Record<string, unknown>> = [];

vi.mock("@/features/prospect-profile/components/base", () => ({
  AIConversation: vi.fn((props: Record<string, unknown>) => {
    capturedProps.push(props);
    return <div data-testid="ai-conversation" data-language={String(props.language)} />;
  }),
  SectionHeading: vi.fn(({ children }: { children: React.ReactNode }) => <div>{children}</div>),
  AIExecutiveAssessmentSection: vi.fn(() => <div data-testid="ai-executive-assessment" />),
  ProspectColumns: vi.fn(({ children }: { children: React.ReactNode }) => <div>{children}</div>),
  InformationHeading: vi.fn(({ children }: { children: React.ReactNode }) => <div>{children}</div>),
  InfoRow: vi.fn(() => <div />),
  TagBadge: vi.fn(({ children }: { children: React.ReactNode }) => <span>{children}</span>),
  SourceTag: vi.fn(() => <span data-testid="source-tag" />),
  ConfidenceBadge: vi.fn(() => <span data-testid="confidence-badge" />),
  CreateProspectWorkspaceButton: vi.fn(() => <button data-testid="create-workspace-button">Create</button>),
}));

describe("Locale propagation in Prospect Profile", () => {
  beforeEach(() => {
    capturedProps.length = 0;
    vi.clearAllMocks();
  });

  describe.each([
    ["es", "Spanish"],
    ["en", "English"],
    ["it", "Italian"],
  ])("LeadProfile with locale %s", (locale) => {
    it(`passes locale=${locale} to AIConversation`, () => {
      render(
        <LeadProfile
          lead={mockLead as Lead}
          profileData={mockProfileData as unknown as ProspectProfileData}
          workspaceId="ws-1"
          locale={locale}
          dictionary={mockDictionary}
        />
      );

      const aiConversations = screen.getAllByTestId("ai-conversation");
      expect(aiConversations.length).toBeGreaterThan(0);

      aiConversations.forEach((el) => {
        expect(el.getAttribute("data-language")).toBe(locale);
      });
    });

    it(`AIConversation receives language=${locale} prop`, () => {
      render(
        <LeadProfile
          lead={mockLead as Lead}
          profileData={mockProfileData as unknown as ProspectProfileData}
          workspaceId="ws-1"
          locale={locale}
          dictionary={mockDictionary}
        />
      );

      const aiConversationProps = capturedProps.filter((p) => p.language === locale);
      expect(aiConversationProps.length).toBeGreaterThan(0);

      aiConversationProps.forEach((props) => {
        expect(props.language).toBe(locale);
      });
    });

    it(`does not force Spanish when locale=${locale}`, () => {
      render(
        <LeadProfile
          lead={mockLead as Lead}
          profileData={mockProfileData as unknown as ProspectProfileData}
          workspaceId="ws-1"
          locale={locale}
          dictionary={mockDictionary}
        />
      );

      const aiConversations = screen.getAllByTestId("ai-conversation");
      aiConversations.forEach((el) => {
        expect(el.getAttribute("data-language")).toBe(locale);
      });
    });
  });

  describe("Dictionary key coverage for all locales", () => {
    const aiKeys = [
      "aiError",
      "aiPlaceholder",
      "aiAnalyzing",
      "aiSend",
      "aiAvailable",
      "companyProfileAiText",
      "peopleIntelligenceAiText",
      "companyActivityAiText",
      "buyingSignalsAiText",
      "techSalesMarketingAiText",
      "businessNeedsAiText",
      "financialAiText",
      "financialDisclaimer",
      "commercialHistoryAiText",
      "timingAiText",
      "probabilityAiText",
      "accessibilityAiText",
      "compatibilityAiText",
    ];

    aiKeys.forEach((key) => {
      it(`key ${key} exists in all 3 locales`, () => {
        expect((esDict.prospectProfile as Record<string, unknown>)[key]).toBeDefined();
        expect((enDict.prospectProfile as Record<string, unknown>)[key]).toBeDefined();
        expect((itDict.prospectProfile as Record<string, unknown>)[key]).toBeDefined();

        expect((esDict.prospectProfile as Record<string, unknown>)[key]).not.toBe("");
        expect((enDict.prospectProfile as Record<string, unknown>)[key]).not.toBe("");
        expect((itDict.prospectProfile as Record<string, unknown>)[key]).not.toBe("");
      });
    });

    it("all 3 dictionaries have the same number of prospectProfile keys", () => {
      const esKeys = Object.keys(esDict.prospectProfile).sort();
      const enKeys = Object.keys(enDict.prospectProfile).sort();
      const itKeys = Object.keys(itDict.prospectProfile).sort();

      expect(esKeys).toEqual(enKeys);
      expect(esKeys).toEqual(itKeys);
    });
  });
});
