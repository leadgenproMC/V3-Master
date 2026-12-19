import Link from "next/link";
import { ArrowLeft, Zap } from "lucide-react";

import { getServerContext } from "@/core/context/server-context";

interface PowerPageProps {
  params: Promise<{
    locale: string;
    workspaceId: string;
  }>;
}

export default async function PowerPage({ params }: PowerPageProps) {
  const { locale, workspaceId } = await params;
  await getServerContext(workspaceId);

  return (
    <main className="min-h-full text-white">
      <div className="mx-auto w-full max-w-5xl space-y-6">
        <Link
          href={`/${locale}/workspace/${workspaceId}/dashboard`}
          className="inline-flex items-center gap-2 text-sm text-white/50 transition hover:text-white"
        >
          <ArrowLeft size={15} />
          Volver al dashboard
        </Link>

        <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-[#6000FF]/10">
              <Zap size={20} className="text-[#6000FF]" />
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-[0.2em] text-white/35">Power User</p>
              <h1 className="mt-1 text-3xl font-semibold tracking-tight">Acciones avanzadas</h1>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-white/10 bg-zinc-950/80 p-6">
          <p className="text-sm leading-6 text-white/60">
            Desde aquí se habilitarán tareas avanzadas para automatización, personalización y optimización comercial del flujo de prospección.
          </p>
        </section>
      </div>
    </main>
  );
}


