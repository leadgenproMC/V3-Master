"use client";

import { useEffect, useState } from "react";

import { canAccessFeature } from "../engine/feature.access.engine";
import { useAuth } from "@/lib/auth/use-auth";


type UseFeatureAccessOptions = {
  workspaceId: string;
};


export function useFeatureAccess(
  feature: string,
  {
    workspaceId,
  }: UseFeatureAccessOptions
) {

  const {
    user,
  } = useAuth();


  const [allowed, setAllowed] =
    useState(false);


  const [loading, setLoading] =
    useState(true);



  useEffect(() => {

    if (!user?.id || !workspaceId) {
      return;
    }


    const userId = user.id;



    async function check() {

      try {

        setLoading(true);


        const result =
          await canAccessFeature(
            feature,
            {
              userId,
              workspaceId,
            }
          );


        setAllowed(
          result.allowed
        );


      } catch (error) {

        console.error(
          "FEATURE_ACCESS_ERROR",
          error
        );


        setAllowed(false);


      } finally {

        setLoading(false);

      }

    }



    check();



  }, [
    feature,
    workspaceId,
    user?.id
  ]);



  return {
    allowed,
    loading,
  };

}