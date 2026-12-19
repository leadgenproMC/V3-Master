import { getServerContext } from "@/core/context/server-context";
import { recordCampaignTestExecutionService } from "@/features/calendar/services/record-campaign-test-execution.service";
import { MockEmailProvider } from "@/core/email/providers/mock-email-provider";
import { getCampaignByIdApplication } from "@/features/campaigns/application/get-campaigns.application";
import { getLeadsApplication } from "@/features/lead-finder/application/get-leads.application";
import {
  buildNodeEmailHtml,
  buildNodeSocialText,
  buildNodeWhatsAppText,
} from "@/features/campaigns/adapters/build-node-content";
import type { EmailFlowNode, FlowNode, WhatsAppFlowNode, SocialFlowNode } from "@/features/campaigns/types/campaign-flow.types";

interface CampaignExecutionRouteProps {
  params: Promise<{
    campaignId: string;
  }>;
}

function getEmailSequence(nodes: FlowNode[], edges: { from: string; to: string }[]) {
  const nodeMap = new Map(nodes.map((node) => [node.id, node]));
  const startNode = nodes.find((node) => node.type === "start");

  if (!startNode) {
    throw new Error("CAMPAIGN_START_NODE_REQUIRED");
  }

  const visited = new Set<string>();
  const sequence: FlowNode[] = [];
  let currentNode: FlowNode | undefined = startNode;

  while (currentNode) {
    if (visited.has(currentNode.id)) {
      throw new Error("CAMPAIGN_FLOW_CYCLE_UNSUPPORTED");
    }

    visited.add(currentNode.id);

    if (currentNode.type === "end") {
      break;
    }

    if (currentNode.type === "decision") {
      throw new Error("CAMPAIGN_DECISION_SIMULATION_UNSUPPORTED");
    }

    if (currentNode.type === "action") {
      throw new Error("CAMPAIGN_CHANNEL_SIMULATION_UNSUPPORTED");
    }

    if (currentNode.type === "email") {
      if (!currentNode.config.subject?.trim() || !currentNode.config.body?.trim()) {
        throw new Error("CAMPAIGN_EMAIL_CONTENT_REQUIRED");
      }
      sequence.push(currentNode);
    }

    if (currentNode.type === "whatsapp") {
      if (!currentNode.config.message?.trim()) {
        throw new Error("CAMPAIGN_WHATSAPP_CONTENT_REQUIRED");
      }
      sequence.push(currentNode);
    }

    if (currentNode.type === "social") {
      if (!currentNode.config.content?.trim()) {
        throw new Error("CAMPAIGN_SOCIAL_CONTENT_REQUIRED");
      }
      sequence.push(currentNode);
    }

    const outgoingEdges = edges.filter((edge) => edge.from === currentNode?.id);

    if (outgoingEdges.length > 1) {
      throw new Error("CAMPAIGN_BRANCH_SIMULATION_UNSUPPORTED");
    }

    const nextNodeId = outgoingEdges[0]?.to ?? currentNode.connections.next;

    if (!nextNodeId) {
      throw new Error("CAMPAIGN_FLOW_PATH_INCOMPLETE");
    }

    currentNode = nodeMap.get(nextNodeId);

    if (!currentNode) {
      throw new Error("CAMPAIGN_FLOW_TARGET_NOT_FOUND");
    }
  }

  const unreachableMessageNode = nodes.some(
    (node) =>
      (node.type === "email" || node.type === "whatsapp" || node.type === "social") &&
      !visited.has(node.id)
  );

  if (unreachableMessageNode) {
    throw new Error("CAMPAIGN_FLOW_HAS_UNREACHABLE_MESSAGE_NODE");
  }

  if (sequence.length === 0) {
    throw new Error("CAMPAIGN_MESSAGE_NODE_REQUIRED");
  }

  return sequence;
}

export async function GET(
  _request: Request,
  { params }: CampaignExecutionRouteProps
) {
  try {
    const { workspaceId, userId } = await getServerContext();
    const { campaignId } = await params;
    const campaign = await getCampaignByIdApplication(workspaceId, campaignId, userId);

    if (!campaign) {
      return Response.json({ ok: false, error: "CAMPAIGN_NOT_FOUND" }, { status: 404 });
    }

    const leads = await getLeadsApplication({ workspaceId, userId });
    const recipients = leads
      .filter((lead) => typeof lead.email === "string" && lead.email.includes("@"))
      .slice(0, 100)
      .map((lead) => ({
        id: lead.id,
        email: lead.email as string,
        companyName: lead.companyName || "Empresa sin nombre",
        qualification: lead.qualification,
      }));

    return Response.json({ ok: true, recipients });
  } catch (error) {
    console.error("GET CAMPAIGN TEST AUDIENCE ERROR", error);
    return Response.json({ ok: false, error: "CAMPAIGN_AUDIENCE_LOAD_FAILED" }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  { params }: CampaignExecutionRouteProps
) {
  try {
    const { workspaceId, userId } = await getServerContext();
    const { campaignId } = await params;
    const body = await request.json();
    const leadIds = Array.isArray(body?.leadIds)
      ? [...new Set(body.leadIds.filter((id: unknown): id is string => typeof id === "string"))]
      : [];

    if (leadIds.length === 0 || leadIds.length > 10) {
      return Response.json(
        { ok: false, error: "SELECT_BETWEEN_1_AND_10_RECIPIENTS" },
        { status: 400 }
      );
    }

    const campaign = await getCampaignByIdApplication(workspaceId, campaignId, userId);

    if (!campaign) {
      return Response.json({ ok: false, error: "CAMPAIGN_NOT_FOUND" }, { status: 404 });
    }

    if (!campaign.flow) {
      return Response.json({ ok: false, error: "CAMPAIGN_FLOW_REQUIRED" }, { status: 409 });
    }

    const leads = await getLeadsApplication({ workspaceId, userId });
    const recipients = leadIds.map((id) => leads.find((lead) => lead.id === id));

    if (recipients.some((lead) => !lead || !lead.email || !lead.email.includes("@"))) {
      return Response.json({ ok: false, error: "CAMPAIGN_RECIPIENT_INVALID" }, { status: 400 });
    }

    const sequence = getEmailSequence(campaign.flow.nodes, campaign.flow.edges);
    const provider = new MockEmailProvider();
    const steps = [];

    for (const node of sequence) {
      let deliveredCount = 0;

      for (const recipient of recipients) {
        if (!recipient?.email) {
          continue;
        }

        let subject = "";
        let text = "";
        let html = "";

        if (node.type === "email") {
          subject = node.config.subject || "";
          text = node.config.body || "";
          html = buildNodeEmailHtml(node);
        } else if (node.type === "whatsapp") {
          text = buildNodeWhatsAppText(node);
        } else if (node.type === "social") {
          text = buildNodeSocialText(node);
        }

        const result = await provider.send({
          to: recipient.email,
          subject,
          text,
          html,
        });

        if (!result.success) {
          throw new Error("CAMPAIGN_TEST_SEND_FAILED");
        }

        deliveredCount += 1;
      }

      steps.push({ nodeId: node.id, label: node.label, simulatedMessages: deliveredCount });
    }

    await recordCampaignTestExecutionService({
      workspaceId,
      userId,
      campaignId,
    });

    return Response.json({
      ok: true,
      mode: "test",
      externalMessagesSent: 0,
      recipientCount: recipients.length,
      simulatedMessageCount: steps.reduce((count, step) => count + step.simulatedMessages, 0),
      steps,
      campaignStatusUnchanged: true,
    });
  } catch (error) {
    const errorCode = error instanceof Error ? error.message : "CAMPAIGN_TEST_EXECUTION_FAILED";
    const inputErrors = new Set([
      "CAMPAIGN_START_NODE_REQUIRED",
      "CAMPAIGN_FLOW_CYCLE_UNSUPPORTED",
      "CAMPAIGN_DECISION_SIMULATION_UNSUPPORTED",
      "CAMPAIGN_CHANNEL_SIMULATION_UNSUPPORTED",
      "CAMPAIGN_EMAIL_CONTENT_REQUIRED",
      "CAMPAIGN_WHATSAPP_CONTENT_REQUIRED",
      "CAMPAIGN_SOCIAL_CONTENT_REQUIRED",
      "CAMPAIGN_BRANCH_SIMULATION_UNSUPPORTED",
      "CAMPAIGN_FLOW_PATH_INCOMPLETE",
      "CAMPAIGN_FLOW_TARGET_NOT_FOUND",
      "CAMPAIGN_FLOW_HAS_UNREACHABLE_MESSAGE_NODE",
      "CAMPAIGN_MESSAGE_NODE_REQUIRED",
    ]);

    console.error("CAMPAIGN TEST EXECUTION ERROR", error);

    return Response.json(
      { ok: false, error: errorCode },
      { status: inputErrors.has(errorCode) ? 409 : 500 }
    );
  }
}
