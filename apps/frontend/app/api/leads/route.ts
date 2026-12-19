import {
  getServerContext,
} from "@/core/context/server-context";

import {
  LeadQualification,
  LeadStatus,
} from "@/core/domain/lead";

import {
  getLeadsApplication,
} from "@/features/lead-finder/application/get-leads.application";

function parseQualification(
  value: string | null
): LeadQualification | undefined {
  if (value === null || value === "") {
    return undefined;
  }

  switch (value) {
    case LeadQualification.PENDING:
      return LeadQualification.PENDING;

    case LeadQualification.HIGH_OPPORTUNITY:
      return LeadQualification.HIGH_OPPORTUNITY;

    case LeadQualification.OPPORTUNITY:
      return LeadQualification.OPPORTUNITY;

    case LeadQualification.REVIEW:
      return LeadQualification.REVIEW;

    case LeadQualification.LOW:
      return LeadQualification.LOW;

    default:
      throw new Error(
        `INVALID_LEAD_QUALIFICATION_FILTER: ${value}`
      );
  }
}

function parseStatus(
  value: string | null
): LeadStatus | undefined {
  if (value === null || value === "") {
    return undefined;
  }

  switch (value) {
    case LeadStatus.NEW:
      return LeadStatus.NEW;

    case LeadStatus.CONTACTED:
      return LeadStatus.CONTACTED;

    case LeadStatus.QUALIFIED:
      return LeadStatus.QUALIFIED;

    case LeadStatus.WON:
      return LeadStatus.WON;

    case LeadStatus.LOST:
      return LeadStatus.LOST;

    default:
      throw new Error(
        `INVALID_LEAD_STATUS_FILTER: ${value}`
      );
  }
}

export async function GET(
  request: Request
) {
  try {
    const {
      workspaceId,
      userId,
    } = await getServerContext();

    const {
      searchParams,
    } = new URL(request.url);

    const filters = {
      search:
        searchParams.get("search") ??
        undefined,

      qualification:
        parseQualification(
          searchParams.get("qualification")
        ),

      status:
        parseStatus(
          searchParams.get("status")
        ),
    };

    const leads =
      await getLeadsApplication({
        workspaceId,
        filters,
        userId,
      });

    return Response.json({
      ok: true,
      leads,
    });
  } catch (error) {
    console.error(
      "GET LEADS ERROR:",
      error
    );

    return Response.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "UNKNOWN_ERROR",
      },
      {
        status: 500,
      }
    );
  }
}
