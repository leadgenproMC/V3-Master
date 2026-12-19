import { getServerContext } from "@/core/context/server-context";
import { marketingCustomizationService } from "@/core/marketing/services/marketing-customization.service";

export async function GET() {
  try {
    const context = await getServerContext();

    const brand = await marketingCustomizationService.getBrandProfile(
      context.workspaceId,
      context.userId
    );

    return Response.json({
      ok: true,
      brand,
    });
  } catch (error) {
    console.error("GET MARKETING BRAND ERROR", error);

    return Response.json(
      {
        ok: false,
        error: "ERROR_GETTING_MARKETING_BRAND",
      },
      { status: 500 }
    );
  }
}

export async function PUT(req: Request) {
  try {
    const context = await getServerContext();
    const body = await req.json();

    const brand = await marketingCustomizationService.updateBrandProfile({
      workspaceId: context.workspaceId,
      userId: context.userId,
      brandName: body.brandName,
      logoAssetId: body.logoAssetId,
      primaryColor: body.primaryColor,
      secondaryColor: body.secondaryColor,
      accentColor: body.accentColor,
      fontFamily: body.fontFamily,
    });

    return Response.json({
      ok: true,
      brand,
    });
  } catch (error) {
    console.error("UPDATE MARKETING BRAND ERROR", error);

    return Response.json(
      {
        ok: false,
        error: "ERROR_UPDATING_MARKETING_BRAND",
      },
      { status: 500 }
    );
  }
}
