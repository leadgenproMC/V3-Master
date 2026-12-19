"use client";

import { usePathname } from "next/navigation";

import AuthLayout from "@/components/layout/AuthLayout";
import PublicHeader from "@/components/layout/PublicHeader";

const AUTH_PATHS = ["/registro", "/login", "/confirmacion", "/recuperar-contrasena", "/reset-password"];

interface PlatformLayoutProps {
  children: React.ReactNode;
  locale: string;
}

export default function PlatformLayout({
  children,
  locale,
}: PlatformLayoutProps) {
  const pathname = usePathname();

  const isAuthRoute = AUTH_PATHS.some(
    (path) =>
      pathname === `/${locale}${path}` ||
      pathname.startsWith(`/${locale}${path}/`),
  );

  const isWorkspaceRoute = pathname.startsWith(
    `/${locale}/workspace`,
  );
  const isWorkspaceChromeRoute = ["/planes", "/precios", "/checkout"].some(
    (route) =>
      pathname === `/${locale}${route}` ||
      pathname.startsWith(`/${locale}${route}/`),
  );

  if (isAuthRoute) {
    return (
      <AuthLayout locale={locale}>
        {children}
      </AuthLayout>
    );
  }

  if (isWorkspaceRoute) {
    return (
      <div className="min-h-screen bg-[#09090b] text-white">
        <main className="flex-1 pt-16">
          <div className="px-4 py-6 sm:px-6 sm:py-8 lg:px-10 lg:py-8 xl:px-16">
            <div className="mx-auto w-full max-w-[1800px]">
              {children}
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (isWorkspaceChromeRoute) {
    return (
      <div className="min-h-screen bg-[#09090b] text-white">
        {children}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#09090b] text-white">
      <PublicHeader locale={locale} />

      <main className="flex-1 pt-14">
        <div className="px-4 py-6 sm:px-6 sm:py-8 lg:px-10 lg:py-8 xl:px-16">
          <div className="mx-auto w-full max-w-[1800px]">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
