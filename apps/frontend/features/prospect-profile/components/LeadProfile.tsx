"use client";

import type { Lead } from "@/core/domain/lead";

import { OpeningSection } from "./sections/OpeningSection";
import { ClosingSection } from "./sections/ClosingSection";
import { CompanyProfileSection } from "./sections/CompanyProfileSection";
import { PeopleIntelligenceSection } from "./sections/PeopleIntelligenceSection";
import { BusinessActivitySection } from "./sections/BusinessActivitySection";
import { SalesIntelligenceSection } from "./sections/SalesIntelligenceSection";
import { AIExecutiveAssessmentSection } from "./sections/AIExecutiveAssessmentSection";

import type {
  ProspectProfileData,
} from "../dto/prospect-profile.types";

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

interface LeadProfileProps {
  lead: Lead;
  profileData: ProspectProfileData;
  workspaceId: string;
  locale: string;
  dictionary: ProspectProfileDictionary;
}

export default function LeadProfile({
  lead,
  profileData,
  workspaceId,
  locale,
  dictionary,
}: LeadProfileProps) {
  return (
    <div className="space-y-6">
      {/* SECTION 1 — FULL-SCREEN AI CONVERSATION (OPENING) */}
      <OpeningSection
        leadId={lead.id}
        workspaceId={workspaceId}
        locale={locale}
        dictionary={dictionary}
      />

      {/* AREA 1 — COMPANY PROFILE */}
      <CompanyProfileSection
        profileData={profileData}
        dictionary={dictionary}
        lead={lead}
        workspaceId={workspaceId}
        locale={locale}
      />

      {/* AREA 2 — PEOPLE INTELLIGENCE */}
      <PeopleIntelligenceSection
        profileData={profileData}
        dictionary={dictionary}
        lead={lead}
        workspaceId={workspaceId}
        locale={locale}
      />

      {/* AREA 3 — BUSINESS ACTIVITY */}
      <BusinessActivitySection
        profileData={profileData}
        dictionary={dictionary}
        lead={lead}
        workspaceId={workspaceId}
        locale={locale}
      />

      {/* AREA 4 — SALES INTELLIGENCE */}
      <SalesIntelligenceSection
        profileData={profileData}
        dictionary={dictionary}
        lead={lead}
        workspaceId={workspaceId}
        locale={locale}
      />

      {/* AI EXECUTIVE ASSESSMENT */}
      <AIExecutiveAssessmentSection
        profileData={profileData}
        dictionary={dictionary}
      />

      {/* FINAL SECTION — FULL-SCREEN AI CONVERSATION (CLOSING) */}
      <ClosingSection
        leadId={lead.id}
        workspaceId={workspaceId}
        locale={locale}
        dictionary={dictionary}
      />
    </div>
  );
}
