export type MarketingChannel =
  | "email"
  | "whatsapp"
  | "social";

export type MarketingAssetType =
  | "logo"
  | "image"
  | "signature"
  | "background"
  | "attachment"
  | "other";

export interface MarketingBrandProfile {
  id: string;
  workspaceId: string;
  brandName?: string | null;
  logoAssetId?: string | null;
  primaryColor?: string | null;
  secondaryColor?: string | null;
  accentColor?: string | null;
  fontFamily?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MarketingChannelProfile {
  id: string;
  workspaceId: string;
  channel: MarketingChannel;
  displayName?: string | null;
  senderName?: string | null;
  senderEmail?: string | null;
  replyTo?: string | null;
  signature?: string | null;
  footerText?: string | null;
  privacyUrl?: string | null;
  termsUrl?: string | null;
  unsubscribeEnabled: boolean;
  settings: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface MarketingAsset {
  id: string;
  workspaceId: string;
  brandProfileId?: string | null;
  channelProfileId?: string | null;
  assetType: MarketingAssetType;
  fileName: string;
  storagePath: string;
  mimeType?: string | null;
  fileSize?: number | null;
  altText?: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}


