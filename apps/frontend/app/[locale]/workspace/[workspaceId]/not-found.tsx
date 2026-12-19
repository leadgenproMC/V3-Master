import Link from "next/link";

type NotFoundCopy = {
  title: string;
  desc: string;
  back: string;
};

const COPY: Record<string, NotFoundCopy> = {
  es: {
    title: "Workspace no encontrado",
    desc: "No se encontró este workspace o no tienes acceso a él.",
    back: "Volver a mis workspaces",
  },
  en: {
    title: "Workspace not found",
    desc: "This workspace was not found or you do not have access to it.",
    back: "Go to my workspaces",
  },
  it: {
    title: "Workspace non trovato",
    desc: "Questo workspace non è stato trovato o non hai accesso ad esso.",
    back: "Torna ai miei workspace",
  },
};

interface WorkspaceNotFoundProps {
  params: Promise<{
    locale: string;
    workspaceId: string;
  }>;
}

export default async function WorkspaceNotFound({
  params,
}: WorkspaceNotFoundProps) {
  let locale = "es";
  let workspaceId = "";
  try {
    const resolved = await params;
    locale = resolved?.locale ?? "es";
    workspaceId = resolved?.workspaceId ?? "";
  } catch {
    locale = "es";
    workspaceId = "";
  }

  const copy: NotFoundCopy = COPY[locale] ?? COPY.es;

  return (
    <div className="min-h-screen bg-[#09090b] text-white flex items-center justify-center">
      <div className="px-4 text-center">
        <h1 className="text-4xl font-bold mb-2">{copy.title}</h1>
        <p className="text-white/50 mb-6">{copy.desc}</p>
        <Link
          href={`/${locale}/workspace/${workspaceId}/dashboard`}
          className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-4 py-2 text-sm text-white/80 transition hover:border-white/20 hover:bg-white/[0.06] hover:text-white"
        >
          {copy.back}
        </Link>
      </div>
    </div>
  );
}
