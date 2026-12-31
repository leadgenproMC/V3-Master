import Link from "next/link";
import { ArrowRight } from "lucide-react";

import {
  getServerContext,
} from "@/core/context/server-context";

import {
  getProspectWorkspacesApplication,
} from "@/features/prospect-workspace/application/get-prospect-workspaces.application";

interface ProspectWorkspacesIndexPageProps {
  params: Promise<{
    locale: string;
    workspaceId: string;
  }>;
}

export default async function ProspectWorkspacesIndexPage({
  params,
}: ProspectWorkspacesIndexPageProps) {
  const {
    locale,
    workspaceId,
  } = await params;

  const {
    userId,
  } = await getServerContext(workspaceId);

  const workspaces =
    await getProspectWorkspacesApplication({
      workspaceId,
      userId,
    });

  return (
    <main className="min-h-full px-6 py-8 text-white">
      <div className="mx-auto w-full max-w-7xl">
        <div className="mb-8">
          <h1
            className="text-2xl font-semibold tracking-tight"
          >
            Espacios de trabajo de prospecto
          </h1>
          <p className="mt-1 text-sm text-white/45">
            Lista de espacios de trabajo creados por prospecto en este
            workspace.
          </p>
        </div>

        {workspaces.length === 0 ? (
          <div
            className="
              rounded-2xl
              border
              border-white/10
              bg-white/[0.03]
              p-12
              text-center
            "
          >
            <h2 className="text-lg font-medium text-white">
              No hay espacios de trabajo de prospecto
            </h2>
            <p className="mt-2 text-sm text-white/50">
              Aún no se ha creado ningún espacio de trabajo para un
              prospecto en este workspace.
            </p>
          </div>
        ) : (
          <div
            className="
              rounded-xl
              border
              border-white/10
              bg-white/[0.03]
            "
          >
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-white/10">
                  <th className="pb-3 text-xs uppercase tracking-[0.14em] text-white/40">
                    Prospecto
                  </th>
                  <th className="pb-3 text-xs uppercase tracking-[0.14em] text-white/40">
                    Estado
                  </th>
                  <th className="pb-3 text-xs uppercase tracking-[0.14em] text-white/40">
                    Creado
                  </th>
                  <th className="pb-3 text-xs uppercase tracking-[0.14em] text-white/40 text-right">
                    Abrir
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {workspaces.map((workspace) => (
                  <tr
                    key={workspace.id}
                    className="hover:bg-white/[0.02] transition"
                  >
                    <td className="p-4">
                      <div className="font-medium text-white">
                        {workspace.prospect.companyName}
                      </div>
                      <div className="text-xs text-white/50">
                        {workspace.prospect.niche}
                        ·
                        {workspace.prospect.location}
                      </div>
                    </td>
                    <td className="p-4">
                      <span
                        className="
                          rounded-full
                          border
                          border-white/10
                          bg-white/[0.02]
                          px-3
                          py-1
                          text-xs
                          uppercase
                          tracking-[0.1em]
                          text-white/60
                        "
                      >
                        {workspace.status}
                      </span>
                    </td>
                    <td className="p-4 text-xs text-white/50">
                      {new Date(
                        workspace.createdAt
                      ).toLocaleDateString()}
                    </td>
                    <td className="p-4 text-right">
                      <Link
                        href={`/${locale}/workspace/${workspaceId}/prospect-workspaces/${workspace.id}`}
                        className="
                          inline-flex
                          items-center
                          gap-1
                          text-sm
                          text-[#6000FC]
                          hover:text-[#6000FC]/80
                          underline
                          underline-offset-4
                        "
                      >
                        Abrir
                        <ArrowRight size={14} />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </main>
  );
}
