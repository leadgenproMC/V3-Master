import { getServerContext } from "@/core/context/server-context";
import { marketingCustomizationService } from "@/core/marketing/services/marketing-customization.service";
import type { MarketingAssetType } from "@/core/marketing/types/marketing-customization.types";

const VALID_ASSET_TYPES: MarketingAssetType[] = [
  "logo",
  "image",
  "signature",
  "background",
  "attachment",
  "other",
];

const MAX_FILE_SIZE = 50 * 1024 * 1024;

function isMarketingAssetType(
  value: unknown
): value is MarketingAssetType {
  return (
    typeof value === "string" &&
    VALID_ASSET_TYPES.includes(value as MarketingAssetType)
  );
}

export async function GET() {
  try {
    const context = await getServerContext();

    const assets = await marketingCustomizationService.getAssets(
      context.workspaceId,
      context.userId
    );

    return Response.json({
      ok: true,
      assets,
    });
  } catch (error) {
    console.error("GET MARKETING ASSETS ERROR", error);

    return Response.json(
      {
        ok: false,
        error: "ERROR_GETTING_MARKETING_ASSETS",
      },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const context = await getServerContext();
    const formData = await req.formData();

    const file = formData.get("file");
    const assetType = formData.get("assetType");
    const brandProfileId = formData.get("brandProfileId");
    const channelProfileId = formData.get("channelProfileId");
    const altText = formData.get("altText");

    if (!(file instanceof File)) {
      return Response.json(
        {
          ok: false,
          error: "MARKETING_ASSET_FILE_REQUIRED",
        },
        { status: 400 }
      );
    }

    if (!isMarketingAssetType(assetType)) {
      return Response.json(
        {
          ok: false,
          error: "INVALID_MARKETING_ASSET_TYPE",
        },
        { status: 400 }
      );
    }

    if (file.size <= 0) {
      return Response.json(
        {
          ok: false,
          error: "MARKETING_ASSET_FILE_EMPTY",
        },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_SIZE) {
      return Response.json(
        {
          ok: false,
          error: "MARKETING_ASSET_FILE_TOO_LARGE",
        },
        { status: 413 }
      );
    }

    const asset =
      await marketingCustomizationService.uploadAndCreateAsset({
        workspaceId: context.workspaceId,
        userId: context.userId,
        brandProfileId:
          typeof brandProfileId === "string"
            ? brandProfileId
            : null,
        channelProfileId:
          typeof channelProfileId === "string"
            ? channelProfileId
            : null,
        assetType,
        fileName: file.name,
        file,
        altText:
          typeof altText === "string"
            ? altText
            : null,
      });

    return Response.json({
      ok: true,
      asset,
    });
  } catch (error) {
    console.error("UPLOAD MARKETING ASSET ERROR", error);

    return Response.json(
      {
        ok: false,
        error: "ERROR_UPLOADING_MARKETING_ASSET",
      },
      { status: 500 }
    );
  }
}


