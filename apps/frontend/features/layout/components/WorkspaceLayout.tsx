"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

import WorkspaceSidebar from "./WorkspaceSidebar";
import WorkspaceHeader from "./WorkspaceHeader";

import WelcomeModal from "@/components/onboarding/WelcomeModal";

interface WorkspaceLayoutProps {
  children: React.ReactNode;
  user: any;
  locale: string;
  workspaceId: string;
  showWelcomeModal: boolean;
  workspaces?: Array<any>;
  organizations?: Array<any>;
  personalAccount?: any | null;
}

export default function WorkspaceLayout({
  children,
  user,
  locale,
  workspaceId,
  showWelcomeModal,
  workspaces,
  organizations,
  personalAccount,
}: WorkspaceLayoutProps) {
  const pathname = usePathname();
  const normalizedPathname = pathname.replace(/\/+$/, "");
  const isMarketingApproachPage =
    normalizedPathname.endsWith("/marketing-approach");

  const [
    sidebarExpanded,
    setSidebarExpanded,
  ] = useState(false);

  const [
    mobileSidebarOpen,
    setMobileSidebarOpen,
  ] = useState(false);

  const [
    welcomeOpen,
    setWelcomeOpen,
  ] = useState(showWelcomeModal);

  const [
    welcomeError,
    setWelcomeError,
  ] = useState("");

  useEffect(() => {
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMobileSidebarOpen(false);
      }
    }

    document.addEventListener(
      "keydown",
      handleEscape
    );

    return () => {
      document.removeEventListener(
        "keydown",
        handleEscape
      );
    };
  }, []);

  useEffect(() => {
    const isLocked =
      mobileSidebarOpen ||
      welcomeOpen;

    if (!isLocked) {
      document.body.style.overflow = "";
      return;
    }

    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileSidebarOpen, welcomeOpen]);

  async function completeWelcome() {
    setWelcomeError("");

    try {
      const response =
        await fetch(
          "/api/onboarding",
          {
            method: "PATCH",
            credentials: "include",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              workspaceId,
            }),
          }
        );

      if (!response.ok) {

        let message =
          "No se pudo completar el onboarding.";

        try {

          const data =
            await response.json();

          if (
            data?.error
          ) {

            message =
              data.error;

          }

        } catch {

          // Mantener mensaje genérico.

        }

        setWelcomeError(
          message
        );

        console.error(
          "ONBOARDING COMPLETE ERROR",
          response.status,
          message,
        );

      }

      setWelcomeOpen(false);

      if (response.ok) {
        await new Promise(
          (resolve) =>
            setTimeout(resolve, 300)
        );

        window.location.reload();
      }
    } catch (error) {

      const message =
        error instanceof Error
          ? error.message
          : "Error inesperado.";

      setWelcomeError(
        message
      );

      console.error(
        "ONBOARDING COMPLETE EXCEPTION",
        error,
      );

      setWelcomeOpen(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#09090b] text-white">
      <WorkspaceSidebar
        locale={locale}
        workspaceId={workspaceId}
        mobileOpen={mobileSidebarOpen}
        onExpandedChange={setSidebarExpanded}
        onMobileClose={() => setMobileSidebarOpen(false)}
      />

      <WorkspaceHeader
        locale={locale}
        user={user}
        workspaceId={workspaceId}
        onMenuToggle={() =>
          setMobileSidebarOpen((current) => !current)
        }
        mobileMenuOpen={mobileSidebarOpen}
        workspaces={workspaces}
        organizations={organizations}
        personalAccount={personalAccount}
      />

      <div
        className={`
          flex
          min-h-screen
          flex-col
          pt-16
          transition-[margin]
          duration-200
          ease-out

          ${sidebarExpanded ? "lg:ml-64" : "lg:ml-20"}
        `}
      >
        <main className="min-w-0 flex-1">
          <div
            className={
              isMarketingApproachPage
                ? "min-w-0 px-0 py-6 sm:py-8 lg:py-8"
                : "px-4 py-6 sm:px-6 sm:py-8 lg:px-10 lg:py-8 xl:px-16"
            }
          >
            <div
              className={
                isMarketingApproachPage
                  ? "w-full max-w-none workspace-typography"
                  : "mx-auto w-full max-w-[1800px] workspace-typography"
              }
            >
              {children}
            </div>
          </div>
        </main>
      </div>

      {welcomeOpen && (
        <WelcomeModal
          onComplete={completeWelcome}
          onClose={() => setWelcomeOpen(false)}
          error={welcomeError}
        />
      )}
    </div>
  );
}
