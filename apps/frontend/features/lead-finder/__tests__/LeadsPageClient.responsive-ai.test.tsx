import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import {
  LeadQualification,
  LeadStatus,
} from "@/core/domain/lead";
import es from "@/core/i18n/dictionaries/es.json";
import LeadsPageClient from "@/features/lead-finder/components/LeadsPageClient";
import type { Lead } from "@/core/domain/lead";
import type { LeadMetrics } from "@/features/lead-finder/types/lead-metrics.types";
import type { LeadFinderPageCopy } from "@/features/lead-finder/types/lead-finder-page-copy.types";

vi.mock("@/features/lead-finder/components/LeadResultsTable", () => ({
  default: ({
    onAiClick,
    onSelectLead,
  }: {
    onAiClick: (leadId: string) => void;
    onSelectLead: (leadId: string) => void;
  }) => (
    <div>
      <button type="button" onClick={() => onAiClick("lead-1")}>
        Open lead AI
      </button>
      <button type="button" onClick={() => onSelectLead("lead-1")}>
        Open lead profile
      </button>
    </div>
  ),
}));

vi.mock("@/features/lead-finder/components/LeadContextPanel", () => ({
  default: ({ responsiveSheet }: { responsiveSheet: boolean }) => (
    <div data-testid="lead-context-panel">
      {responsiveSheet ? "sheet" : "profile"}
    </div>
  ),
}));

const copy: LeadFinderPageCopy = es.leadFinderPage;
const lead: Lead = {
  id: "lead-1",
  workspaceId: "workspace-1",
  niche: "Marketing",
  companyName: "Acme",
  location: "Madrid",
  website: null,
  email: null,
  phone: null,
  status: LeadStatus.NEW,
  qualification: LeadQualification.PENDING,
  intelligence: null,
  createdAt: "2026-01-01T10:00:00.000Z",
};
const metrics: LeadMetrics = {
  total: 1,
  today: 0,
  thisWeek: 1,
  thisMonth: 1,
  byStatus: {
    new: 1,
    contacted: 0,
    qualified: 0,
    won: 0,
    lost: 0,
  },
};

function renderPage() {
  return render(
    <LeadsPageClient
      initialLeads={[lead]}
      metrics={metrics}
      workspaceId="workspace-1"
      locale="es"
      copy={copy}
    />
  );
}

describe("LeadsPageClient responsive AI panel", () => {
  it("opens the prospect context as a responsive sheet from the row AI action", () => {
    renderPage();

    fireEvent.click(screen.getByRole("button", { name: "Open lead AI" }));

    const panel = screen.getByTestId("lead-context-panel");
    expect(panel).toHaveTextContent("sheet");
    expect(panel.parentElement).toHaveClass("fixed");
    expect(panel.parentElement).toHaveClass(
      "h-[var(--lead-context-sheet-height)]"
    );
  });

  it("keeps regular profile selection in the mobile detail presentation", () => {
    renderPage();

    fireEvent.click(screen.getByRole("button", { name: "Open lead profile" }));

    expect(screen.getByTestId("lead-context-panel")).toHaveTextContent(
      "profile"
    );
  });
});
