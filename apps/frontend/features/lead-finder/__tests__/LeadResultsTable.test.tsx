import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import {
  LeadQualification,
  LeadStatus,
} from "@/core/domain/lead";
import es from "@/core/i18n/dictionaries/es.json";
import LeadResultsTable from "@/features/lead-finder/components/LeadResultsTable";
import type { Lead } from "@/core/domain/lead";
import type { LeadFinderPageCopy } from "@/features/lead-finder/types/lead-finder-page-copy.types";

const copy: LeadFinderPageCopy = es.leadFinderPage;

const leads: Lead[] = [
  {
    id: "lead-1",
    workspaceId: "workspace-1",
    niche: "Marketing",
    companyName: "Acme",
    location: "Madrid",
    website: "acme.example",
    email: "hello@acme.example",
    phone: "+34 600 000 000",
    status: LeadStatus.NEW,
    qualification: LeadQualification.PENDING,
    intelligence: null,
    createdAt: "2026-01-01T10:00:00.000Z",
  },
  {
    id: "lead-2",
    workspaceId: "workspace-1",
    niche: "Software",
    companyName: "Beta",
    location: "Barcelona",
    website: null,
    email: null,
    phone: null,
    status: LeadStatus.NEW,
    qualification: LeadQualification.PENDING,
    intelligence: null,
    createdAt: "2026-01-02T10:00:00.000Z",
  },
];

function renderTable(onAiClick = vi.fn()) {
  return render(
    <LeadResultsTable
      leads={leads}
      loading={false}
      selectedLeadId={null}
      selectedIds={[]}
      emptyMessage={copy.results.empty}
      locale="es"
      workspaceId="workspace-1"
      copy={copy}
      onSelectLead={vi.fn()}
      onAiClick={onAiClick}
      onToggleLead={vi.fn()}
      onToggleAll={vi.fn()}
    />
  );
}

describe("LeadResultsTable", () => {
  it("reveals per-prospect AI and profile actions on hover", () => {
    const onAiClick = vi.fn();
    renderTable(onAiClick);

    const firstProspect =
      screen.getByRole("button", { name: "Expandir prospecto: Acme" })
        .closest("article");
    expect(firstProspect).not.toBeNull();
    fireEvent.mouseEnter(firstProspect!);

    expect(
      screen.getByRole("button", { name: "Analizar con IA: Acme" })
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Ver perfil del prospecto" })
    ).toHaveAttribute(
      "href",
      "/es/workspace/workspace-1/leads/prospecto/lead-1"
    );

    fireEvent.mouseLeave(firstProspect!);
    const secondProspect =
      screen.getByRole("button", { name: "Expandir prospecto: Beta" })
        .closest("article");
    expect(secondProspect).not.toBeNull();
    fireEvent.mouseEnter(secondProspect!);
    fireEvent.click(
      screen.getByRole("button", { name: "Analizar con IA: Beta" })
    );

    expect(onAiClick).toHaveBeenCalledWith("lead-2");
    expect(
      screen.getByRole("link", { name: "Ver perfil del prospecto" })
    ).toHaveAttribute(
      "href",
      "/es/workspace/workspace-1/leads/prospecto/lead-2"
    );
  });

  it("allows expanding a prospect without hover", () => {
    renderTable();

    const expandButton = screen.getByRole("button", {
      name: "Expandir prospecto: Acme",
    });
    fireEvent.click(expandButton);

    expect(expandButton).toHaveAttribute("aria-expanded", "true");
    expect(
      screen.getByRole("button", { name: "Analizar con IA: Acme" })
    ).toBeVisible();
  });
});
