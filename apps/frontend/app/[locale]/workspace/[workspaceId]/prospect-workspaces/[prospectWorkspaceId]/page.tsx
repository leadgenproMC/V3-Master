import Link from "next/link";
import { getUser } from "@/core/auth/server/get-user";
import { ArrowLeft } from "lucide-react";

import {
  getServerContext,
} from "@/core/context/server-context";

import {
  getProspectWorkspaceApplication,
} from "@/features/prospect-workspace/application/get-prospect-workspace.application";

import ProspectWorkspaceClient from "@/features/prospect-workspace/components/ProspectWorkspaceClient";


interface ProspectWorkspacePageProps {
  params: Promise<{
    locale: string;
    workspaceId: string;
    prospectWorkspaceId: string;
  }>;
}


export default async function ProspectWorkspacePage({
  params,
}: ProspectWorkspacePageProps) {

  const {
    locale,
    prospectWorkspaceId,
  } = await params;

  const { workspaceId } = await params;

  const user = await getUser();

  await getServerContext(workspaceId);


  const prospectWorkspace =
    await getProspectWorkspaceApplication({
      workspaceId,
      prospectWorkspaceId,
      userId: user?.id ?? "",
    });


  return (
    <main className="min-h-full">

      <div className="mx-auto w-full max-w-7xl px-6 pt-6">

        <Link
          href={`/${locale}/workspace/${workspaceId}/leads`}
          className="
            inline-flex
            items-center
            gap-2
            text-sm
            text-white/40
            transition
            hover:text-white
          "
        >
          <ArrowLeft size={15} />
          Prospectos
        </Link>

      </div>


      <ProspectWorkspaceClient
        workspace={prospectWorkspace}
        locale={locale}
      />

    </main>
  );
}







