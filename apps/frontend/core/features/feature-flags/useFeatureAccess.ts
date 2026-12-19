"use client";

import { useEffect, useState } from "react";
import { useWorkspace } from "@/features/workspace/hooks/useWorkspace";
import { canAccessFeature } from "./feature-access.service";


export function useFeatureAccess() {
  const { workspaceId } = useWorkspace();

  const [features, setFeatures] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);


  useEffect(() => {
    if (!workspaceId) return;


    async function load() {

      const available = [
        "dashboard.read",
        "leads.read",
      ];


      const allowed = [];

      for (const feature of available) {

        const result =
          await canAccessFeature(
            feature,
            {
              workspaceId,
            }
          );


        if (result) {
          allowed.push(feature);
        }
      }


      setFeatures(allowed);
      setLoading(false);
    }


    load();

  }, [workspaceId]);


  function can(feature: string) {
    return features.includes(feature);
  }


  return {
    can,
    loading,
  };
}