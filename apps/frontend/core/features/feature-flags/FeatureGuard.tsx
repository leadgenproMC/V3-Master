"use client";

import { ReactNode } from "react";
import { useFeatureAccess } from "./useFeatureAccess";

export function FeatureGuard({
  feature,
  children,
}: {
  feature: string;
  children: ReactNode;
}) {
  const { can, loading } = useFeatureAccess();

  if (loading) return null;

  if (!can(feature)) return null;

  return <>{children}</>;
}


