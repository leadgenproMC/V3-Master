import { marketingCustomizationService } from "@/core/marketing/services/marketing-customization.service";
import type {
  CampaignReviewCustomization,
  CampaignReviewCustomizationPort,
} from "../ports/campaign-review-customization.port";
const emptyCustomization: CampaignReviewCustomization = {
  brandName: "",
  logoUrl: null,
  imageUrl: null,
  imageAlt: "",
  signature: "",
  footerText: "",
  termsText: "",
  termsUrl: "",
  privacyUrl: "",
  unsubscribeEnabled: false,
};
export class MarketingCampaignReviewCustomizationAdapter
  implements CampaignReviewCustomizationPort
{
  async getForNode({
    workspaceId,
    userId,
    node,
  }: {
    workspaceId: string;
    userId: string;
    node: import("../types/campaign-flow.types").FlowNode;
  }): Promise<CampaignReviewCustomization> {
    const termsText =
      node.type === "email" ||
      node.type === "whatsapp" ||
      node.type === "social"
        ? (node.config as { termsText?: string }).termsText ?? ""
        : "";
    if (node.type === "email") {
      const [brand, channel] = await Promise.all([
        marketingCustomizationService.getBrandProfile(workspaceId, userId),
        marketingCustomizationService.getChannelProfile(workspaceId, userId, "email"),
      ]);
      const logoAssetId = node.config.logoAssetId ?? brand?.logo_asset_id ?? null;
      const imageAssetId = node.config.imageAssetId ?? null;
      const [logoUrl, imageUrl] = await Promise.all([
        this.getWorkspaceAssetUrl(workspaceId, userId, logoAssetId),
        this.getWorkspaceAssetUrl(workspaceId, userId, imageAssetId),
      ]);
      return {
        brandName: brand?.brand_name ?? "",
        logoUrl,
        imageUrl,
        imageAlt: node.config.imageAlt ?? "Imagen del mensaje",
        signature: channel?.signature ?? "",
        footerText: channel?.footer_text ?? "",
        termsText,
        termsUrl: node.config.termsUrl ?? channel?.terms_url ?? "",
        privacyUrl: node.config.privacyUrl ?? channel?.privacy_url ?? "",
        unsubscribeEnabled:
          node.config.unsubscribeEnabled ?? channel?.unsubscribe_enabled ?? true,
      };
    }
    if (node.type === "whatsapp" || node.type === "social") {
      const [brand, channel] = await Promise.all([
        marketingCustomizationService.getBrandProfile(workspaceId, userId),
        marketingCustomizationService.getChannelProfile(
          workspaceId,
          userId,
          node.type
        ),
      ]);
      const logoAssetId = node.config.logoAssetId ?? brand?.logo_asset_id ?? null;
      const imageAssetId = node.config.imageAssetId ?? null;
      const [logoUrl, imageUrl] = await Promise.all([
        this.getWorkspaceAssetUrl(workspaceId, userId, logoAssetId),
        this.getWorkspaceAssetUrl(workspaceId, userId, imageAssetId),
      ]);
      return {
        brandName: brand?.brand_name ?? "",
        logoUrl,
        imageUrl,
        imageAlt: node.config.imageAlt ?? "Imagen del mensaje",
        signature: channel?.signature ?? "",
        footerText: channel?.footer_text ?? "",
        termsText,
        termsUrl: node.config.termsUrl ?? channel?.terms_url ?? "",
        privacyUrl: node.config.privacyUrl ?? channel?.privacy_url ?? "",
        unsubscribeEnabled:
          node.config.unsubscribeEnabled ?? channel?.unsubscribe_enabled ?? false,
      };
    }
    return {
      ...emptyCustomization,
      termsText,
    };
  }
  private async getWorkspaceAssetUrl(
    workspaceId: string,
    userId: string,
    assetId: string | null
  ) {
    if (!assetId) {
      return null;
    }
    const asset = await marketingCustomizationService.getAsset(assetId, userId);
    if (!asset || asset.workspace_id !== workspaceId) {
      return null;
    }
    return marketingCustomizationService.getAssetSignedUrl(assetId, userId);
  }
}