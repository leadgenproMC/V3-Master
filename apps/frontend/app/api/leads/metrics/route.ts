import {
  NextResponse,
} from "next/server";


import {
  getLeadMetrics,
} from "@/features/lead-finder/services/lead-metrics.service";


import {
  getServerContext,
} from "@/core/context/server-context";


export async function GET() {

  try {

    const context =
    await getServerContext();


    const metrics =
      await getLeadMetrics(
        context.workspaceId,
        context.userId,
      );


    return NextResponse.json(
      metrics
    );


  } catch (error) {


    console.error(
      "LEAD METRICS ERROR:",
      error
    );


    return NextResponse.json(
      {
        error:
          "Unable to fetch lead metrics",
      },
      {
        status: 500,
      }
    );

  }

}