"use client";

import Link from "next/link";
import {
  Pencil,
  Pause,
  Play,
  Trash2,
  ExternalLink,
  Sparkles,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import type { Campaign } from "../types/campaign.types";
import CampaignTestExecutionPanel from "./CampaignTestExecutionPanel";

interface CampaignListClientProps {
  campaigns: Campaign[];
  locale: string;
  workspaceId: string;
  dictionary: {
    title: string;
    empty: string;
    emptySubtitle: string;
    status: Record<string, string>;
    fields: {
      subject: string;
      channel: string;
      created: string;
    };
    actions: {
      open: string;
      edit: string;
      delete: string;
      pause: string;
      start: string;
      resume: string;
    };
    tooltips: {
      pause: {
        active: string;
        inactive: string;
      };
      start: {
        paused: string;
        default: string;
      };
    };
    confirmDelete: string;
    errors: {
      deleting: string;
      pausing: string;
      starting: string;
    };
  };
}

const statusBadgeColor = {
  active:
    "bg-emerald-600/20 text-emerald-300 border-emerald-600/30",
  draft:
    "bg-gray-600/20 text-gray-300 border-gray-600/30",
  completed:
    "bg-blue-600/20 text-blue-300 border-blue-600/30",
  scheduled:
    "bg-yellow-600/20 text-yellow-300 border-yellow-600/30",
  paused:
    "bg-orange-600/20 text-orange-300 border-orange-600/30",
};

export default function CampaignListClient({
  campaigns,
  locale,
  workspaceId,
  dictionary,
}: CampaignListClientProps) {
  const router = useRouter();

  const [deletingCampaignId, setDeletingCampaignId] =
    useState<string | null>(null);

  const [error, setError] =
    useState<string | null>(null);
  const [updatingCampaignId, setUpdatingCampaignId] =
    useState<string | null>(null);

  const handleDelete = async (
    campaign: Campaign
  ) => {
    if (deletingCampaignId) {
      return;
    }

    const confirmed = window.confirm(
      dictionary.confirmDelete.replace("{name}", campaign.name)
    );

    if (!confirmed) {
      return;
    }

    setDeletingCampaignId(campaign.id);
    setError(null);

    try {
      const response = await fetch(
        `/api/campaigns/${campaign.id}`,
        {
          method: "DELETE",
        }
      );

      const result = await response.json();

      if (!response.ok || !result.ok) {
        throw new Error(
          result.error || "ERROR_DELETING_CAMPAIGN"
        );
      }

      router.refresh();
    } catch (deleteError) {
      console.error(
        "DELETE CAMPAIGN FROM LIST ERROR",
        deleteError
      );

      setError(
        deleteError instanceof Error
          ? deleteError.message
          : "ERROR_DELETING_CAMPAIGN"
      );
    } finally {
      setDeletingCampaignId(null);
    }
  };

  const handlePauseCampaign = async (campaign: Campaign) => {
    if (campaign.status !== "active" || updatingCampaignId) {
      return;
    }

    setUpdatingCampaignId(campaign.id);
    setError(null);

    try {
      const response = await fetch(`/api/campaigns/${campaign.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "paused" }),
      });
      const result = await response.json();

      if (!response.ok || !result.ok) {
        throw new Error(result.error || "ERROR_PAUSING_CAMPAIGN");
      }

      router.refresh();
    } catch (pauseError) {
      console.error("PAUSE CAMPAIGN FROM LIST ERROR", pauseError);
      setError(
        pauseError instanceof Error
          ? pauseError.message
          : "ERROR_PAUSING_CAMPAIGN"
      );
    } finally {
      setUpdatingCampaignId(null);
    }
  };

  const handleStartResumeCampaign = async (campaign: Campaign) => {
    if (
      campaign.status === "active" ||
      campaign.status === "completed" ||
      updatingCampaignId
    ) {
      return;
    }

    setUpdatingCampaignId(campaign.id);
    setError(null);

    try {
      const response = await fetch(`/api/campaigns/${campaign.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "active" }),
      });
      const result = await response.json();

      if (!response.ok || !result.ok) {
        throw new Error(result.error || "ERROR_STARTING_CAMPAIGN");
      }

      router.refresh();
    } catch (startError) {
      console.error("START CAMPAIGN FROM LIST ERROR", startError);
      setError(
        startError instanceof Error
          ? startError.message
          : "ERROR_STARTING_CAMPAIGN"
      );
    } finally {
      setUpdatingCampaignId(null);
    }
  };

  if (campaigns.length === 0) {
    return (
      <div className="rounded-2xl border border-white/10 bg-zinc-950/80 p-12 text-center">
        <Sparkles className="mx-auto mb-4 h-8 w-8 text-white/40" />

        <p className="text-white/60">
          {dictionary.empty}
        </p>

        <p className="mt-2 text-sm text-white/40">
          {dictionary.emptySubtitle}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {error && (
        <div className="rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {campaigns.map((campaign) => {
        const isDeleting =
          deletingCampaignId === campaign.id;

        return (
          <div
            key={campaign.id}
            className="rounded-2xl border border-white/10 bg-zinc-950/80 p-5 transition hover:border-white/20 hover:bg-zinc-950"
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <Link
                href={`/${locale}/workspace/${workspaceId}/campaign/${campaign.id}`}
                className="min-w-0 flex-1"
              >
                <div className="flex flex-wrap items-center gap-3">
                  <h3 className="text-base font-medium text-white">
                    {campaign.name}
                  </h3>

                  <span
                    className={`inline-flex rounded-full border px-2 py-1 text-xs font-medium ${
                      statusBadgeColor[campaign.status]
                    }`}
                  >
                    {dictionary.status[campaign.status]}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap gap-4 text-sm text-white/60">
                  {campaign.subject && (
                    <div>
                      <p className="text-xs text-white/40">
                        {dictionary.fields.subject}
                      </p>

                      <p className="line-clamp-1 text-white/60">
                        {campaign.subject}
                      </p>
                    </div>
                  )}

                  <div>
                    <p className="text-xs text-white/40">
                      {dictionary.fields.channel}
                    </p>

                    <p className="capitalize text-white/60">
                      {campaign.channel}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-white/40">
                      {dictionary.fields.created}
                    </p>

                    <p className="text-white/60">
                      {new Date(
                        campaign.createdAt
                      ).toLocaleDateString("es-ES")}
                    </p>
                  </div>
                </div>
              </Link>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <CampaignTestExecutionPanel
                  campaignId={campaign.id}
                  hasFlow={Boolean(campaign.flow)}
                  status={campaign.status}
                  compact
                />

                {campaign.status === "active" ? (
                  <button
                    type="button"
                    title={dictionary.tooltips.pause.active}
                    aria-label={`${dictionary.actions.pause} ${campaign.name}`}
                    disabled={
                      campaign.status !== "active" ||
                      updatingCampaignId === campaign.id
                    }
                    onClick={() => void handlePauseCampaign(campaign)}
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border p-0 transition disabled:cursor-not-allowed disabled:opacity-40 ${
                      campaign.status === "active"
                        ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-100 hover:bg-emerald-500/25"
                        : "border-white/15 bg-white/[0.04] text-white/60"
                    }`}
                  >
                    <Pause size={14} />
                  </button>
                ) : (
                  <button
                    type="button"
                    title={
                      campaign.status === "paused"
                        ? dictionary.tooltips.start.paused
                        : dictionary.tooltips.start.default
                    }
                    aria-label={
                      campaign.status === "paused"
                        ? `${dictionary.actions.resume} ${campaign.name}`
                        : `${dictionary.actions.start} ${campaign.name}`
                    }
                    disabled={
                      campaign.status === "completed" ||
                      updatingCampaignId === campaign.id
                    }
                    onClick={() => void handleStartResumeCampaign(campaign)}
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border p-0 transition disabled:cursor-not-allowed disabled:opacity-40 ${
                      campaign.status === "completed"
                        ? "border-white/15 bg-white/[0.04] text-white/60"
                        : "border-emerald-400/40 bg-emerald-500/15 text-emerald-100 hover:bg-emerald-500/25"
                    }`}
                  >
                    <Play size={14} />
                  </button>
                )}

                <Link
                  href={`/${locale}/workspace/${workspaceId}/campaign/${campaign.id}`}
                  title={dictionary.actions.open}
                  aria-label={`${dictionary.actions.open} ${campaign.name}`}
                  className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/5 p-0 text-white/50 transition hover:bg-white/10 hover:text-white"
                >
                  <ExternalLink size={16} />
                </Link>

                <Link
                  href={`/${locale}/workspace/${workspaceId}/workspace-editor?campaignId=${campaign.id}`}
                  title={dictionary.actions.edit}
                  aria-label={`${dictionary.actions.edit} ${campaign.name}`}
                  className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#6000FF]/10 p-0 text-[#b99aff] transition hover:bg-[#6000FF]/20 hover:text-white"
                >
                  <Pencil size={16} />
                </Link>

                <button
                  type="button"
                  title={dictionary.actions.delete}
                  aria-label={`${dictionary.actions.delete} ${campaign.name}`}
                  disabled={isDeleting}
                  onClick={() => handleDelete(campaign)}
                  className="flex h-9 w-9 items-center justify-center rounded-lg bg-red-500/10 p-0 text-red-300 transition hover:bg-red-500/20 hover:text-red-200 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {isDeleting ? (
                    <span className="block h-4 w-4 animate-pulse rounded-full bg-current" />
                  ) : (
                    <Trash2 size={16} />
                  )}
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

