"use client";

import {
  useEffect,
  useState,
} from "react";

interface Props {
  workspaceId: string;
  campaignId: string;
}

interface EmailCampaign {
  id: string;
  campaign_id: string | null;
  name: string;
  subject: string | null;
  html: string | null;
  audience: string | null;
  status: string;
}

interface MarketingBrand {
  id: string;
  workspace_id: string;
  brand_name: string | null;
  logo_asset_id: string | null;
  primary_color: string | null;
  secondary_color: string | null;
  accent_color: string | null;
  font_family: string | null;
}

interface MarketingChannel {
  id: string;
  workspace_id: string;
  channel: "email" | "whatsapp" | "social";
  display_name: string | null;
  sender_name: string | null;
  sender_email: string | null;
  reply_to: string | null;
  signature: string | null;
  footer_text: string | null;
  privacy_url: string | null;
  terms_url: string | null;
  unsubscribe_enabled: boolean;
}

export default function EmailCampaignPanel({
  workspaceId,
  campaignId,
}: Props) {
  const [emailCampaign, setEmailCampaign] =
    useState<EmailCampaign | null>(null);

  const [brand, setBrand] =
    useState<MarketingBrand | null>(null);

  const [emailChannel, setEmailChannel] =
    useState<MarketingChannel | null>(null);

  const [logoUrl, setLogoUrl] =
    useState<string | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [saving, setSaving] =
    useState(false);

  const [name, setName] =
    useState("");

  const [subject, setSubject] =
    useState("");

  const [html, setHtml] =
    useState("");

  const [error, setError] =
    useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadEmailData() {
      setLoading(true);
      setError(null);

      try {
        const [
          emailResponse,
          brandResponse,
          channelResponse,
        ] = await Promise.all([
          fetch(
            `/api/email-campaigns?campaignId=${encodeURIComponent(
              campaignId
            )}`,
            {
              method: "GET",
              cache: "no-store",
            }
          ),
          fetch("/api/marketing/brand", {
            method: "GET",
            cache: "no-store",
          }),
          fetch("/api/marketing/channel", {
            method: "GET",
            cache: "no-store",
          }),
        ]);

        const [
          emailResult,
          brandResult,
          channelResult,
        ] = await Promise.all([
          emailResponse.json(),
          brandResponse.json(),
          channelResponse.json(),
        ]);

        if (
          !emailResponse.ok ||
          !emailResult.ok
        ) {
          throw new Error(
            emailResult.error ||
              "ERROR_LOADING_EMAIL_CAMPAIGN"
          );
        }

        if (
          !brandResponse.ok ||
          !brandResult.ok
        ) {
          throw new Error(
            brandResult.error ||
              "ERROR_LOADING_MARKETING_BRAND"
          );
        }

        if (
          !channelResponse.ok ||
          !channelResult.ok
        ) {
          throw new Error(
            channelResult.error ||
              "ERROR_LOADING_MARKETING_CHANNEL"
          );
        }

        if (cancelled) {
          return;
        }

        const campaign =
          emailResult.campaign as EmailCampaign | null;

        const loadedBrand =
          brandResult.brand as MarketingBrand | null;

        const channels =
          Array.isArray(channelResult.channels)
            ? (channelResult.channels as MarketingChannel[])
            : [];

        const loadedEmailChannel =
          channels.find(
            (channel) =>
              channel.channel === "email"
          ) ?? null;

        setEmailCampaign(campaign);
        setBrand(loadedBrand);
        setEmailChannel(loadedEmailChannel);

        let loadedLogoUrl: string | null = null;

        if (loadedBrand?.logo_asset_id) {
          const logoResponse = await fetch(
            "/api/marketing/assets/" +
            encodeURIComponent(loadedBrand.logo_asset_id),
            {
              method: "GET",
              cache: "no-store",
            }
          );
          const logoResult = await logoResponse.json();

          if (logoResponse.ok && logoResult.ok) {
            loadedLogoUrl =
              typeof logoResult.signedUrl === "string"
                ? logoResult.signedUrl
                : null;
          }
        }

        setLogoUrl(loadedLogoUrl);

        if (campaign) {
          setName(campaign.name || "");
          setSubject(campaign.subject || "");
          setHtml(campaign.html || "");
        }
      } catch (loadError) {
        if (cancelled) {
          return;
        }

        console.error(
          "LOAD EMAIL MARKETING DATA ERROR",
          loadError
        );

        setError(
          loadError instanceof Error
            ? loadError.message
            : "ERROR_LOADING_EMAIL_MARKETING_DATA"
        );
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadEmailData();

    return () => {
      cancelled = true;
    };
  }, [campaignId, workspaceId]);

  async function handleSave() {
    setSaving(true);
    setError(null);

    try {
      const payload = {
        name,
        subject,
        html,
        audience: "all_leads",
      };

      if (emailCampaign) {
        const response = await fetch(
          `/api/email-campaigns/${emailCampaign.id}`,
          {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify(payload),
          }
        );

        const result = await response.json();

        if (!response.ok || !result.ok) {
          throw new Error(
            result.error ||
              "ERROR_UPDATING_EMAIL_CAMPAIGN"
          );
        }

        setEmailCampaign(result.campaign);

        return;
      }

      const response = await fetch(
        "/api/email-campaigns",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            campaignId,
            name,
            subject,
            html,
            audience: "all_leads",
          }),
        }
      );

      const result = await response.json();

      if (!response.ok || !result.ok) {
        throw new Error(
          result.error ||
            "ERROR_CREATING_EMAIL_CAMPAIGN"
        );
      }

      setEmailCampaign(result.campaign);
    } catch (saveError) {
      console.error(
        "SAVE EMAIL CAMPAIGN ERROR",
        saveError
      );

      setError(
        saveError instanceof Error
          ? saveError.message
          : "ERROR_SAVING_EMAIL_CAMPAIGN"
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold">
          Email Marketing
        </h2>

        <p className="mt-1 text-sm text-white/50">
          {loading
            ? "Cargando configuración..."
            : emailCampaign
              ? "Email asociado a esta campaña"
              : "Esta campaña todavía no tiene un Email asociado"}
        </p>
      </div>

      {(brand || emailChannel) && (
        <section className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-white/40">
            Personalización del canal Email
          </p>

          {logoUrl && (
            <div className="mb-4">
              <p className="text-xs text-white/40">
                Logo
              </p>

              <div className="mt-2 flex h-20 w-40 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] p-3">
                <img
                  src={logoUrl}
                  alt={brand?.brand_name || "Logo de marca"}
                  className="max-h-full max-w-full object-contain"
                />
              </div>
            </div>
          )}

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <p className="text-xs text-white/40">
                Marca
              </p>
              <p className="text-sm text-white/80">
                {brand?.brand_name || "Sin configurar"}
              </p>
            </div>

            <div>
              <p className="text-xs text-white/40">
                Remitente
              </p>
              <p className="text-sm text-white/80">
                {emailChannel?.sender_name ||
                  emailChannel?.sender_email ||
                  "Sin configurar"}
              </p>
            </div>

            <div>
              <p className="text-xs text-white/40">
                Firma
              </p>
              <p className="text-sm text-white/80">
                {emailChannel?.signature
                  ? "Configurada"
                  : "Sin configurar"}
              </p>
            </div>

            <div>
              <p className="text-xs text-white/40">
                Pie legal
              </p>
              <p className="text-sm text-white/80">
                {emailChannel?.footer_text
                  ? "Configurado"
                  : "Sin configurar"}
              </p>
            </div>
          </div>
        </section>
      )}

      {error && (
        <div className="rounded-lg border border-red-400/20 bg-red-400/10 p-3 text-sm text-red-200">
          {error}
        </div>
      )}

      <input
        className="w-full rounded border border-white/10 bg-white/[0.03] p-2"
        placeholder="Nombre campaña"
        value={name}
        onChange={(event) =>
          setName(event.target.value)
        }
        disabled={loading || saving}
      />

      <input
        className="w-full rounded border border-white/10 bg-white/[0.03] p-2"
        placeholder="Asunto"
        value={subject}
        onChange={(event) =>
          setSubject(event.target.value)
        }
        disabled={loading || saving}
      />

      <textarea
        className="min-h-48 w-full rounded border border-white/10 bg-white/[0.03] p-2"
        placeholder="Contenido HTML"
        value={html}
        onChange={(event) =>
          setHtml(event.target.value)
        }
        disabled={loading || saving}
      />

      <button
        disabled={loading || saving}
        onClick={handleSave}
        className="rounded border border-white/10 px-4 py-2"
      >
        {loading
          ? "Cargando..."
          : saving
            ? "Guardando..."
            : emailCampaign
              ? "Guardar Email"
              : "Crear Email"}
      </button>
    </section>
  );
}


