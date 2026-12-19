import { ShieldCheck } from "lucide-react";

export default function MarketsPremiumNotice({ locale }: { locale: string }) {
  const isEnglish = locale.toLowerCase().startsWith("en");

  return (
    <main className="min-h-full text-white">
      <div className="mx-auto w-full max-w-7xl space-y-7 pb-10">
        <header className="border-b border-white/10 pb-5">
          <p className="text-[10px] uppercase tracking-[0.2em] text-white/40">
            {isEnglish ? "Market intelligence" : "Inteligencia de mercado"}
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">Mercados</h1>
        </header>
        <section
          aria-labelledby="markets-premium-title"
          className="rounded-2xl border border-white/10 bg-white/[0.025] p-6 sm:p-8"
        >
          <div className="flex items-start gap-3">
            <ShieldCheck size={20} className="mt-0.5 shrink-0 text-violet-300" />
            <div>
              <h2 id="markets-premium-title" className="text-lg font-semibold">
                {isEnglish ? "Available on Premium" : "Disponible en Premium"}
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-white/55">
                {isEnglish
                  ? "Market research is available to workspaces on the Premium plan."
                  : "Las investigaciones de mercado están disponibles para los workspaces con el plan Premium."}
              </p>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
