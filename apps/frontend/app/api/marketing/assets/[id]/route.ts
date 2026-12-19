import { getServerContext } from "@/core/context/server-context";
import { marketingCustomizationService } from "@/core/marketing/services/marketing-customization.service";

export async function GET(
  req: Request,
  context: {
    params: Promise<{
      id: string;
    }>;
  }
) {
  try {
    const serverContext = await getServerContext();

    const { id } = await context.params;

    const asset =
      await marketingCustomizationService.getAsset(id, serverContext.userId);

    if (
      !asset ||
      asset.workspace_id !== serverContext.workspaceId
    ) {
      return Response.json(
        {
          ok: false,
          error: "MARKETING_ASSET_NOT_FOUND",
        },
        {
          status: 404,
        }
      );
    }

    const url =
      new URL(req.url);

    const expiresParam =
      url.searchParams.get("expiresIn");

    const expiresIn =
      expiresParam
        ? Number(expiresParam)
        : 3600;

    const safeExpiresIn =
      Number.isFinite(expiresIn) &&
      expiresIn > 0 &&
      expiresIn <= 86400
        ? expiresIn
        : 3600;

    const signedUrl =
      await marketingCustomizationService.getAssetSignedUrl(
        id,
        serverContext.userId,
        safeExpiresIn
      );

    if (!signedUrl) {
      return Response.json(
        {
          ok: false,
          error: "MARKETING_ASSET_URL_NOT_AVAILABLE",
        },
        {
          status: 404,
        }
      );
    }

    return Response.json({
      ok: true,
      asset,
      signedUrl,
      expiresIn: safeExpiresIn,
    });
  } catch (error) {
    console.error(
      "GET MARKETING ASSET SIGNED URL ERROR",
      error
    );

    return Response.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "ERROR_GETTING_MARKETING_ASSET_URL",
      },
      {
        status: 500,
      }
    );
  }
}
