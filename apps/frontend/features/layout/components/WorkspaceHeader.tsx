"use client";

import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { useEffect, useState, useRef } from "react";
import {
  Languages,
  Menu,
  X,
  Bell,
  User,
  CheckCircle,
  AlertTriangle,
} from "lucide-react";

import {
  getDictionary,
} from "@/core/i18n/get-dictionary";

import type { Locale } from "@/core/i18n/config";

import { useRealtimeCredits } from "@/core/credits/hooks/useRealtimeCredits";
import UserMenu from "@/features/layout/components/UserMenu";

const LEADGENPRO_ISOTIPO =
  "https://res.cloudinary.com/dekh6hwys/image/upload/v1782554834/Lead-gen-pro-logo-192_ewpdap.png";

interface WorkspaceHeaderProps {
  locale: string;
  user?: any;
  workspaceId?: string;
  onMenuToggle?: () => void;
  mobileMenuOpen?: boolean;
  workspaces?: Array<any>;
  organizations?: Array<any>;
  personalAccount?: any | null;
}

export default function WorkspaceHeader({
  locale,
  user,
  workspaceId,
  onMenuToggle,
  mobileMenuOpen = false,
  workspaces,
  organizations,
  personalAccount,
}: WorkspaceHeaderProps) {
  const [dictionary, setDictionary] =
    useState<Record<string, any> | null>(null);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [orgLogoUrl, setOrgLogoUrl] = useState<string | null>(null);
  const [isOrganization, setIsOrganization] = useState(false);
  const mountedRef = useRef(false);
  const [notifications, setNotifications] = useState<Array<{
    id: string;
    title: string;
    body: string;
    type: string;
    read: boolean;
    data: any;
    created_at: string;
    updated_at: string;
  }>>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const router = useRouter();
  const pathname = usePathname();

  const { balance, spendableBalance } = useRealtimeCredits(workspaceId);

  useEffect(() => {
    getDictionary(
      locale as Locale,
    ).then(
      (dict) => {
        if (mountedRef.current) {
          setDictionary(dict);
        }
      },
    );

    return () => {
      mountedRef.current = false;
    };
  }, [locale]);

  useEffect(() => {
    mountedRef.current = true;

    async function loadProfile() {
      try {
        const response = await fetch("/api/user/profile", {
          cache: "no-store",
        });

        if (response.ok) {
          const data = await response.json();
          if (mountedRef.current && data.profile) {
            setAvatarUrl(data.profile.avatarUrl ?? null);
          }
        }
      } catch {
        // Ignore errors; avatar remains null (fallback to initial)
      }
    }

    async function loadOrgLogo() {
      if (!workspaceId) {
        return;
      }

      try {
        const response = await fetch(
          `/api/organization/logo?workspaceId=${workspaceId}`,
          {
            cache: "no-store",
          },
        );

        if (response.ok) {
          const data = await response.json();
          if (mountedRef.current) {
            setOrgLogoUrl(data.logoUrl ?? null);
            setIsOrganization(Boolean(data.hasOrganization));
          }
        }
      } catch {
        // Ignore errors; org logo remains null (fallback to isotipo)
      }
    }

    loadProfile();
    loadOrgLogo();

    async function loadNotifications() {
      try {
        setNotificationsLoading(true);
        const response = await fetch("/api/notifications", {
          cache: "no-store",
        });

        if (response.ok) {
          const data = await response.json();
          if (mountedRef.current) {
            setNotifications(data.notifications ?? []);
            setUnreadCount(data.unreadCount ?? 0);
          }
        }
      } catch {
        // Ignore errors; notifications remain empty
      } finally {
        if (mountedRef.current) {
          setNotificationsLoading(false);
        }
      }
    }

    loadNotifications();

    return () => {
      mountedRef.current = false;
    };
  }, [locale, workspaceId]);

  async function markAsRead(notificationId: string) {
    try {
      const response = await fetch(`/api/notifications/${notificationId}`, {
        method: "PATCH",
      });

      if (response.ok) {
        setNotifications((prev) =>
          prev.map((n) =>
            n.id === notificationId ? { ...n, read: true } : n,
          ),
        );
        setUnreadCount((prev) => Math.max(0, prev - 1));
      }
    } catch {
      // Ignore errors
    }
  }

  async function markAllAsRead() {
    try {
      const response = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAllRead: true }),
      });

      if (response.ok) {
        setNotifications((prev) =>
          prev.map((n) => ({ ...n, read: true })),
        );
        setUnreadCount(0);
      }
    } catch {
      // Ignore errors
    }
  }

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setLangMenuOpen(false);
        setProfileMenuOpen(false);
        setNotificationsOpen(false);
      }
    }

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const handleLangChange = (newLocale: string) => {
    const newPathname = pathname.replace(`/${locale}`, `/${newLocale}`);
    router.push(newPathname);
    setLangMenuOpen(false);
  };

  const nav = dictionary?.nav ?? {};

  const headerLogo = orgLogoUrl ?? LEADGENPRO_ISOTIPO;

  return (
    <header
      className="
        fixed
        inset-x-0
        top-0
        z-40
        h-16
        bg-[#09090b]
      "
    >
      <div
        className="
          flex
          h-full
          items-center
          justify-between
          px-4
          sm:px-6
        "
      >
        <div
          className="
            flex
            items-center
            gap-2
          "
        >
          <button
            type="button"
            aria-label={
              mobileMenuOpen
                ? dictionary?.common?.closeNav ?? "Close navigation"
                : dictionary?.common?.openNav ?? "Open navigation"
            }
            aria-expanded={mobileMenuOpen}
            onClick={onMenuToggle}
            className="
              flex
              h-10
              w-10
              items-center
              justify-center
              rounded-lg
              border
              border-white/10
              bg-white/[0.03]
              text-white/70
              transition
              hover:border-white/20
              hover:bg-white/[0.06]
              hover:text-white
              lg:hidden
            "
          >
            {mobileMenuOpen ? (
              <X
                size={19}
                strokeWidth={1.7}
              />
            ) : (
              <Menu
                size={19}
                strokeWidth={1.7}
              />
            )}
          </button>

            <Link
              href={`/${locale}/workspace/${workspaceId}/generator-leads`}
              aria-label="LeadGenPro - Generator Leads"
              className="
                flex
                h-10
                relative
                shrink-0
                items-center
                justify-center
                gap-2
              "
            >
              <img
                src={headerLogo}
                alt={dictionary?.settings?.organizationLogo ?? "Organization logo"}
                className="
                  h-9
                  w-9
                  object-contain
                  drop-shadow-[0_0_8px_rgba(96,0,252,0.35)]
                "
              />
              <span className="whitespace-nowrap text-sm font-semibold tracking-tight text-white sm:text-base">
                LeadGenPro
              </span>
              {isOrganization && (
                <span className="
                  absolute
                  -bottom-1
                  -right-1
                  z-10
                  h-5
                  min-w-5
                  rounded-full
                  border
                  border-[#09090b]
                  bg-[#111113]
                  text-[10px]
                  font-medium
                  text-[#6000FC]
                  flex items-center justify-center
                ">
                  Org
                </span>
              )}
            </Link>
        </div>

        <div className="flex items-center gap-3 sm:gap-5 lg:gap-7">
          <Link
            href={
              workspaceId
                ? `/${locale}/workspace/${workspaceId}/como-funciona`
                : `/${locale}/workspace`
            }
            className="text-sm text-zinc-400 transition-colors hover:text-zinc-200 sm:text-base lg:text-lg"
          >
            {nav.howItWorks ?? ""}
          </Link>

          <Link
            href={
              workspaceId
                ? `/${locale}/workspace/${workspaceId}/credits`
                : `/${locale}/workspace`
            }
            className="flex items-center gap-1 text-sm font-medium text-zinc-400 transition-colors hover:text-zinc-200 sm:text-base lg:text-lg"
          >
            {nav.credits ?? ""}:{" "}
            <span
              className="font-semibold text-zinc-400"
            >
              {balance === null ? "—" : spendableBalance}
            </span>
          </Link>

          <Link
            href={`/${locale}/precios`}
            className="text-sm text-[#6000FC] transition-colors hover:text-[#7c3dff] sm:text-base lg:text-lg"
          >
            {nav.pricing ?? ""}
          </Link>

          <div className="relative">
            <button
              type="button"
              aria-label={dictionary?.notifications?.title ?? "Notifications"}
              aria-expanded={notificationsOpen}
              onClick={() => {
                setNotificationsOpen((current) => !current);
                setLangMenuOpen(false);
                setProfileMenuOpen(false);
              }}
              className="
                group
                flex
                h-9
                w-9
                items-center
                justify-center
                overflow-hidden
                rounded-lg
                border
                border-white/10
                bg-white/[0.03]
                text-white/60
                transition-all
                duration-200
                hover:border-white/20
                hover:bg-white/[0.06]
                hover:text-white
              "
            >
              <div className="relative">
                <Bell
                  size={18}
                  strokeWidth={1.5}
                />
                {unreadCount > 0 && (
                  <span
                    className="
                      absolute
                      -top-1
                      -right-1
                      z-10
                      h-5
                      w-5
                      rounded-full
                      border
                      border-[#09090b]
                      bg-[#6000FC]
                      text-[10px]
                      font-bold
                      text-white
                      flex items-center justify-center
                    "
                  >
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </div>
            </button>

            {notificationsOpen && (
              <div
                className="
                  absolute
                  right-0
                  mt-2
                  w-64
                  rounded-xl
                  border
                  border-white/[0.10]
                  bg-[#111113]
                  shadow-2xl
                  shadow-black/40
                  backdrop-blur-xl
                  p-3
                  z-50
                "
              >
                <div className="px-3 pb-2">
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-xs font-medium text-white/40 uppercase tracking-wider">
                      {dictionary?.notifications?.title ?? "Notificaciones"}
                    </p>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllAsRead}
                        disabled={notificationsLoading}
                        className="
                          flex
                          items-center
                          gap-1
                          rounded
                          border
                          border-white/10
                          bg-white/[0.03]
                          px-2
                          py-0.5
                          text-[10px]
                          text-white/60
                          transition
                          disabled:opacity-50
                          disabled:cursor-not-allowed
                          hover:border-white/20
                          hover:bg-white/[0.06]
                          hover:text-white
                        "
                      >
                        {dictionary?.notifications?.markAllRead ?? "Marcar todo como leído"}
                      </button>
                    )}
                  </div>

                  {notificationsLoading ? (
                    <div className="flex items-center justify-center min-h-[200px]">
                      <p className="text-xs text-white/40">
                      {dictionary?.notifications?.loading ?? "Loading..."}
                    </p>
                    </div>
                  ) : notifications.length === 0 ? (
                    <div className="flex items-center justify-center min-h-[200px]">
                      <p className="text-xs text-white/40">
                        {dictionary?.notifications?.empty ?? "No new notifications"}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1">
                      {notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => markAsRead(n.id)}
                          onMouseDown={(e) => e.preventDefault()}
                          className="
                            flex
                            items-start
                            gap-2
                            rounded-lg
                            border
                            border-white/10
                            bg-white/[0.03]
                            px-3
                            py-2.5
                            text-left
                            transition
                            hover:border-white/20
                            hover:bg-white/[0.06]
                            focus-visible:outline-none
                            focus-visible:ring-1
                            focus-visible:ring-[#6000FC]
                          "
                        >
                          <div className="flex items-center gap-2">
                            {n.type === "success" ? (
                              <CheckCircle
                                size={14}
                                strokeWidth={1.5}
                                className="text-green-400"
                              />
                            ) : n.type === "warning" ? (
                              <AlertTriangle
                                size={14}
                                strokeWidth={1.5}
                                className="text-amber-400"
                              />
                            ) : n.type === "error" ? (
                              <AlertTriangle
                                size={14}
                                strokeWidth={1.5}
                                className="text-rose-400"
                              />
                            ) : (
                              <Bell
                                size={14}
                                strokeWidth={1.5}
                                className="text-fuchsia-400"
                              />
                            )}
                            <span
                              className={`
                                text-xs
                                font-medium
                                truncate
                                ${n.read ? "text-white/50" : "text-white"}
                              `}
                            >
                              {n.title}
                            </span>
                            {!n.read && (
                              <span className="
                                h-1.5
                                w-1.5
                                rounded-full
                                bg-[#6000FC]
                                flex-shrink-0
                              " />
                            )}
                          </div>
                          <p
                            className={`
                              text-[10px]
                              mt-0.5
                              leading-tight
                              ${n.read ? "text-white/40" : "text-white/60"}
                            `}
                          >
                            {n.body}
                          </p>
                          <p
                            className="
                              text-[10px]
                              mt-1
                              text-white/30
                              font-normal
                            "
                          >
                            {new Date(n.created_at).toLocaleDateString(
                              locale,
                              { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" },
                            )}
                          </p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="relative">
            <button
              type="button"
              aria-label="Cambiar idioma"
              aria-expanded={langMenuOpen}
              onClick={() => {
                setLangMenuOpen((current) => !current);
                setProfileMenuOpen(false);
                setNotificationsOpen(false);
              }}
              className="
                group
                flex
                h-9
                w-9
                items-center
                overflow-hidden
                rounded-lg
                border
                border-white/10
                bg-white/[0.03]
                text-white/60
                transition-all
                duration-200
                hover:w-36
                hover:border-white/20
                hover:bg-white/[0.06]
                hover:text-white
              "
            >
              <span
                className="
                  flex
                  h-9
                  w-9
                  shrink-0
                  items-center
                  justify-center
                "
              >
                <Languages
                  size={18}
                  strokeWidth={1.5}
                />
              </span>

              <span
                className="
                  hidden
                  whitespace-nowrap
                  pr-3
                  text-sm
                  opacity-0
                  transition-opacity
                  duration-150
                  group-hover:opacity-100
                  sm:inline
                "
              >
                {nav.language ?? ""}
              </span>
            </button>

            {langMenuOpen && (
              <div
                className="
                  absolute
                  right-0
                  mt-2
                  w-28
                  rounded-lg
                  border
                  border-white/10
                  bg-zinc-950
                  p-1
                  shadow-2xl
                  z-50
                "
              >
                {Object.entries(dictionary?.nav?.languageNames ?? {
  es: "Español",
  en: "English",
  it: "Italiano",
}).map(
                  ([code, label]) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => {
                        handleLangChange(code);
                      }}
                      className="
                        flex
                        w-full
                        items-center
                        gap-3
                        px-3
                        py-2
                        text-sm
                        text-white
                        hover:bg-white/[0.05]
                        transition-colors
                        "
                    >
                      {locale === code && (
                        <span
                          className="
                            w-4
                            h-4
                            shrink-0
                            rounded-full
                            bg-[#6000FC]
                            flex items-center justify-center
                          "
                        >
                          <span className="text-[10px] text-white">
                            ✓
                          </span>
                        </span>
                      )}
                      {String(label)}
                    </button>
                  ),
                )}
              </div>
            )}
          </div>

            <div className="relative">
            <button
              type="button"
              aria-label={dictionary?.nav?.profile ?? "User profile"}
              aria-expanded={profileMenuOpen}
              onClick={() => {
                setProfileMenuOpen((current) => !current);
                setLangMenuOpen(false);
                setNotificationsOpen(false);
              }}
              className="
                group
                flex
                h-9
                w-9
                items-center
                justify-center
                overflow-hidden
                rounded-lg
                border
                border-white/10
                bg-white/[0.03]
                text-white/60
                transition-all
                duration-200
                hover:border-white/20
                hover:bg-white/[0.06]
                hover:text-white
              "
            >
              <span
                className="
                  flex
                  h-9
                  w-9
                  shrink-0
                  items-center
                  justify-center
                  rounded-lg
                  border
                  border-[#6000FC]/20
                  bg-gradient-to-br from-[#6000FC]/10 to-[#6000FC]/5
                  shadow-[0_0_15px_rgba(96,0,252,0.25)]
                  transition-all
                  duration-200
                  group-hover:border-[#6000FC]/40
                  group-hover:shadow-[0_0_25px_rgba(96,0,252,0.40)]
                "
              >
                <User
                  size={17}
                  strokeWidth={1.6}
                  className="text-[#6000FC] group-hover:text-[#6000FC]"
                />
              </span>
            </button>

            {profileMenuOpen && (
              <UserMenu
                user={user}
                onClose={() => setProfileMenuOpen(false)}
                locale={locale}
                workspaceId={workspaceId ?? ""}
                avatarUrl={avatarUrl}
                isOrganization={isOrganization}
                workspaces={workspaces}
                organizations={organizations}
                personalAccount={personalAccount}
              />
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
