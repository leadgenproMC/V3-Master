"use client";

import { useEffect, useState } from "react";
import { useWorkspace } from "@/features/workspace/hooks/useWorkspace";
import { canAccessFeature } from "@/core/features/feature-flags/feature-access.service";


export function useFeatureAccess(feature: string) {

  const { workspaceId } = useWorkspace();

  const [allowed, setAllowed] = useState(false);
  const [loading, setLoading] = useState(true);


  useEffect(() => {

    if (!workspaceId) return;


    async function check() {

      const result =
        await canAccessFeature(
          feature,
          {
            workspaceId,
          }
        );


      setAllowed(result);
      setLoading(false);
    }


    check();


  }, [feature, workspaceId]);


  return {
    allowed,
    loading,
  };
}


