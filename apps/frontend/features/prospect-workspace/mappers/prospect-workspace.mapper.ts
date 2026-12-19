import {
  toDomainQualification,
} from "@/core/domain/lead/lead.qualification-converter";

export interface ProspectWorkspace {
  id: string;
  workspaceId: string;
  prospectId: string;
  status: "active" | "paused" | "completed";
  createdAt: string;

  prospect: {
    id: string;
    companyName: string;
    niche: string;
    location: string;
    website: string | null;
    email: string | null;
    phone: string | null;
    qualification: string | null;
    status: string | null;
  };
}

interface RawProspectWorkspace {
  id: string;
  workspace_id: string;
  lead_id: string;
  status: string;
  created_at: string;
  prospect_leads:
    | {
        id: string;
        company_name: string;
        niche: string;
        location: string;
        website: string | null;
        email: string | null;
        phone: string | null;
        qualification: string | null;
        status: string | null;
      }
    | null;
}

export function mapProspectWorkspace(
  data: RawProspectWorkspace
): ProspectWorkspace {
  if (!data.prospect_leads) {
    throw new Error(
      "PROSPECT_NOT_FOUND_FOR_WORKSPACE"
    );
  }

  const prospect = data.prospect_leads;

  const workspaceStatus =
    data.status === "paused" ||
    data.status === "completed"
      ? data.status
      : "active";

  return {
    id: data.id,
    workspaceId: data.workspace_id,
    prospectId: data.lead_id,
    status: workspaceStatus,
    createdAt: data.created_at,

    prospect: {
      id: prospect.id,
      companyName: prospect.company_name,
      niche: prospect.niche,
      location: prospect.location,
      website: prospect.website,
      email: prospect.email,
      phone: prospect.phone,
      qualification: toDomainQualification(prospect.qualification),
      status: prospect.status,
    },
  };
}
