"use client";

import { useFeatureAccess } from "../hooks/useFeatureAccess";

export function FeatureGuard({
  feature,
  children,
}: {
  feature: string;
  children: React.ReactNode;
}) {
  const { allowed, loading } = useFeatureAccess(feature);

  if (loading) return null;
  if (!allowed) return null;

  return <>{children}</>;
}


