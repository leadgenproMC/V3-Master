import { redirect } from "next/navigation";

interface ChannelStaticPageProps {
  params: Promise<{
    locale: string;
    workspaceId: string;
    prospectWorkspaceId: string;
  }>;
}

export default async function ChannelStaticPage({
  params,
}: ChannelStaticPageProps) {
  const {
    locale,
    workspaceId,
    prospectWorkspaceId,
  } = await params;

  redirect(
    `/${locale}/workspace/${workspaceId}/prospect-workspaces/${prospectWorkspaceId}`
  );
}
