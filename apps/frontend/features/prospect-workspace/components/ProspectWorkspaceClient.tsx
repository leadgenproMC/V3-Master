"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import {
  Mail,
  MessageCircle,
  Share2,
  Building2,
  Clock,
} from "lucide-react";

import type {
  ProspectWorkspace,
} from "../mappers/prospect-workspace.mapper";

import ProspectAIInteraction from "./ProspectAIInteraction";

interface ProspectWorkspaceClientProps {
  workspace: ProspectWorkspace;
  locale: string;
}

const channels = [
  {
    id: "email",
    title: "Email Marketing",
    description: "Crea una estrategia de contacto por email.",
    icon: Mail,
  },
  {
    id: "whatsapp",
    title: "WhatsApp",
    description: "Prepara una secuencia de contacto directa.",
    icon: MessageCircle,
  },
  {
    id: "social",
    title: "Redes Sociales",
    description: "Elige la red y diseña tu interacción.",
    icon: Share2,
  },
];

const aiPrompts = [
  "¿Cuál es el mejor canal para contactar con este prospecto?",
  "¿Por qué este prospecto tiene este nivel de oportunidad?",
  "¿Qué propuesta de valor debería ofrecer?",
  "¿Quiénes son las personas clave para contactar?",
];

export default function ProspectWorkspaceClient({
  workspace,
  locale,
}: ProspectWorkspaceClientProps) {
  const prospect = workspace.prospect;

  const hasContactData =
    Boolean(prospect.website) ||
    Boolean(prospect.email) ||
    Boolean(prospect.phone);

  return (
    <main className="min-h-full px-6 py-8 text-white">
      <section className="mx-auto w-full max-w-7xl">

        <header className="mb-8">
          <p className="text-xs uppercase tracking-[0.2em] text-white/35">
            Prospect Workspace
          </p>

          <h1 className="mt-2 text-3xl font-semibold tracking-tight">
            {prospect.companyName}
          </h1>

          <p className="mt-2 text-sm text-white/45">
            {prospect.niche} · {prospect.location}
          </p>

          <div className="mt-4 flex flex-wrap gap-2">
            <span className="rounded-full border border-white/10 bg-white/[0.02] px-3 py-1 text-xs uppercase tracking-[0.1em] text-white/60">
              {prospect.qualification ?? "Sin calificar"}
            </span>
            <span className="rounded-full border border-white/10 bg-white/[0.02] px-3 py-1 text-xs uppercase tracking-[0.1em] text-white/60">
              {workspace.status}
            </span>
          </div>
        </header>

        <section className="mb-8 grid gap-6 md:grid-cols-3">
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
            <p className="text-xs uppercase tracking-[0.14em] text-white/35">
              Empresa
            </p>
            <p className="mt-2 text-sm text-white/70 leading-snug">
              {prospect.companyName}
            </p>
          </div>

          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
            <p className="text-xs uppercase tracking-[0.14em] text-white/35">
              Sector / Nicho
            </p>
            <p className="mt-2 text-sm text-white/70 leading-snug">
              {prospect.niche}
            </p>
          </div>

          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
            <p className="text-xs uppercase tracking-[0.14em] text-white/35">
              Ubicación
            </p>
            <p className="mt-2 text-sm text-white/70 leading-snug">
              {prospect.location}
            </p>
          </div>
        </section>

        <section className="mb-8 rounded-2xl border border-white/10 bg-white/[0.03] p-6">
          <p className="text-xs uppercase tracking-[0.16em] text-white/35">
            Asistente IA
          </p>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-white/50">
            Analiza el prospecto y pregunta lo que necesites para definir tu estrategia comercial.
          </p>
          <ProspectAIInteraction
            workspaceId={workspace.workspaceId}
            prospectId={prospect.id}
            section="profile"
            prompts={aiPrompts}
          />
        </section>

        <section className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-medium">
                Elige cómo quieres contactar
              </h2>
              <p className="mt-1 text-sm text-white/40">
                Puedes cambiar de canal en cualquier momento.
              </p>
            </div>
          </div>

          <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {channels.map((channel) => {
              const Icon = channel.icon;

              const href =
                `/${locale}/workspace/${workspace.workspaceId}/prospect-workspaces/${workspace.id}/${channel.id}`;

              return (
                <Link
                  key={channel.id}
                  href={href}
                  className="
                    group
                    block
                    rounded-2xl
                    border
                    border-white/10
                    bg-white/[0.025]
                    p-5
                    text-left
                    transition
                    hover:border-white/20
                    hover:bg-white/[0.05]
                  "
                >
                  <Icon
                    size={21}
                    strokeWidth={1.5}
                    className="text-white/65"
                  />

                  <h3 className="mt-5 text-sm font-medium text-white">
                    {channel.title}
                  </h3>

                  <p className="mt-2 text-xs leading-5 text-white/40">
                    {channel.description}
                  </p>

                  <span className="mt-5 inline-block text-xs text-white/35 transition group-hover:text-white/65">
                    Comenzar →
                  </span>
                </Link>
              );
            })}
          </div>
        </section>

        {hasContactData && (
          <section className="mb-8 rounded-2xl border border-white/10 bg-white/[0.03] p-6">
            <p className="text-xs uppercase tracking-[0.16em] text-white/35">
              Datos de contacto
            </p>

            <div className="mt-4 grid gap-3 md:grid-cols-3">
              {prospect.website && (
                <div className="flex items-center gap-3">
                  <Building2 size={16} className="text-white/40" />
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.1em] text-white/35">
                      Sitio web
                    </p>
                    <p className="text-sm text-white/70 break-all">
                      {prospect.website}
                    </p>
                  </div>
                </div>
              )}

              {prospect.email && (
                <div className="flex items-center gap-3">
                  <Mail size={16} className="text-white/40" />
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.1em] text-white/35">
                      Email
                    </p>
                    <p className="text-sm text-white/70">
                      {prospect.email}
                    </p>
                  </div>
                </div>
              )}

              {prospect.phone && (
                <div className="flex items-center gap-3">
                  <Clock size={16} className="text-white/40" />
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.1em] text-white/35">
                      Teléfono
                    </p>
                    <p className="text-sm text-white/70">
                      {prospect.phone}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        <div className="mt-8">
          <Link
            href={`/${locale}/workspace/${workspace.workspaceId}/leads`}
            className="inline-flex items-center gap-2 text-sm text-white/40 transition hover:text-white"
          >
            <ArrowLeft size={15} />
            Volver a prospectos
          </Link>
        </div>

      </section>
    </main>
  );
}
