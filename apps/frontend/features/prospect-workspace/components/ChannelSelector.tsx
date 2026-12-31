"use client";

import { useState } from "react";

import {
  Mail,
  MessageCircle,
  Share2,
} from "lucide-react";

interface ChannelSelectorProps {
  workspaceId: string;
  prospectWorkspaceId: string;
  locale: string;
  selectedChannel: string | null;
  onChannelSelect: (channel: string) => void;
}

const channels: {
  id: string;
  label: string;
  description: string;
  icon: typeof Mail;
  accent: string;
}[] = [
  {
    id: "email",
    label: "Email Marketing",
    description: "Crea una estrategia de contacto por email.",
    icon: Mail,
    accent: "from-violet-500/20 to-indigo-500/10",
  },
  {
    id: "whatsapp",
    label: "WhatsApp Marketing",
    description: "Programa mensajes directos, seguimiento y confirmación de interés en un canal más cercano.",
    icon: MessageCircle,
    accent: "from-emerald-500/20 to-green-500/10",
  },
  {
    id: "social",
    label: "Redes Sociales Marketing",
    description: "Alinea la narrativa, mensajes clave y tonos de contenido por red social.",
    icon: Share2,
    accent: "from-cyan-500/20 to-sky-500/10",
  },
];

export default function ChannelSelector({
  workspaceId,
  prospectWorkspaceId,
  locale,
  selectedChannel,
  onChannelSelect,
}: ChannelSelectorProps) {
  return (
    <section className="mb-8">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-lg font-medium text-white">
            Elige cómo quieres contactar
          </h2>
          <p className="mt-1 text-sm text-white/40">
            Puedes cambiar de canal en cualquier momento.
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-3">
        {channels.map((channel) => {
          const Icon = channel.icon;
          const isSelected = selectedChannel === channel.id;

          return (
            <button
              key={channel.id}
              type="button"
              onClick={() => onChannelSelect(channel.id)}
              disabled={isSelected}
              className={
                "group block rounded-2xl border p-5 text-left transition " +
                (isSelected
                  ? "border-white/30 bg-white/[0.07]"
                  : "border-white/10 bg-white/[0.025] hover:border-white/20 hover:bg-white/[0.05]")
              }
            >
              <div className="flex items-center gap-4 mb-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-black/20">
                  <Icon size={20} className="text-white" />
                </div>

                {isSelected ? (
                  <span className="text-xs text-white/55">
                    Seleccionada
                  </span>
                ) : null}
              </div>

              <h3 className="mt-5 text-sm font-medium text-white">
                {channel.label}
              </h3>

              <p className="mt-2 text-xs leading-5 text-white/40">
                {channel.description}
              </p>

              <span className="mt-5 inline-block text-xs text-white/35 transition group-hover:text-white/65">
                Comenzar →
              </span>
            </button>
          );
        })}
      </div>

      {selectedChannel && (
        <div className="mt-6 rounded-xl border border-white/10 bg-white/[0.03] p-4">
          <p className="text-xs uppercase tracking-[0.14em] text-white/35">
            Canal seleccionado
          </p>
          <p className="mt-1 text-sm font-medium text-white">
            {channels.find((c) => c.id === selectedChannel)?.label}
          </p>
          <p className="mt-2 text-xs text-white/40">
            La selección se conserva en esta página para preparar la
            estrategia y continuar hacia Workspace Editor.
          </p>
        </div>
      )}
    </section>
  );
}
