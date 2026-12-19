"use client";

import { useParams } from "next/navigation";


export function useWorkspace() {

  const params = useParams();


  const workspaceId =
    params?.workspaceId as string | undefined;


  if (!workspaceId) {
    throw new Error(
      "WORKSPACE_ID_MISSING"
    );
  }


  return {
    workspaceId,
  };
}