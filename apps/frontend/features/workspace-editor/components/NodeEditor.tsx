"use client";

import { useCallback, useEffect, useState } from "react";
import { Trash2, ChevronDown, Sparkles } from "lucide-react";
import Image from "next/image";

import type { GeneratedContent } from "@/core/ai-engine/contracts/content-generation.contract";
import type { FlowNode, SocialFlowNode } from "@/features/campaigns/types/campaign-flow.types";
import type { FlowNodeUpdate } from "../types/flow.types";
import type { NodeConfigWithRich } from "@/features/campaigns/types/rich-document.types";
import type { RichTextDocument } from "@/features/campaigns/types/rich-document.types";
import RichTextEditor from "./RichTextEditor";
import {
  setLegacyFieldValue,
  validatePersistenceConsistency,
  derivePlainTextFromRich,
} from "@/features/campaigns/adapters/content-sync";
import { getSocialPlatformWarnings } from "@/features/campaigns/adapters/build-node-content";


interface NodeEditorProps {
  node: FlowNode;
  onUpdate: (updates: FlowNodeUpdate) => void;
  onDelete: () => void;
  onGenerateContent?: (instruction: string) => Promise<GeneratedContent>;
  dictionary: {
    terms: string;
    privacy: string;
    placeholderTerms: string;
    placeholderPrivacy: string;
    socialPlatformWarning: string;
  };
}

interface WorkspaceMarketingAsset {
  id: string;
  asset_type: string;
  file_name: string;
  alt_text: string | null;
}

interface EmailPersonalizationDefaults {
  logoAssetId: string | null;
  privacyUrl: string | null;
  unsubscribeEnabled: boolean;
}
interface ChannelPersonalizationDefaults {
  termsUrl: string | null;
  privacyUrl: string | null;
  unsubscribeEnabled: boolean;
}

type WhatsAppTone = "formal" | "cercano" | "comercial" | "urgente";
type WhatsAppLength = "corto" | "medio" | "extenso";
type WhatsAppCta = "ninguno" | "responder_mensaje" | "visitar_sitio" | "llamar";

interface WhatsAppAiPreferences {
  tone: WhatsAppTone | "";
  length: WhatsAppLength | "";
  cta: WhatsAppCta | "";
  nombre: string;
  empresa: string;
  cargo: string;
}

type SocialTone = "institucional" | "cercano" | "promocional" | "informativo";
type SocialFormat = "publicacion_corta" | "hilo" | "carrusel" | "historia";

interface SocialAiPreferences {
  tone: SocialTone | "";
  format: SocialFormat | "";
  hashtags: boolean;
  emojis: boolean;
  cta: boolean;
}

const DEFAULT_WHATSAPP_PREFS: WhatsAppAiPreferences = {
  tone: "",
  length: "",
  cta: "",
  nombre: "",
  empresa: "",
  cargo: "",
};

const DEFAULT_SOCIAL_PREFS: SocialAiPreferences = {
  tone: "",
  format: "",
  hashtags: false,
  emojis: false,
  cta: false,
};

export default function NodeEditor({
  node,
  onUpdate,
  onDelete,
  onGenerateContent,
  dictionary,
}: NodeEditorProps) {
  const [aiInstruction, setAiInstruction] = useState("");
  const [aiInstructionNodeId, setAiInstructionNodeId] = useState<string | null>(null);
  const [aiProposal, setAiProposal] = useState<GeneratedContent | null>(null);
  const [aiProposalNodeId, setAiProposalNodeId] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [marketingAssets, setMarketingAssets] = useState<WorkspaceMarketingAsset[]>([]);
  const [signedAssetUrls, setSignedAssetUrls] = useState<Record<string, string>>({});
  const [emailDefaults, setEmailDefaults] = useState<EmailPersonalizationDefaults>({
    logoAssetId: null,
    privacyUrl: null,
    unsubscribeEnabled: true,
  });
  const [channelDefaults, setChannelDefaults] = useState<{
    whatsapp: ChannelPersonalizationDefaults;
    social: ChannelPersonalizationDefaults;
  }>({
    whatsapp: { termsUrl: null, privacyUrl: null, unsubscribeEnabled: false },
    social: { termsUrl: null, privacyUrl: null, unsubscribeEnabled: false },
  });
  const [assetError, setAssetError] = useState<string | null>(null);
  const [uploadingAssetType, setUploadingAssetType] = useState<"image" | "logo" | null>(null);
  const [whatsappAiPrefs, setWhatsAppAiPrefs] = useState<Record<string, WhatsAppAiPreferences>>({});
  const [socialAiPrefs, setSocialAiPrefs] = useState<Record<string, SocialAiPreferences>>({});

  const currentWhatsAppPrefs = whatsappAiPrefs[node.id] ?? DEFAULT_WHATSAPP_PREFS;
  const currentSocialPrefs = socialAiPrefs[node.id] ?? DEFAULT_SOCIAL_PREFS;

  const socialPlatformWarnings =
    node.type === "social"
      ? getSocialPlatformWarnings(node as SocialFlowNode)
      : [];

  const syncLegacyFields = useCallback(
    (
      config: NodeConfigWithRich,
      richDoc: RichTextDocument,
      channel: "email" | "whatsapp" | "social",
    ) => {
      const syncedConfig = setLegacyFieldValue(
        { ...config, richDocument: richDoc },
        channel,
        derivePlainTextFromRich(richDoc),
      );

      // Revalidar consistencia tras sincronización
      const consistency = validatePersistenceConsistency(syncedConfig);
      if (!consistency.consistent && consistency.warnings.length > 0) {
        console.warn(
          `[NodeEditor] Inconsistencia persistente detectada (${channel}):`,
          consistency.warnings,
        );
      }

      return syncedConfig;
    },
    []
  );

  useEffect(() => {
    let cancelled = false;

    async function loadPersonalizationDefaults() {
      try {
        const [assetsResponse, brandResponse, channelResponse] = await Promise.all([
          fetch("/api/marketing/assets", { cache: "no-store" }),
          fetch("/api/marketing/brand", { cache: "no-store" }),
          fetch("/api/marketing/channel", { cache: "no-store" }),
        ]);
        const [assetsResult, brandResult, channelResult] = await Promise.all([
          assetsResponse.json(),
          brandResponse.json(),
          channelResponse.json(),
        ]);

        if (!assetsResponse.ok || !assetsResult.ok) {
          throw new Error("No se pudieron cargar los recursos de marca.");
        }

        if (cancelled) {
          return;
        }

        setMarketingAssets(
          Array.isArray(assetsResult.assets) ? assetsResult.assets : []
        );

        const channels = Array.isArray(channelResult.channels)
          ? channelResult.channels
          : [];
        const emailChannel = channels.find(
          (channel: { channel?: string }) => channel.channel === "email"
        );
        const whatsappChannel = channels.find(
          (channel: { channel?: string }) => channel.channel === "whatsapp"
        );
        const socialChannel = channels.find(
          (channel: { channel?: string }) => channel.channel === "social"
        );
        setEmailDefaults({
          logoAssetId:
            typeof brandResult.brand?.logo_asset_id === "string"
              ? brandResult.brand.logo_asset_id
              : null,
          privacyUrl:
            typeof emailChannel?.privacy_url === "string"
              ? emailChannel.privacy_url
              : null,
          unsubscribeEnabled:
            typeof emailChannel?.unsubscribe_enabled === "boolean"
              ? emailChannel.unsubscribe_enabled
              : true,
        });
        setChannelDefaults({
          whatsapp: {
            termsUrl: typeof whatsappChannel?.terms_url === "string" ? whatsappChannel.terms_url : null,
            privacyUrl: typeof whatsappChannel?.privacy_url === "string" ? whatsappChannel.privacy_url : null,
            unsubscribeEnabled: typeof whatsappChannel?.unsubscribe_enabled === "boolean" ? whatsappChannel.unsubscribe_enabled : false,
          },
          social: {
            termsUrl: typeof socialChannel?.terms_url === "string" ? socialChannel.terms_url : null,
            privacyUrl: typeof socialChannel?.privacy_url === "string" ? socialChannel.privacy_url : null,
            unsubscribeEnabled: typeof socialChannel?.unsubscribe_enabled === "boolean" ? socialChannel.unsubscribe_enabled : false,
          },
        });
      } catch (error) {
        if (!cancelled) {
          setAssetError(
            error instanceof Error
              ? error.message
              : "No se pudo cargar la personalización de email."
          );
        }
      }
    }

    void loadPersonalizationDefaults();

    return () => {
      cancelled = true;
    };
  }, []);

  const imageAssetId =
    node.type === "email" || node.type === "whatsapp" || node.type === "social"
      ? node.config.imageAssetId
      : undefined;
  const logoAssetId =
    node.type === "email" || node.type === "whatsapp" || node.type === "social"
      ? node.config.logoAssetId
      : undefined;
  const channelDefaultsForNode =
    node.type === "whatsapp"
      ? channelDefaults.whatsapp
      : node.type === "social"
      ? channelDefaults.social
      : null;
  const effectiveLogoAssetId =
    logoAssetId ??
    (node.type === "email" ? emailDefaults.logoAssetId : null);

  useEffect(() => {
    let cancelled = false;
    const assetIds = [imageAssetId, effectiveLogoAssetId].filter(
      (assetId): assetId is string => Boolean(assetId)
    );

    async function loadSignedUrls() {
      const missingAssetIds = assetIds.filter((assetId) => !signedAssetUrls[assetId]);

      await Promise.all(
        missingAssetIds.map(async (assetId) => {
          try {
            const response = await fetch(
              `/api/marketing/assets/${encodeURIComponent(assetId)}`,
              { cache: "no-store" }
            );
            const result = await response.json();

            if (!cancelled && response.ok && result.ok && result.signedUrl) {
              setSignedAssetUrls((current) => ({
                ...current,
                [assetId]: result.signedUrl,
              }));
            }
          } catch {
            if (!cancelled) {
              setAssetError("No se pudo cargar la vista previa de la imagen.");
            }
          }
        })
      );
    }

    void loadSignedUrls();

    return () => {
      cancelled = true;
    };
  }, [imageAssetId, effectiveLogoAssetId, signedAssetUrls]);

  async function handleUploadAsset(
    assetType: "image" | "logo",
    file: File
  ) {
    if (
      node.type !== "email" &&
      node.type !== "whatsapp" &&
      node.type !== "social"
    ) {
      return;
    }

    setUploadingAssetType(assetType);
    setAssetError(null);

    try {
      const formData = new FormData();
      formData.set("file", file);
      formData.set("assetType", assetType);

      const response = await fetch("/api/marketing/assets", {
        method: "POST",
        body: formData,
      });
      const result = await response.json();

      if (!response.ok || !result.ok || !result.asset?.id) {
        throw new Error(result.error || "No se pudo subir la imagen.");
      }

      const asset = result.asset as WorkspaceMarketingAsset;
      setMarketingAssets((current) => [asset, ...current]);

      const signedResponse = await fetch(
        `/api/marketing/assets/${encodeURIComponent(asset.id)}`,
        { cache: "no-store" }
      );
      const signedResult = await signedResponse.json();

      if (signedResponse.ok && signedResult.ok && signedResult.signedUrl) {
        setSignedAssetUrls((current) => ({
          ...current,
          [asset.id]: signedResult.signedUrl,
        }));
      }

      onUpdate({
        type: node.type as "email" | "whatsapp" | "social",
        config: {
          ...node.config,
          ...(assetType === "image"
            ? { imageAssetId: asset.id, imageAlt: asset.alt_text || asset.file_name }
            : { logoAssetId: asset.id }),
        },
      } as FlowNodeUpdate);
    } catch (error) {
      setAssetError(
        error instanceof Error
          ? error.message
          : "No se pudo subir la imagen."
      );
    } finally {
      setUploadingAssetType(null);
    }
  }

  const handleWhatsAppAiChange = useCallback(
    (updates: Partial<WhatsAppAiPreferences>) => {
      setWhatsAppAiPrefs((prev) => ({
        ...prev,
        [node.id]: { ...(prev[node.id] ?? DEFAULT_WHATSAPP_PREFS), ...updates },
      }));
    },
    [node.id]
  );

  const handleSocialAiChange = useCallback(
    (updates: Partial<SocialAiPreferences>) => {
      setSocialAiPrefs((prev) => ({
        ...prev,
        [node.id]: { ...(prev[node.id] ?? DEFAULT_SOCIAL_PREFS), ...updates },
      }));
    },
    [node.id]
  );

  function buildAiInstruction(baseInstruction: string): string {
    const parts: string[] = [];
    const trimmed = baseInstruction.trim();
    if (trimmed) {
      parts.push(trimmed);
    }

    if (node.type === "whatsapp") {
      const p = currentWhatsAppPrefs;
      if (p.tone) parts.push(`Tono: ${p.tone}`);
      if (p.length) parts.push(`Longitud: ${p.length}`);
      if (p.cta) parts.push(`CTA: ${p.cta}`);
      if (p.nombre) parts.push(`Nombre: ${p.nombre}`);
      if (p.empresa) parts.push(`Empresa: ${p.empresa}`);
      if (p.cargo) parts.push(`Cargo: ${p.cargo}`);
    } else if (node.type === "social") {
      const p = currentSocialPrefs;
      if (p.tone) parts.push(`Tono: ${p.tone}`);
      if (p.format) parts.push(`Formato: ${p.format}`);
      if (p.hashtags) parts.push("Hashtags: s\u00ed");
      if (p.emojis) parts.push("Emojis: s\u00ed");
      if (p.cta) parts.push("CTA: s\u00ed");
      const platform = (node as SocialFlowNode).config.platform;
      if (platform) parts.push(`Plataforma: ${platform}`);
    }

    return parts.join("\n");
  }

  async function handleGenerateContent() {
    if (!onGenerateContent || isGenerating) {
      return;
    }

    setIsGenerating(true);
    setAiError(null);
    setAiProposal(null);
    setAiProposalNodeId(null);

    try {
      const baseInstruction =
        aiInstructionNodeId === node.id ? aiInstruction : "";
      const instruction = buildAiInstruction(baseInstruction);
      const proposal = await onGenerateContent(instruction);
      setAiProposal(proposal);
      setAiProposalNodeId(node.id);
    } catch (error) {
      setAiError(
        error instanceof Error
          ? error.message
          : "No se pudo generar la propuesta."
      );
    } finally {
      setIsGenerating(false);
    }
  }

  function buildRichDocument(text: string): RichTextDocument {
    return {
      type: "document",
      version: 1,
      blocks: [
        {
          type: "paragraph",
          fontFamily: "inter",
          fontSize: 16,
          textAlign: "left",
          children: [{ type: "text", text }],
        },
      ],
    };
  }

  function handleApplyProposal() {
    if (!aiProposal || aiProposalNodeId !== node.id) {
      return;
    }

    const proposalText = aiProposal.content || aiProposal.body || "";
    const richDoc = buildRichDocument(proposalText);

    if (node.type === "email") {
      onUpdate({
        type: "email",
        config: {
          ...node.config,
          subject: aiProposal.subject || node.config.subject,
          body: proposalText,
          richDocument: richDoc,
        },
      });
    } else if (node.type === "whatsapp") {
      onUpdate({
        type: "whatsapp",
        config: {
          ...node.config,
          message: proposalText,
          richDocument: richDoc,
        },
      });
    } else if (node.type === "social") {
      onUpdate({
        type: "social",
        config: {
          ...node.config,
          content: proposalText,
          richDocument: richDoc,
        },
      });
    }

    setAiProposal(null);
  }

  const handleLabelChange = (label: string) => {
    onUpdate({ label });
  };

  const handleConfigChange = (update: FlowNodeUpdate) => {
    onUpdate(update);
  };

  return (
    <div className="space-y-4">
      <div>
        <div className="mb-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-white/60">
            Editor de nodo
          </h3>
        </div>

        {/* Node type badge */}
        <div className="mb-4 rounded-lg bg-white/5 px-3 py-2">
          <p className="text-xs text-white/50">Tipo de nodo</p>
          <p className="text-sm font-medium text-white capitalize">{node.type}</p>
        </div>

        {/* Label */}
        <div className="mb-4">
          <label className="block text-xs font-medium text-white/70 mb-1">
            Etiqueta
          </label>
          <input
            type="text"
            value={node.label}
            onChange={(e) => handleLabelChange(e.target.value)}
            className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder-white/30 focus:border-[#6000CF]/60 focus:bg-white/10 focus:outline-none"
            placeholder="Nombre del paso"
          />
        </div>
      </div>

      {(["email", "whatsapp", "social"] as const).includes(node.type as "email" | "whatsapp" | "social") && (
        <section className="rounded-lg border border-[#6000CF]/20 bg-[#6000CF]/4 p-3">
          <div className="flex items-center gap-2 text-sm font-medium text-white/85">
            <Sparkles size={15} className="text-[#9b6bff]" />
            Personalizar con IA
          </div>
          <p className="mt-1 text-xs leading-5 text-white/45">
            Genera una propuesta con el contexto disponible del prospecto y de esta campaña.
          </p>
          <textarea
            value={aiInstructionNodeId === node.id ? aiInstruction : ""}
            onChange={(event) => {
              setAiInstructionNodeId(node.id);
              setAiInstruction(event.target.value);
            }}
            rows={2}
            placeholder="Indica el objetivo o tono que buscas (opcional)"
            className="mt-3 w-full resize-y rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-xs text-white placeholder:text-white/30 focus:border-[#6000CF]/50 focus:outline-none"
          />
          {node.type === "whatsapp" && (
            <div className="mt-3 space-y-3 rounded-lg border border-white/10 bg-black/20 p-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-white/60">
                Preferencias de WhatsApp
              </p>
              <div className="space-y-2">
                <SaaSSelect
                  value={currentWhatsAppPrefs.tone}
                  placeholder="Selecciona tono..."
                  options={[
                    { value: "formal", label: "Formal" },
                    { value: "cercano", label: "Cercano" },
                    { value: "comercial", label: "Comercial" },
                    { value: "urgente", label: "Urgente" },
                  ]}
                  onChange={(value) =>
                    handleWhatsAppAiChange({ tone: value as WhatsAppTone | "" })
                  }
                />
                <SaaSSelect
                  value={currentWhatsAppPrefs.length}
                  placeholder="Selecciona longitud..."
                  options={[
                    { value: "corto", label: "Corto" },
                    { value: "medio", label: "Medio" },
                    { value: "extenso", label: "Extenso" },
                  ]}
                  onChange={(value) =>
                    handleWhatsAppAiChange({ length: value as WhatsAppLength | "" })
                  }
                />
                <SaaSSelect
                  value={currentWhatsAppPrefs.cta}
                  placeholder="Selecciona CTA..."
                  options={[
                    { value: "ninguno", label: "Ninguno" },
                    { value: "responder_mensaje", label: "Responder al mensaje" },
                    { value: "visitar_sitio", label: "Visitar sitio web" },
                    { value: "llamar", label: "Llamar" },
                  ]}
                  onChange={(value) =>
                    handleWhatsAppAiChange({ cta: value as WhatsAppCta | "" })
                  }
                />
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={currentWhatsAppPrefs.nombre}
                    onChange={(event) =>
                      handleWhatsAppAiChange({ nombre: event.target.value })
                    }
                    placeholder="Nombre"
                    className="min-h-10 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-white placeholder:text-white/30 focus:border-[#6000CF]/50 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={currentWhatsAppPrefs.empresa}
                    onChange={(event) =>
                      handleWhatsAppAiChange({ empresa: event.target.value })
                    }
                    placeholder="Empresa"
                    className="min-h-10 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-white placeholder:text-white/30 focus:border-[#6000CF]/50 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={currentWhatsAppPrefs.cargo}
                    onChange={(event) =>
                      handleWhatsAppAiChange({ cargo: event.target.value })
                    }
                    placeholder="Cargo"
                    className="min-h-10 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-white placeholder:text-white/30 focus:border-[#6000CF]/50 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}
          {node.type === "social" && (
            <div className="mt-3 space-y-3 rounded-lg border border-white/10 bg-black/20 p-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-white/60">
                Preferencias sociales
              </p>
              <div className="space-y-2">
                <SaaSSelect
                  value={currentSocialPrefs.tone}
                  placeholder="Selecciona tono..."
                  options={[
                    { value: "institucional", label: "Institucional" },
                    { value: "cercano", label: "Cercano" },
                    { value: "promocional", label: "Promocional" },
                    { value: "informativo", label: "Informativo" },
                  ]}
                  onChange={(value) =>
                    handleSocialAiChange({ tone: value as SocialTone | "" })
                  }
                />
                <SaaSSelect
                  value={currentSocialPrefs.format}
                  placeholder="Selecciona formato..."
                  options={[
                    { value: "publicacion_corta", label: "Publicación corta" },
                    { value: "hilo", label: "Hilo" },
                    { value: "carrusel", label: "Carrusel" },
                    { value: "historia", label: "Historia" },
                  ]}
                  onChange={(value) =>
                    handleSocialAiChange({ format: value as SocialFormat | "" })
                  }
                />
                <div className="flex flex-wrap gap-4 items-center">
                  <label className="flex min-h-10 items-center gap-2 text-xs text-white/70 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={currentSocialPrefs.hashtags}
                      onChange={(event) =>
                        handleSocialAiChange({ hashtags: event.target.checked })
                      }
                      className="h-4 w-4 accent-[#6000CF]"
                    />
                    Hashtags
                  </label>
                  <label className="flex min-h-10 items-center gap-2 text-xs text-white/70 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={currentSocialPrefs.emojis}
                      onChange={(event) =>
                        handleSocialAiChange({ emojis: event.target.checked })
                      }
                      className="h-4 w-4 accent-[#6000CF]"
                    />
                    Emojis
                  </label>
                  <label className="flex min-h-10 items-center gap-2 text-xs text-white/70 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={currentSocialPrefs.cta}
                      onChange={(event) =>
                        handleSocialAiChange({ cta: event.target.checked })
                      }
                      className="h-4 w-4 accent-[#6000CF]"
                    />
                    CTA
                  </label>
                </div>
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={() => void handleGenerateContent()}
            disabled={!onGenerateContent || isGenerating}
            className="mt-2 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-[#6000CF]/30 bg-[#6000CF]/15 px-3 py-2 text-xs font-medium text-white/85 transition hover:bg-[#6000CF]/25 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Sparkles size={14} />
            {isGenerating ? "Generando propuesta..." : "Generar propuesta"}
          </button>
          {aiError ? (
            <p role="alert" className="mt-2 text-xs text-red-300">
              {aiError}
            </p>
          ) : null}
          {aiProposal && aiProposalNodeId === node.id ? (
            <div className="mt-3 space-y-2 rounded-lg border border-white/10 bg-black/20 p-3">
              {node.type === "email" && aiProposal.subject ? (
                <p className="text-xs text-white/75">
                  <span className="text-white/40">Asunto: </span>
                  {aiProposal.subject}
                </p>
              ) : null}
              <p className="whitespace-pre-wrap text-xs leading-5 text-white/75">
                {node.type === "email"
                  ? aiProposal.body
                  : aiProposal.content || aiProposal.body}
              </p>
              {aiProposal.rationale ? (
                <p className="border-t border-white/10 pt-2 text-[11px] leading-4 text-white/40">
                  {aiProposal.rationale}
                </p>
              ) : null}
              <button
                type="button"
                onClick={handleApplyProposal}
                className="min-h-10 w-full rounded-lg bg-white/10 px-3 py-2 text-xs font-medium text-white transition hover:bg-white/15"
              >
                Aplicar al nodo
              </button>
            </div>
          ) : null}
        </section>
      )}

      {node.type === "email" && (
        <ConfigSection title="Configuración de Email">
          <div className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-white/70">
                Asunto
              </label>
              <input
                type="text"
                value={node.config.subject || ""}
                onChange={(e) =>
                  handleConfigChange({
                    type: "email",
                    config: {
                      ...node.config,
                      subject: e.target.value,
                    },
                  })
                }
                className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder-white/30 focus:border-[#6000CF]/60 focus:bg-white/10 focus:outline-none"
                placeholder="Ej: Oportunidad especial para ti"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-white/70">
                Mensaje
              </label>
              <RichTextEditor
                value={
                  node.config.richDocument
                    ? node.config.richDocument
                    : {
                        type: "document",
                        version: 1,
                        blocks: [
                          {
                            type: "paragraph",
                            fontFamily: "inter",
                            fontSize: 16,
                            textAlign: "left",
                            children:
                              node.config.body
                                ? [{ type: "text", text: node.config.body }]
                                : [],
                          },
                        ],
                      }
                }
                onChange={(richDoc) => {
                  const newRichDoc = richDoc.blocks.length > 0 ? richDoc : undefined;

                  if (richDoc.blocks.length === 0) {
                    handleConfigChange({
                      type: "email",
                      config: {
                        ...node.config,
                        richDocument: undefined,
                        body: "",
                      },
                    });
                    return;
                  }

                  const syncedConfig = syncLegacyFields(node.config, richDoc, "email");

                  handleConfigChange({
                    type: "email",
                    config: {
                      ...node.config,
                      richDocument: newRichDoc,
                      ...syncedConfig,
                    },
                  });
                }}
                className="min-h-[260px] w-full resize-y"
                placeholder="Escribe el contenido del mensaje..."
              />
            </div>
            <div className="rounded-lg border border-white/10 bg-white/[0.03] p-3">
              <div className="mb-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-white/60">
                  Personalización
                </p>
                <p className="mt-1 text-xs leading-5 text-white/40">
                  Personaliza el contenido y los elementos que acompañarán al mensaje.
                </p>
              </div>
              <div className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-white/65">
                    Imagen del mensaje
                  </label>
                  <div className="flex gap-2">
                    <select
                      value={node.config.imageAssetId || ""}
                      onChange={(event) =>
                        onUpdate({
                          type: "email",
                          config: {
                            ...node.config,
                            imageAssetId: event.target.value || undefined,
                          },
                        })
                      }
                      className="min-h-10 min-w-0 flex-1 rounded-lg border border-white/10 bg-zinc-900 px-3 text-xs text-white"
                    >
                      <option value="">Sin imagen</option>
                      {marketingAssets
                        .filter((asset) => asset.asset_type === "image")
                        .map((asset) => (
                          <option key={asset.id} value={asset.id}>
                            {asset.file_name}
                          </option>
                        ))}
                    </select>
                    <label className="inline-flex min-h-10 shrink-0 cursor-pointer items-center rounded-lg border border-white/10 px-3 text-xs text-white/75 transition hover:bg-white/10">
                      {uploadingAssetType === "image" ? "Subiendo..." : "Subir"}
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        disabled={uploadingAssetType !== null}
                        onChange={(event) => {
                          const file = event.target.files?.[0];
                          if (file) void handleUploadAsset("image", file);
                          event.currentTarget.value = "";
                        }}
                      />
                    </label>
                  </div>
                  {node.config.imageAssetId && signedAssetUrls[node.config.imageAssetId] ? (
                    <Image
                      src={signedAssetUrls[node.config.imageAssetId]}
                      alt={node.config.imageAlt || "Imagen del mensaje"}
                      width={800}
                      height={450}
                      unoptimized
                      className="mt-2 max-h-32 w-full rounded-lg border border-white/10 object-contain"
                    />
                  ) : null}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-white/65">
                    Logo
                  </label>
                  <select
                    value={node.config.logoAssetId || ""}
                    onChange={(event) =>
                      onUpdate({
                        type: "email",
                        config: {
                          ...node.config,
                          logoAssetId: event.target.value || undefined,
                        },
                      })
                    }
                    className="min-h-10 w-full rounded-lg border border-white/10 bg-zinc-900 px-3 text-xs text-white"
                  >
                    <option value="">Usar logo del workspace</option>
                    {marketingAssets
                      .filter((asset) => asset.asset_type === "logo")
                      .map((asset) => (
                        <option key={asset.id} value={asset.id}>
                          {asset.file_name}
                        </option>
                      ))}
                  </select>
                  <label className="mt-2 inline-flex min-h-10 cursor-pointer items-center rounded-lg border border-white/10 px-3 text-xs text-white/75 transition hover:bg-white/10">
                    {uploadingAssetType === "logo" ? "Subiendo..." : "Subir logo"}
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      disabled={uploadingAssetType !== null}
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (file) void handleUploadAsset("logo", file);
                        event.currentTarget.value = "";
                      }}
                    />
                  </label>
                  {effectiveLogoAssetId && signedAssetUrls[effectiveLogoAssetId] ? (
                    <Image
                      src={signedAssetUrls[effectiveLogoAssetId]}
                      alt="Logo de la campaña"
                      width={320}
                      height={128}
                      unoptimized
                      className="mt-2 max-h-16 max-w-full rounded-lg border border-white/10 bg-white p-2 object-contain"
                    />
                  ) : null}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-white/65">
                    {dictionary.terms}
                  </label>
                  <textarea
                    value={node.config.termsText ?? ""}
                    onChange={(event) =>
                      onUpdate({
                        type: "email",
                        config: {
                          ...node.config,
                          termsText: event.target.value || undefined,
                        },
                      })
                    }
                    rows={2}
                    placeholder={dictionary.placeholderTerms}
                    maxLength={1000}
                    className="min-h-10 w-full resize-y rounded-lg border border-white/10 bg-white/5 px-3 text-xs text-white placeholder:text-white/30 focus:border-[#6000CF]/60 focus:bg-white/10 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-white/65">
                    {dictionary.privacy}
                  </label>
                  <input
                    type="url"
                    value={node.config.privacyUrl ?? emailDefaults.privacyUrl ?? ""}
                    onChange={(event) =>
                      onUpdate({
                        type: "email",
                        config: { ...node.config, privacyUrl: event.target.value },
                      })
                    }
                    placeholder={dictionary.placeholderPrivacy}
                    className="min-h-10 w-full rounded-lg border border-white/10 bg-white/5 px-3 text-xs text-white placeholder:text-white/30"
                  />
                </div>

                <label className="flex min-h-10 items-center gap-2 text-xs text-white/70">
                  <input
                    type="checkbox"
                    checked={
                      node.config.unsubscribeEnabled ??
                      emailDefaults.unsubscribeEnabled
                    }
                    onChange={(event) =>
                      onUpdate({
                        type: "email",
                        config: {
                          ...node.config,
                          unsubscribeEnabled: event.target.checked,
                        },
                      })
                    }
                    className="h-4 w-4 accent-[#6000CF]"
                  />
                  Incluir enlace para darse de baja
                </label>
                {assetError ? (
                  <p role="alert" className="text-xs text-red-300">
                    {assetError}
                  </p>
                ) : null}
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-white/70">
                Plantilla
              </label>
              <SaaSSelect
                value={node.config.template || ""}
                placeholder="Selecciona plantilla..."
                options={[
                  { value: "welcome", label: "Bienvenida" },
                  { value: "pitch", label: "Propuesta" },
                  { value: "followup", label: "Seguimiento" },
                  { value: "closing", label: "Cierre" },
                ]}
                onChange={(value) =>
                  handleConfigChange({
                    type: "email",
                    config: {
                      ...node.config,
                      template: value || undefined,
                    },
                  })
                }
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-white/70">
                Retraso (días)
              </label>
              <input
                type="number"
                value={node.config.delay || 0}
                onChange={(e) =>
                  handleConfigChange({
                    type: "email",
                    config: {
                      ...node.config,
                      delay: parseInt(e.target.value),
                    },
                  })
                }
                className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white"
                placeholder="0"
              />
            </div>
          </div>
        </ConfigSection>
      )}      {node.type === "whatsapp" && (
        <ConfigSection title="Configuración de WhatsApp">
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-white/70 mb-1">
                Mensaje
              </label>
              <RichTextEditor
                value={
                  node.config.richDocument
                    ? node.config.richDocument
                    : {
                        type: "document",
                        version: 1,
                        blocks: [
                          {
                            type: "paragraph",
                            fontFamily: "inter",
                            fontSize: 16,
                            textAlign: "left",
                            children:
                              node.config.message
                                ? [{ type: "text", text: node.config.message }]
                                : [],
                          },
                        ],
                      }
                }
                onChange={(richDoc) => {
                  const newRichDoc = richDoc.blocks.length > 0 ? richDoc : undefined;

                  if (richDoc.blocks.length === 0) {
                    handleConfigChange({
                      type: "whatsapp",
                      config: {
                        ...node.config,
                        richDocument: undefined,
                        message: "",
                      },
                    });
                    return;
                  }

                  const syncedConfig = syncLegacyFields(node.config, richDoc, "whatsapp");

                  handleConfigChange({
                    type: "whatsapp",
                    config: {
                      ...node.config,
                      richDocument: newRichDoc,
                      ...syncedConfig,
                    },
                  });
                }}
                className="min-h-[260px] w-full"
                placeholder="Mensaje a enviar..."
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-white/70 mb-1">
                URL de media (opcional)
              </label>
              <input
                type="url"
                value={node.config.mediaUrl || ""}
                onChange={(e) =>
                  handleConfigChange({
                    type: "whatsapp",
                    config: {
                      ...node.config,
                      mediaUrl: e.target.value,
                    },
                  })
                }
                className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder-white/30 focus:border-[#6000CF]/60"
                placeholder="https://..."
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-white/65">
                {dictionary.terms}
              </label>
              <textarea
                value={node.config.termsText ?? ""}
                onChange={(event) =>
                  handleConfigChange({
                    type: "whatsapp",
                    config: {
                      ...node.config,
                      termsText: event.target.value || undefined,
                    },
                  })
                }
                rows={2}
                placeholder={dictionary.placeholderTerms}
                maxLength={1000}
                className="min-h-10 w-full resize-y rounded-lg border border-white/10 bg-white/5 px-3 text-xs text-white placeholder:text-white/30 focus:border-[#6000CF]/60 focus:bg-white/10 focus:outline-none"
              />
            </div>

            <div className="rounded-lg border border-white/10 bg-white/[0.03] p-3">
              <div className="mb-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-white/60">
                  Personalización
                </p>
                <p className="mt-1 text-xs leading-5 text-white/40">
                  Personaliza el contenido y los elementos que acompañarán al mensaje.
                </p>
              </div>
              <div className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-white/65">
                    Imagen del mensaje
                  </label>
                  <div className="flex gap-2">
                    <select
                      value={node.config.imageAssetId || ""}
                      onChange={(event) =>
                        handleConfigChange({
                          type: "whatsapp",
                          config: {
                            ...node.config,
                            imageAssetId: event.target.value || undefined,
                          },
                        })
                      }
                      className="min-h-10 min-w-0 flex-1 rounded-lg border border-white/10 bg-zinc-900 px-3 text-xs text-white"
                    >
                      <option value="">Sin imagen</option>
                      {marketingAssets
                        .filter((asset) => asset.asset_type === "image")
                        .map((asset) => (
                          <option key={asset.id} value={asset.id}>
                            {asset.file_name}
                          </option>
                        ))}
                    </select>
                    <label className="inline-flex min-h-10 shrink-0 cursor-pointer items-center rounded-lg border border-white/10 px-3 text-xs text-white/75 transition hover:bg-white/10">
                      {uploadingAssetType === "image" ? "Subiendo..." : "Subir"}
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        disabled={uploadingAssetType !== null}
                        onChange={(event) => {
                          const file = event.target.files?.[0];
                          if (file) void handleUploadAsset("image", file);
                          event.currentTarget.value = "";
                        }}
                      />
                    </label>
                  </div>
                  {node.config.imageAssetId && signedAssetUrls[node.config.imageAssetId] ? (
                    <Image
                      src={signedAssetUrls[node.config.imageAssetId]}
                      alt={node.config.imageAlt || "Imagen del mensaje"}
                      width={800}
                      height={450}
                      unoptimized
                      className="mt-2 max-h-32 w-full rounded-lg border border-white/10 object-contain"
                    />
                  ) : null}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-white/65">
                    Logo
                  </label>
                  <select
                    value={node.config.logoAssetId || ""}
                    onChange={(event) =>
                      handleConfigChange({
                        type: "whatsapp",
                        config: {
                          ...node.config,
                          logoAssetId: event.target.value || undefined,
                        },
                      })
                    }
                    className="min-h-10 w-full rounded-lg border border-white/10 bg-zinc-900 px-3 text-xs text-white"
                  >
                    <option value="">Usar logo del workspace</option>
                    {marketingAssets
                      .filter((asset) => asset.asset_type === "logo")
                      .map((asset) => (
                        <option key={asset.id} value={asset.id}>
                          {asset.file_name}
                        </option>
                      ))}
                  </select>
                  <label className="mt-2 inline-flex min-h-10 cursor-pointer items-center rounded-lg border border-white/10 px-3 text-xs text-white/75 transition hover:bg-white/10">
                    {uploadingAssetType === "logo" ? "Subiendo..." : "Subir logo"}
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      disabled={uploadingAssetType !== null}
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (file) void handleUploadAsset("logo", file);
                        event.currentTarget.value = "";
                      }}
                    />
                  </label>
                  {node.config.logoAssetId && signedAssetUrls[node.config.logoAssetId] ? (
                    <Image
                      src={signedAssetUrls[node.config.logoAssetId]}
                      alt="Logo de la campaña"
                      width={320}
                      height={128}
                      unoptimized
                      className="mt-2 max-h-16 max-w-full rounded-lg border border-white/10 bg-white p-2 object-contain"
                    />
                  ) : null}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-white/65">
                    {dictionary.terms}
                  </label>
                  <input
                    type="url"
                    value={
                      node.config.termsUrl ??
                      channelDefaultsForNode?.termsUrl ??
                      ""
                    }
                    onChange={(event) =>
                      handleConfigChange({
                        type: "whatsapp",
                        config: {
                          ...node.config,
                          termsUrl: event.target.value,
                        },
                      })
                    }
                    placeholder={dictionary.placeholderPrivacy}
                    className="min-h-10 w-full rounded-lg border border-white/10 bg-white/5 px-3 text-xs text-white placeholder:text-white/30"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-white/65">
                    {dictionary.privacy}
                  </label>
                  <input
                    type="url"
                    value={
                      node.config.privacyUrl ??
                      channelDefaultsForNode?.privacyUrl ??
                      ""
                    }
                    onChange={(event) =>
                      handleConfigChange({
                        type: "whatsapp",
                        config: {
                          ...node.config,
                          privacyUrl: event.target.value,
                        },
                      })
                    }
                    placeholder={dictionary.placeholderPrivacy}
                    className="min-h-10 w-full rounded-lg border border-white/10 bg-white/5 px-3 text-xs text-white placeholder:text-white/30"
                  />
                </div>

                <label className="flex min-h-10 items-center gap-2 text-xs text-white/70">
                  <input
                    type="checkbox"
                    checked={
                      node.config.unsubscribeEnabled ??
                      channelDefaultsForNode?.unsubscribeEnabled ??
                      false
                    }
                    onChange={(event) =>
                      handleConfigChange({
                        type: "whatsapp",
                        config: {
                          ...node.config,
                          unsubscribeEnabled: event.target.checked,
                        },
                      })
                    }
                    className="h-4 w-4 accent-[#6000CF]"
                  />
                  Incluir enlace para darse de baja
                </label>
                {assetError ? (
                  <p role="alert" className="text-xs text-red-300">
                    {assetError}
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        </ConfigSection>
      )}

      {node.type === "social" && (
        <ConfigSection title="Configuración Social">
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-white/70 mb-1">
                Plataforma
              </label>
              <SaaSSelect
  value={node.config.platform || ""}
  placeholder="Selecciona..."
  options={[
    { value: "linkedin", label: "LinkedIn" },
    { value: "twitter", label: "Twitter/X" },
    { value: "instagram", label: "Instagram" },
    { value: "facebook", label: "Facebook" },
  ]}
  onChange={(value) => handleConfigChange({
                  type: "social",
                  config: {
                    ...node.config,
                    platform:
                      value === "linkedin" ||
                      value === "twitter" ||
                      value === "instagram" ||
                      value === "facebook"
                        ? value
                        : undefined,
                  },
                })}
/>
            </div>

            <div>
              <label className="block text-xs font-medium text-white/70 mb-1">
                Contenido del post
              </label>
              <RichTextEditor
                value={
                  node.config.richDocument
                    ? node.config.richDocument
                    : {
                        type: "document",
                        version: 1,
                        blocks: [
                          {
                            type: "paragraph",
                            fontFamily: "inter",
                            fontSize: 16,
                            textAlign: "left",
                            children:
                              node.config.content
                                ? [{ type: "text", text: node.config.content }]
                                : [],
                          },
                        ],
                      }
                }
                onChange={(richDoc) => {
                  const newRichDoc = richDoc.blocks.length > 0 ? richDoc : undefined;

                  if (richDoc.blocks.length === 0) {
                    handleConfigChange({
                      type: "social",
                      config: {
                        ...node.config,
                        richDocument: undefined,
                        content: "",
                      },
                    });
                    return;
                  }

                  const syncedConfig = syncLegacyFields(node.config, richDoc, "social");

                  handleConfigChange({
                    type: "social",
                    config: {
                      ...node.config,
                      richDocument: newRichDoc,
                      ...syncedConfig,
                    },
                  });
                }}
                className="min-h-[260px] w-full"
                placeholder="Contenido a publicar..."
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-white/65">
                {dictionary.terms}
              </label>
              <textarea
                value={node.config.termsText ?? ""}
                onChange={(event) =>
                  handleConfigChange({
                    type: "social",
                    config: {
                      ...node.config,
                      termsText: event.target.value || undefined,
                    },
                  })}
                rows={2}
                placeholder={dictionary.placeholderTerms}
                maxLength={1000}
                className="min-h-10 w-full resize-y rounded-lg border border-white/10 bg-white/5 px-3 text-xs text-white placeholder:text-white/30 focus:border-[#6000CF]/60 focus:bg-white/10 focus:outline-none"
              />
            </div>

            <div className="rounded-lg border border-white/10 bg-white/[0.03] p-3">
              <div className="mb-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-white/60">
                  Personalización
                </p>
                <p className="mt-1 text-xs leading-5 text-white/40">
                  Personaliza el contenido y los elementos que acompañarán la publicación.
                </p>
              </div>
              <div className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-white/65">
                    Imagen del mensaje
                  </label>
                  <div className="flex gap-2">
                    <select
                      value={node.config.imageAssetId || ""}
                      onChange={(event) =>
                        handleConfigChange({
                          type: "social",
                          config: {
                            ...node.config,
                            imageAssetId: event.target.value || undefined,
                          },
                        })
                      }
                      className="min-h-10 min-w-0 flex-1 rounded-lg border border-white/10 bg-zinc-900 px-3 text-xs text-white"
                    >
                      <option value="">Sin imagen</option>
                      {marketingAssets
                        .filter((asset) => asset.asset_type === "image")
                        .map((asset) => (
                          <option key={asset.id} value={asset.id}>
                            {asset.file_name}
                          </option>
                        ))}
                    </select>
                    <label className="inline-flex min-h-10 shrink-0 cursor-pointer items-center rounded-lg border border-white/10 px-3 text-xs text-white/75 transition hover:bg-white/10">
                      {uploadingAssetType === "image" ? "Subiendo..." : "Subir"}
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        disabled={uploadingAssetType !== null}
                        onChange={(event) => {
                          const file = event.target.files?.[0];
                          if (file) void handleUploadAsset("image", file);
                          event.currentTarget.value = "";
                        }}
                      />
                    </label>
                  </div>
                  {node.config.imageAssetId && signedAssetUrls[node.config.imageAssetId] ? (
                    <Image
                      src={signedAssetUrls[node.config.imageAssetId]}
                      alt={node.config.imageAlt || "Imagen del mensaje"}
                      width={800}
                      height={450}
                      unoptimized
                      className="mt-2 max-h-32 w-full rounded-lg border border-white/10 object-contain"
                    />
                  ) : null}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-white/65">
                    Logo
                  </label>
                  <select
                    value={node.config.logoAssetId || ""}
                    onChange={(event) =>
                      handleConfigChange({
                        type: "social",
                        config: {
                          ...node.config,
                          logoAssetId: event.target.value || undefined,
                        },
                      })
                    }
                    className="min-h-10 w-full rounded-lg border border-white/10 bg-zinc-900 px-3 text-xs text-white"
                  >
                    <option value="">Usar logo del workspace</option>
                    {marketingAssets
                      .filter((asset) => asset.asset_type === "logo")
                      .map((asset) => (
                        <option key={asset.id} value={asset.id}>
                          {asset.file_name}
                        </option>
                      ))}
                  </select>
                  <label className="mt-2 inline-flex min-h-10 cursor-pointer items-center rounded-lg border border-white/10 px-3 text-xs text-white/75 transition hover:bg-white/10">
                    {uploadingAssetType === "logo" ? "Subiendo..." : "Subir logo"}
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      disabled={uploadingAssetType !== null}
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (file) void handleUploadAsset("logo", file);
                        event.currentTarget.value = "";
                      }}
                    />
                  </label>
                  {node.config.logoAssetId && signedAssetUrls[node.config.logoAssetId] ? (
                    <Image
                      src={signedAssetUrls[node.config.logoAssetId]}
                      alt="Logo de la campaña"
                      width={320}
                      height={128}
                      unoptimized
                      className="mt-2 max-h-16 max-w-full rounded-lg border border-white/10 bg-white p-2 object-contain"
                    />
                  ) : null}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-white/65">
                    {dictionary.terms}
                  </label>
                  <input
                    type="url"
                    value={
                      node.config.termsUrl ??
                      channelDefaultsForNode?.termsUrl ??
                      ""
                    }
                    onChange={(event) =>
                      handleConfigChange({
                        type: "social",
                        config: {
                          ...node.config,
                          termsUrl: event.target.value,
                        },
                      })
                    }
                    placeholder={dictionary.placeholderPrivacy}
                    className="min-h-10 w-full rounded-lg border border-white/10 bg-white/5 px-3 text-xs text-white placeholder:text-white/30"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-white/65">
                    {dictionary.privacy}
                  </label>
                  <input
                    type="url"
                    value={
                      node.config.privacyUrl ??
                      channelDefaultsForNode?.privacyUrl ??
                      ""
                    }
                    onChange={(event) =>
                      handleConfigChange({
                        type: "social",
                        config: {
                          ...node.config,
                          privacyUrl: event.target.value,
                        },
                      })
                    }
                    placeholder={dictionary.placeholderPrivacy}
                    className="min-h-10 w-full rounded-lg border border-white/10 bg-white/5 px-3 text-xs text-white placeholder:text-white/30"
                  />
                </div>

                <label className="flex min-h-10 items-center gap-2 text-xs text-white/70">
                  <input
                    type="checkbox"
                    checked={
                      node.config.unsubscribeEnabled ??
                      channelDefaultsForNode?.unsubscribeEnabled ??
                      false
                    }
                    onChange={(event) =>
                      handleConfigChange({
                        type: "social",
                        config: {
                          ...node.config,
                          unsubscribeEnabled: event.target.checked,
                        },
                      })
                    }
                    className="h-4 w-4 accent-[#6000CF]"
                  />
                  Incluir enlace para darse de baja
                </label>
                {assetError ? (
                  <p role="alert" className="text-xs text-red-300">
                    {assetError}
                  </p>
                ) : null}
              </div>
            </div>

            {socialPlatformWarnings.length > 0 && (
              <p role="status" className="mt-2 text-xs text-amber-300">
                {dictionary.socialPlatformWarning}
              </p>
            )}
          </div>
        </ConfigSection>
      )}

      {node.type === "wait" && (
        <ConfigSection title="Configuración de Espera">
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-white/70 mb-1">
                Tipo de espera
              </label>
              <SaaSSelect
  value={node.config.waitCondition || "days"}
  placeholder="Selecciona tipo de espera..."
  options={[
    { value: "days", label: "Días" },
    { value: "user_action", label: "Acción del usuario" },
  ]}
  onChange={(value) => handleConfigChange({
                  type: "wait",
                  config: {
                    ...node.config,
                    waitCondition:
                      value === "days" || value === "user_action"
                        ? value
                        : undefined,
                  },
                })}
/>
            </div>

            <div>
              <label className="block text-xs font-medium text-white/70 mb-1">
                Duración (días)
              </label>
              <input
                type="number"
                value={node.config.days || 1}
                onChange={(e) =>
                  handleConfigChange({
                    type: "wait",
                    config: {
                      ...node.config,
                      days: parseInt(e.target.value),
                    },
                  })
                }
                className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white"
              />
            </div>
          </div>
        </ConfigSection>
      )}

      {node.type === "decision" && (
        <ConfigSection title="Configuración de Decisión">
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-white/70 mb-1">
                Condición
              </label>
              <input
                type="text"
                value={node.config.condition || ""}
                onChange={(e) =>
                  handleConfigChange({
                    type: "decision",
                    config: {
                      ...node.config,
                      condition: e.target.value,
                    },
                  })
                }
                className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder-white/30 focus:border-[#6000CF]/60"
                placeholder="Ej: Â¿Email abierto?"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-white/70 mb-1">
                Etiqueta rama sí
              </label>
              <input
                type="text"
                value={node.config.trueLabel || "SÃ­"}
                onChange={(e) =>
                  handleConfigChange({
                    type: "decision",
                    config: {
                      ...node.config,
                      trueLabel: e.target.value,
                    },
                  })
                }
                className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-white/70 mb-1">
                Etiqueta rama no
              </label>
              <input
                type="text"
                value={node.config.falseLabel || "No"}
                onChange={(e) =>
                  handleConfigChange({
                    type: "decision",
                    config: {
                      ...node.config,
                      falseLabel: e.target.value,
                    },
                  })
                }
                className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white"
              />
            </div>
          </div>
        </ConfigSection>
      )}

      {node.type === "action" && (
        <ConfigSection title="Configuración de Acción">
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-white/70 mb-1">
                Tipo de acciÃ³n
              </label>
              <SaaSSelect
  value={node.config.action || ""}
  placeholder="Selecciona acción..."
  options={[
    { value: "tag", label: "Agregar etiqueta" },
    { value: "webhook", label: "Webhook" },
    { value: "notify", label: "Notificación" },
  ]}
  onChange={(value) =>
                  handleConfigChange({
                    type: "action",
                    config: {
                      ...node.config,
                      action: value || undefined,
                    },
                  })
                }
/>
            </div>
          </div>
        </ConfigSection>
      )}

      {node.type !== "start" && node.type !== "end" && (
        <button
          onClick={onDelete}
          className="flex w-full items-center gap-2 rounded-lg border border-red-600/30 bg-red-600/10 px-3 py-2 text-sm text-red-400 transition hover:bg-red-600/20"
        >
          <Trash2 size={14} />
          Eliminar nodo
        </button>
      )}
    </div>
  );
}

function SaaSSelect({
  value,
  placeholder,
  options,
  onChange,
}: {
  value: string;
  placeholder: string;
  options: Array<{
    value: string;
    label: string;
  }>;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);

  const selectedOption = options.find((option) => option.value === value);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        className="
          flex
          w-full
          items-center
          justify-between
          rounded-lg
          border
          border-white/10
          bg-[#111113]
          px-3
          py-2.5
          text-left
          text-sm
          text-white
          shadow-sm
          transition
          hover:border-[#6000CF]/40
          hover:bg-white/5
          focus:border-[#6000CF]/60
          focus:outline-none
          focus:ring-1
          focus:ring-[#6000CF]/30
        "
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className={selectedOption ? "text-white" : "text-white/35"}>
          {selectedOption?.label || placeholder}
        </span>

        <ChevronDown
          size={15}
          className={`shrink-0 text-white/40 transition ${
            open ? "rotate-180 text-[#6000CF]" : ""
          }`}
        />
      </button>

      {open && (
        <div
          className="
            absolute
            left-0
            right-0
            z-50
            mt-2
            overflow-hidden
            rounded-xl
            border
            border-white/10
            bg-[#111113]
            p-1
            shadow-2xl
            shadow-black/40
          "
          role="listbox"
        >
          <button
            type="button"
            onClick={() => {
              onChange("");
              setOpen(false);
            }}
            className="
              w-full
              rounded-lg
              px-3
              py-2
              text-left
              text-sm
              text-white/40
              transition
              hover:bg-white/5
              hover:text-white/70
            "
          >
            {placeholder}
          </button>

          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              role="option"
              aria-selected={value === option.value}
              onClick={() => {
                onChange(option.value);
                setOpen(false);
              }}
              className={`
                w-full
                rounded-lg
                px-3
                py-2
                text-left
                text-sm
                transition
                ${
                  value === option.value
                    ? "bg-[#6000CF]/15 text-white"
                    : "text-white/70 hover:bg-white/5 hover:text-white"
                }
              `}
            >
              {option.label}
            </button>
          ))}
      </div>
      )}
    </div>
  );
}
function ConfigSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="border-t border-white/10 pt-4">
      <h4 className="text-xs font-semibold uppercase tracking-wider text-white/60">
        {title}
      </h4>
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  );
}






