import Link from "next/link";
import { ArrowLeft, Plug } from "lucide-react";

import { getServerContext } from "@/core/context/server-context";

interface IntegrationPageProps {
  params: Promise<{
    locale: string;
    workspaceId: string;
  }>;
}

export default async function IntegrationPage({ params }: IntegrationPageProps) {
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
              <Plug size={20} className="text-[#6000FF]" />
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-[0.2em] text-white/35">Integration</p>
              <h1 className="mt-1 text-3xl font-semibold tracking-tight">Conectores y automatizaciones</h1>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-white/10 bg-zinc-950/80 p-6">
          <p className="text-sm leading-6 text-white/60">
            Aquí se conectarán las herramientas de outreach, CRM, email, WhatsApp, redes sociales y datos de negocio para automatizar el flujo completo.
          </p>
        </section>
      </div>
    </main>
  );
}


