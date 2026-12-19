import { redirect } from "next/navigation";

import {
  getServerContext,
} from "@/core/context/server-context";


interface WorkspacePageProps {

  params: Promise<{
    locale: string;
  }>;

}


export default async function WorkspacePage({
  params,
}: WorkspacePageProps) {


  const {
    locale,
  } = await params;


  try {


    const context =
      await getServerContext();


    redirect(
      `/${locale}/workspace/${context.workspaceId}/generator-leads`
    );


  } catch(error) {


    if(
      error instanceof Error &&
      error.message === "UNAUTHENTICATED"
    ){

      redirect(
        `/${locale}/login`
      );

    }


    throw error;

  }

}
