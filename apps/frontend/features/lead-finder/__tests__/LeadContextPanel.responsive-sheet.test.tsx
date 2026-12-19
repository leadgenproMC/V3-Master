import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import {
  LeadQualification,
  LeadStatus,
} from "@/core/domain/lead";
import es from "@/core/i18n/dictionaries/es.json";
import LeadContextPanel from "@/features/lead-finder/components/LeadContextPanel";
import type { Lead } from "@/core/domain/lead";
import type { LeadFinderPageCopy } from "@/features/lead-finder/types/lead-finder-page-copy.types";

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

describe("LeadContextPanel responsive sheet", () => {
  it("supports keyboard resizing and uses a close action in sheet mode", () => {
    const onSheetHeightChange = vi.fn();

    render(
      <LeadContextPanel
        lead={lead}
        workspaceId="workspace-1"
        locale="es"
        copy={copy}
        activeTab="overview"
        aiRequested={false}
        responsiveSheet
        sheetHeight={50}
        onSheetHeightChange={onSheetHeightChange}
        onTabChange={vi.fn()}
        onClose={vi.fn()}
      />
    );

    const resizeHandle = screen.getByRole("separator", {
      name: copy.context.resizePanel,
    });

    expect(resizeHandle).toHaveAttribute("aria-valuenow", "50");
    fireEvent.keyDown(resizeHandle, { key: "ArrowUp" });
    expect(onSheetHeightChange).toHaveBeenCalledWith(55);
    expect(
      screen.getByRole("button", { name: copy.context.close })
    ).toBeInTheDocument();
  });
});
