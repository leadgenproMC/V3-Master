import {
  getMarketingBrandProfile,
  upsertMarketingBrandProfile,
} from "../repositories/marketing-brand.repository";

import {
  getMarketingChannelProfile,
  getMarketingChannelProfiles,
  upsertMarketingChannelProfile,
} from "../repositories/marketing-channel.repository";

import {
  createMarketingAsset,
  deleteMarketingAsset,
  getMarketingAssetById,
  getMarketingAssets,
} from "../repositories/marketing-assets.repository";

import {
  uploadMarketingAssetFile,
  createMarketingAssetSignedUrl,
  removeMarketingAssetFile,
} from "../repositories/marketing-storage.repository";

import type {
  MarketingChannel,
  MarketingAssetType,
} from "../types/marketing-customization.types";

export class MarketingCustomizationService {
  async getBrandProfile(
    workspaceId: string,
    userId: string,
  ) {
    return getMarketingBrandProfile(workspaceId, userId);
  }

  async updateBrandProfile(input: {
    workspaceId: string;
    userId: string;
    brandName?: string | null;
    logoAssetId?: string | null;
    primaryColor?: string | null;
    secondaryColor?: string | null;
    accentColor?: string | null;
    fontFamily?: string | null;
  }) {
    return upsertMarketingBrandProfile(input);
  }

  async getChannelProfile(
    workspaceId: string,
    userId: string,
    channel: MarketingChannel
  ) {
    return getMarketingChannelProfile(workspaceId, userId, channel);
  }

  async getChannelProfiles(
    workspaceId: string,
    userId: string,
  ) {
    return getMarketingChannelProfiles(workspaceId, userId);
  }

  async updateChannelProfile(input: {
    workspaceId: string;
    userId: string;
    channel: MarketingChannel;
    displayName?: string | null;
    senderName?: string | null;
    senderEmail?: string | null;
    replyTo?: string | null;
    signature?: string | null;
    footerText?: string | null;
    privacyUrl?: string | null;
    termsUrl?: string | null;
    unsubscribeEnabled?: boolean;
    settings?: Record<string, unknown>;
  }) {
    return upsertMarketingChannelProfile(input);
  }

  async getAssets(
    workspaceId: string,
    userId: string,
  ) {
    return getMarketingAssets(workspaceId, userId);
  }

  async getAsset(
    assetId: string,
    userId: string,
  ) {
    return getMarketingAssetById(assetId, userId);
  }

  async uploadAssetFile(input: {
    workspaceId: string;
    userId: string;
    assetType: MarketingAssetType;
    fileName: string;
    file: File;
  }) {
    return uploadMarketingAssetFile(input);
  }

  async getAssetSignedUrl(
    assetId: string,
    userId: string,
    expiresIn = 3600
  ) {
    const asset = await getMarketingAssetById(assetId, userId);

    if (!asset) {
      return null;
    }

    return createMarketingAssetSignedUrl(
      asset.storage_path,
      asset.workspace_id,
      userId,
      expiresIn
    );
  }

  async createAsset(input: {
    workspaceId: string;
    userId: string;
    brandProfileId?: string | null;
    channelProfileId?: string | null;
    assetType: MarketingAssetType;
    fileName: string;
    storagePath: string;
    mimeType?: string | null;
    fileSize?: number | null;
    altText?: string | null;
    metadata?: Record<string, unknown>;
  }) {
    return createMarketingAsset({
      id: crypto.randomUUID(),
      ...input,
    });
  }

  async deleteAsset(
    assetId: string,
    userId: string,
  ) {
    const asset = await getMarketingAssetById(assetId, userId);

    if (asset?.storage_path) {
      await removeMarketingAssetFile(
        asset.storage_path,
        asset.workspace_id,
        userId
      );
    }

    return deleteMarketingAsset(assetId, userId);
  }

  async uploadAndCreateAsset(input: {
    workspaceId: string;
    userId: string;
    brandProfileId?: string | null;
    channelProfileId?: string | null;
    assetType: MarketingAssetType;
    fileName: string;
    file: File;
    altText?: string | null;
  }) {
    const uploaded = await this.uploadAssetFile({
      workspaceId: input.workspaceId,
      userId: input.userId,
      assetType: input.assetType,
      fileName: input.fileName,
      file: input.file,
    });

    try {
      return await this.createAsset({
        workspaceId: input.workspaceId,
        userId: input.userId,
        brandProfileId: input.brandProfileId,
        channelProfileId: input.channelProfileId,
        assetType: input.assetType,
        fileName: input.fileName,
        storagePath: uploaded.storagePath,
        mimeType: input.file.type || null,
        fileSize: input.file.size,
        altText: input.altText,
      });
    } catch (error) {
      try {
        await removeMarketingAssetFile(
          uploaded.storagePath,
          input.workspaceId,
          input.userId
        );
      } catch (rollbackError) {
        console.error(
          "MARKETING ASSET STORAGE ROLLBACK ERROR",
          rollbackError
        );
      }

      throw error;
    }
  }
}

export const marketingCustomizationService =
  new MarketingCustomizationService();
