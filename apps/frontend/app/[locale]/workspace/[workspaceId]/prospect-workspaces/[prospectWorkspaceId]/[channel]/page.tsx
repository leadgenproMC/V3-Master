import Link from "next/link";
import {
  ArrowLeft,
  Mail,
  MessageCircle,
  Share2,
} from "lucide-react";
import { notFound } from "next/navigation";

import { getServerContext } from "@/core/context/server-context";
import { getUser } from "@/core/auth/server/get-user";

import {
  getProspectWorkspaceApplication,
} from "@/features/prospect-workspace/application/get-prospect-workspace.application";
import ProspectStrategyPanelWrapper from "@/features/prospect-workspace/components/ProspectStrategyPanelWrapper";

interface ChannelPageProps {
  params: Promise<{
    locale: string;
    workspaceId: string;
    prospectWorkspaceId: string;
    channel: string;
  }>;
}

const channelConfig: Record<
  string,
  {
    label: string;
    icon: typeof Mail;
    accent: string;
    description: string;
    objective: string;
    structure: string;
  }
> = {
  email: {
    label: "Email Marketing",
    icon: Mail,
    accent: "from-violet-500/20 to-indigo-500/10",
    description:
      "Diseña la secuencia inicial, la propuesta de valor y la CTA del primer contacto.",
    objective:
      "Construir un primer contacto relevante que genere una respuesta.",
    structure:
      "Asunto, propuesta de valor, mensaje, CTA y seguimiento.",
  },

  whatsapp: {
    label: "WhatsApp Marketing",
    icon: MessageCircle,
    accent: "from-emerald-500/20 to-green-500/10",
    description:
      "Programa mensajes directos, seguimiento y confirmación de interés en un canal más cercano.",
    objective:
      "Abrir una conversación directa con un mensaje breve y relevante.",
    structure:
      "Mensaje inicial, propuesta, respuesta, seguimiento y cierre.",
  },

  social: {
    label: "Social Media Marketing",
    icon: Share2,
    accent: "from-cyan-500/20 to-sky-500/10",
    description:
      "Alinea la narrativa, mensajes clave y tonos de contenido por red social.",
    objective:
      "Generar reconocimiento e interacción antes o durante el contacto comercial.",
    structure:
      "Red social, narrativa, contenido, interacción y seguimiento.",
  },
};

export default async function ProspectChannelPage({
  params,
}: ChannelPageProps) {
  const {
    locale,
    workspaceId,
    prospectWorkspaceId,
    channel,
  } = await params;

  const {
    workspaceId: resolvedWorkspaceId,
  } = await getServerContext(workspaceId);

  const user = await getUser();

  const safeChannel = channelConfig[channel];

  if (!safeChannel) {
    notFound();
  }

  const prospectWorkspace =
    await getProspectWorkspaceApplication({
      workspaceId: resolvedWorkspaceId,
      prospectWorkspaceId,
      userId: user?.id ?? "",
    });

  const prospect = prospectWorkspace.prospect;
  const Icon = safeChannel.icon;

  return (
    <main className="min-h-full px-1 py-4 text-white">
      <div className="mx-auto w-full max-w-6xl space-y-6">

        <Link
          href={`/${locale}/workspace/${resolvedWorkspaceId}/prospect-workspaces/${prospectWorkspaceId}`}
          className="inline-flex items-center gap-2 text-sm text-white/50 transition hover:text-white"
        >
          <ArrowLeft size={15} />
          Volver al prospect workspace
        </Link>

        <section
          className={`rounded-2xl border border-white/10 bg-gradient-to-br ${safeChannel.accent} p-6`}
        >
          <div className="flex flex-col gap-5 md:flex-row md:items-start md:justify-between">

            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-black/20">
                <Icon size={20} className="text-white" />
              </div>

              <div>
                <p className="text-[10px] uppercase tracking-[0.2em] text-white/50">
                  Canal de ejecución
                </p>

                <h1 className="mt-1 text-3xl font-semibold tracking-tight">
                  {safeChannel.label}
                </h1>
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-black/15 px-4 py-3">
              <p className="text-[10px] uppercase tracking-[0.16em] text-white/40">
                Prospecto
              </p>

              <p className="mt-1 text-sm font-medium text-white">
                {prospect.companyName}
              </p>

              <p className="mt-1 text-xs text-white/45">
                {prospect.niche} · {prospect.location}
              </p>
            </div>

          </div>

          <p className="mt-5 max-w-3xl text-sm leading-6 text-white/70">
            {safeChannel.description}
          </p>
        </section>

        <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
          <div>
            <p className="text-xs uppercase tracking-[0.16em] text-white/35">
              Contexto del prospecto
            </p>

            <h2 className="mt-2 text-xl font-semibold text-white">
              Estrategia de contacto para {prospect.companyName}
            </h2>

            <p className="mt-2 max-w-3xl text-sm leading-6 text-white/60">
              Este canal trabaja sobre el Prospect Workspace seleccionado.
              La estrategia debe partir de la información y cualificación
              disponible del prospecto, no de una campaña genérica.
            </p>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-white/10 bg-black/20 p-4">
              <p className="text-xs uppercase tracking-[0.14em] text-white/35">
                Objetivo
              </p>

              <p className="mt-2 text-sm leading-6 text-white/70">
                {safeChannel.objective}
              </p>
            </div>

            <div className="rounded-xl border border-white/10 bg-black/20 p-4">
              <p className="text-xs uppercase tracking-[0.14em] text-white/35">
                Estructura
              </p>

              <p className="mt-2 text-sm leading-6 text-white/70">
                {safeChannel.structure}
              </p>
            </div>
          </div>
        </section>

        <section className="grid gap-6 lg:grid-cols-3">

          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
            <p className="text-xs uppercase tracking-[0.16em] text-white/35">
              Información disponible
            </p>

            <h2 className="mt-3 text-lg font-medium text-white">
              Base de personalización
            </h2>

            <ul className="mt-3 space-y-2 text-sm leading-6 text-white/60">
              <li>• Empresa: {prospect.companyName}</li>
              <li>• Nicho: {prospect.niche}</li>
              <li>• Ubicación: {prospect.location}</li>
            </ul>
          </div>

          <div id="strategy-preparation" className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
            <p className="text-xs uppercase tracking-[0.16em] text-white/35">
              Preparación
            </p>

            <h2 className="mt-3 text-lg font-medium text-white">
              Definir estrategia
            </h2>

            <ProspectStrategyPanelWrapper
              workspaceId={resolvedWorkspaceId}
              prospectWorkspaceId={prospectWorkspaceId}
              locale={locale}
            />
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
            <p className="text-xs uppercase tracking-[0.16em] text-white/35">
              Siguiente paso
            </p>

            <h2 className="mt-3 text-lg font-medium text-white">
              Continuar con campaña
            </h2>

            <p className="mt-2 text-sm leading-6 text-white/60">
              Una vez definida la estrategia del canal, podrá convertirse
              en una ejecución dentro del sistema de Campaign.
            </p>
          </div>

        </section>

        <section className="rounded-2xl border border-white/10 bg-zinc-950/80 p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">

            <div>
              <p className="text-xs uppercase tracking-[0.16em] text-white/35">
                Próxima etapa
              </p>

              <h2 className="mt-2 text-xl font-semibold text-white">
                Preparar ejecución
              </h2>

              <p className="mt-1 text-sm text-white/50">
                {safeChannel.label} · {prospect.companyName}
              </p>
            </div>

            <Link
              href="#strategy-preparation"
              className="inline-flex items-center justify-center rounded-xl border border-[#6000FF]/30 bg-[#6000FF]/10 px-4 py-2 text-sm font-medium text-white transition hover:border-[#6000FF]/50 hover:bg-[#6000FF]/20"
            >
              Definir estrategia
            </Link>

          </div>

          <ul className="mt-6 space-y-3 text-sm text-white/65">
            <li>• Definir la promesa de valor más clara para este prospecto.</li>
            <li>• Adaptar el mensaje al canal seleccionado.</li>
            <li>• Alinear CTA con la intención de compra o conversación.</li>
            <li>• Establecer seguimiento y métricas de respuesta.</li>
          </ul>
        </section>

      </div>
    </main>
  );
}






