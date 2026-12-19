"use client";

import { useEffect, useState } from "react";
import { useWorkspace } from "@/features/workspace/hooks/useWorkspace";
import { resolveWorkspacePermissions } from "../services/rbac-billing.service";


export function useWorkspacePermissions() {

  const { workspaceId } = useWorkspace();

  const [permissions, setPermissions] =
    useState<string[]>([]);

  const [loading, setLoading] =
    useState(true);


  useEffect(() => {

    if (!workspaceId) return;


    async function load() {

      const result =
        await resolveWorkspacePermissions(
          workspaceId
        );


      setPermissions(
        result.features
      );


      setLoading(false);
    }


    load();


  }, [workspaceId]);


  function can(feature: string) {
    return permissions.includes(feature);
  }


  return {
    can,
    loading,
  };
}