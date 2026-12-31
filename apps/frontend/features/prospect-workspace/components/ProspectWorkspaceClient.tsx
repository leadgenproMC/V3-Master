"use client";
import { useState } from "react";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import type {
  ProspectWorkspace,
} from "../mappers/prospect-workspace.mapper";

import ProspectAIInteraction from "./ProspectAIInteraction";
import ChannelSelector from "./ChannelSelector";
import ProspectStrategyPanel from "./ProspectStrategyPanel";

interface ProspectWorkspaceClientProps {
  workspace: ProspectWorkspace;
  locale: string;
}

export default function ProspectWorkspaceClient({
  workspace,
  locale,
}: ProspectWorkspaceClientProps) {
  const prospect = workspace.prospect;

  const [selectedChannel, setSelectedChannel] = useState<string | null>(null);
  const [strategySelection, setStrategySelection] = useState<{
    strategyResultId: string;
    strategyOptionId: string;
  } | null>(null);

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

        {/* Contenedor 1: IA Conversacional - ancho completo, primero, disponible inmediatamente */}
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
            prompts={[
              "¿Cuál es el mejor canal para contactar con este prospecto?",
              "¿Por qué este prospecto tiene este nivel de oportunidad?",
              "¿Qué propuesta de valor debería ofrecer?",
              "¿Quiénes son las personas clave para contactar?",
            ]}
          />
        </section>

        {/* Contenedor 2: Selección de canal - tres columnas, debajo de la IA */}
        <section className="mb-8">
          <ChannelSelector
            workspaceId={workspace.workspaceId}
            prospectWorkspaceId={workspace.id}
            locale={locale}
            selectedChannel={selectedChannel}
            onChannelSelect={setSelectedChannel}
          />
        </section>

        {/* Preparación estratégica - disponible tras seleccionar canal */}
        {selectedChannel && (
          <>
            <section className="mb-8">
              <ProspectStrategyPanel
                workspaceId={workspace.workspaceId}
                prospectWorkspaceId={workspace.id}
                locale={locale}
                onStrategySelected={(selection) => {
                  setStrategySelection({
                    strategyResultId: selection.strategyResultId,
                    strategyOptionId: selection.strategyOptionId,
                  });
                }}
              />
            </section>

            {strategySelection && (
              <section className="mb-8">
                <div className="rounded-xl border border-white/10 bg-white/[0.03] p-6">
                  <p className="text-xs uppercase tracking-[0.14em] text-white/35">
                    Continuar
                  </p>
                  <h2 className="mt-2 text-lg font-medium text-white">
                    Preparar ejecución en Workspace Editor
                  </h2>
                  <p className="mt-2 text-sm text-white/60">
                    La estrategia y el canal seleccionado se conservarán al
                    pasar al editor.
                  </p>
                  <Link
                    href={`/${locale}/workspace/${workspace.workspaceId}/workspace-editor?sourceProspectWorkspaceId=${workspace.id}&strategyResultId=${strategySelection.strategyResultId}&selectedStrategyOptionId=${strategySelection.strategyOptionId}`}
                    className="inline-flex items-center gap-2 text-sm text-[#6000FC] transition hover:text-[#6000FC]/80 underline underline-offset-4"
                  >
                    Abrir Workspace Editor <span className="ml-1">→</span>
                  </Link>
                </div>
              </section>
            )}
          </>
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
