import { getServerContext } from "@/core/context/server-context";
import { marketingCustomizationService } from "@/core/marketing/services/marketing-customization.service";
import type { MarketingChannel } from "@/core/marketing/types/marketing-customization.types";

const VALID_CHANNELS: MarketingChannel[] = [
  "email",
  "whatsapp",
  "social",
];

function isMarketingChannel(value: unknown): value is MarketingChannel {
  return (
    typeof value === "string" &&
    VALID_CHANNELS.includes(value as MarketingChannel)
  );
}

export async function GET() {
  try {
    const context = await getServerContext();

    const channels =
      await marketingCustomizationService.getChannelProfiles(
        context.workspaceId,
        context.userId
      );

    return Response.json({
      ok: true,
      channels,
    });
  } catch (error) {
    console.error("GET MARKETING CHANNELS ERROR", error);

    return Response.json(
      {
        ok: false,
        error: "ERROR_GETTING_MARKETING_CHANNELS",
      },
      { status: 500 }
    );
  }
}

export async function PUT(req: Request) {
  try {
    const context = await getServerContext();
    const body = await req.json();

    if (!isMarketingChannel(body.channel)) {
      return Response.json(
        {
          ok: false,
          error: "INVALID_MARKETING_CHANNEL",
        },
        { status: 400 }
      );
    }

    const channel = await marketingCustomizationService.updateChannelProfile({
      workspaceId: context.workspaceId,
      userId: context.userId,
      channel: body.channel,
      displayName: body.displayName,
      senderName: body.senderName,
      senderEmail: body.senderEmail,
      replyTo: body.replyTo,
      signature: body.signature,
      footerText: body.footerText,
      privacyUrl: body.privacyUrl,
      termsUrl: body.termsUrl,
      unsubscribeEnabled: body.unsubscribeEnabled,
      settings: body.settings,
    });

    return Response.json({
      ok: true,
      channel,
    });
  } catch (error) {
    console.error("UPDATE MARKETING CHANNEL ERROR", error);

    return Response.json(
      {
        ok: false,
        error: "ERROR_UPDATING_MARKETING_CHANNEL",
      },
      { status: 500 }
    );
  }
}
