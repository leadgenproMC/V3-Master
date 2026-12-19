import Link from "next/link";

type NotFoundCopy = {
  title: string;
  desc: string;
  back: string;
};

const COPY: Record<string, NotFoundCopy> = {
  es: {
    title: "Página no encontrada",
    desc: "La página que buscas no existe o no está disponible.",
    back: "Volver al inicio",
  },
  en: {
    title: "Page not found",
    desc: "The page you are looking for does not exist or is not available.",
    back: "Go to home",
  },
  it: {
    title: "Pagina non trovata",
    desc: "La pagina che cerchi non esiste o non è disponibile.",
    back: "Torna all'inizio",
  },
};

interface LocaleNotFoundProps {
  params: Promise<{ locale: string }>;
}

export default async function LocaleNotFound({
  params,
}: LocaleNotFoundProps) {
  let locale = "es";
  try {
    const resolved = await params;
    locale = resolved?.locale ?? "es";
  } catch {
    locale = "es";
  }

  const copy: NotFoundCopy = COPY[locale] ?? COPY.es;

  return (
    <div className="min-h-screen bg-[#09090b] text-white flex items-center justify-center">
      <div className="px-4 text-center">
        <h1 className="text-4xl font-bold mb-2">{copy.title}</h1>
        <p className="text-white/50 mb-6">{copy.desc}</p>
        <Link
          href={`/${locale}/login`}
          className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-4 py-2 text-sm text-white/80 transition hover:border-white/20 hover:bg-white/[0.06] hover:text-white"
        >
          {copy.back}
        </Link>
      </div>
    </div>
  );
}
