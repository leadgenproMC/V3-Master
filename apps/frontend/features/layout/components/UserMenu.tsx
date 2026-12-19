"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  Bell,
  Building2,
  CreditCard,
  HelpCircle,
  LogOut,
  Palette,
  PlusCircle,
  Settings,
  Sun,
  Moon,
  Monitor,
  Users,
  UserPlus,
  X,
  Trash2,
} from "lucide-react";

import type { User as SupabaseUser } from "@supabase/supabase-js";

import {
  getDictionary,
} from "@/core/i18n/get-dictionary";

import type { Locale } from "@/core/i18n/config";

import { useTheme } from "@/core/theme/theme-context";
import { useRealtimeCredits } from "@/core/credits/hooks/useRealtimeCredits";

interface UserMenuDictionary {
  improvePlan: string;
  credits: string;
  createTeam: string;
  sendInvitation: string;
  invitations: string;
  revoke: string;
  settings: string;
  appearance: string;
  helpCenter: string;
  logout: string;
  user: string;
  emailPlaceholder: string;
  workspace: string;
  organizations: string;
  noOrganizations: string;
  createOrganization: string;
  createPersonalSpace: string;
  orgName: string;
  orgSlug: string;
  create: string;
  cancel: string;
  creating: string;
  uploadAvatar: string;
  removeAvatar: string;
  themeSystem: string;
  themeLight: string;
  themeDark: string;
  teamName: string;
  teamDescription: string;
  createTeamBtn: string;
  creatingTeam: string;
  teamCreated: string;
  inviteEmail: string;
  inviteRole: string;
  sendInvitationBtn: string;
  sendingInvitation: string;
  invitationSent: string;
  noInvitations: string;
  invitationsPending: string;
  expires: string;
  revokeInvitation: string;
  revoking: string;
  invitationRevoked: string;
  roleMember: string;
  roleAdmin: string;
  roleViewer: string;
}

interface UserMenuProps {
  user: SupabaseUser | null;
  onClose: () => void;
  locale: string;
  workspaceId: string;
  avatarUrl?: string | null;
  isOrganization?: boolean;
  workspaces?: Array<{
    id: string;
    name: string;
    slug: string;
    tenant_type: string;
    organization_id: string | null;
    role: string;
  }>;
  organizations?: Array<{
    id: string;
    name: string;
    slug: string;
    role: string;
  }>;
  personalAccount?: {
    id: string;
    user_id: string;
    display_name: string | null;
    plan: string;
  } | null;
}

interface TeamMember {
  id: string;
  email: string;
  role: string;
  token: string;
  expires_at: string;
  created_at: string;
}

export default function UserMenu({
  user,
  onClose,
  locale,
  workspaceId,
  avatarUrl,
  isOrganization = false,
  workspaces,
  organizations,
  personalAccount,
}: UserMenuProps) {
  const { balance, spendableBalance } = useRealtimeCredits(workspaceId);
  const [dictionary, setDictionary] =
    useState<Record<string, unknown> | null>(null);

  const {
    themePreference,
    getEffectiveTheme,
    setThemePreference,
  } = useTheme();

  const email =
    user?.email ?? "user@email.com";

  const name =
    user?.user_metadata?.full_name ??
    user?.user_metadata?.name ??
    "Usuario";

  const [teamModalOpen, setTeamModalOpen] = useState(false);
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [teamCreating, setTeamCreating] = useState(false);
  const [inviteSending, setInviteSending] = useState(false);
  const [teamError, setTeamError] = useState("");
  const [inviteError, setInviteError] = useState("");
  const [invitations, setInvitations] = useState<TeamMember[]>([]);
  const [invitesLoading, setInvitesLoading] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    getDictionary(
      locale as Locale,
    ).then(
      (dict) => {
        if (mounted) {
          setDictionary(dict);
        }
      },
    );

    return () => {
      mounted = false;
    };
  }, [locale]);

  useEffect(() => {
    loadInvitations();
  }, [workspaceId, locale]);

  async function loadInvitations() {
    setInvitesLoading(true);
    try {
      const response = await fetch(
        `/api/invitations`,
        {
          cache: "no-store",
        },
      );

      if (response.ok) {
        const data = await response.json();
        setInvitations(data.invitations ?? []);
      }
    } catch {
      // Ignore errors
    } finally {
      setInvitesLoading(false);
    }
  }

  async function handleCreateTeam(e: React.FormEvent) {
    e.preventDefault();
    setTeamCreating(true);
    setTeamError("");

    const formData = new FormData(e.currentTarget as HTMLFormElement);
    const name = formData.get("team-name") as string;
    const description = formData.get("team-description") as string;

    try {
      const response = await fetch("/api/teams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, description }),
      });


      const data = await response.json();

      if (!response.ok) {
        setTeamError(data.error || "Error creando equipo");
        return;
      }

      setTeamModalOpen(false);
      setTeamError("");
      (e.currentTarget as HTMLFormElement).reset();
    } catch {
      setTeamError("Error inesperado creando equipo");
    } finally {
      setTeamCreating(false);
    }
  }

  async function handleSendInvitation(e: React.FormEvent) {
    e.preventDefault();
    setInviteSending(true);
    setInviteError("");

    const formData = new FormData(e.currentTarget as HTMLFormElement);
    const email = formData.get("invite-email") as string;
    const role = formData.get("invite-role") as string;

    try {
      const response = await fetch("/api/invitations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, role }),
      });


      const data = await response.json();

      if (!response.ok) {
        setInviteError(data.error || "Error enviando invitación");
        return;
      }

      setInviteModalOpen(false);
      setInviteError("");
      (e.currentTarget as HTMLFormElement).reset();
      await loadInvitations();
    } catch {
      setInviteError("Error inesperado enviando invitación");
    } finally {
      setInviteSending(false);
    }
  }

  async function handleRevokeInvitation(id: string) {
    setRevokingId(id);
    try {
      const response = await fetch(`/api/invitations/${id}`, {
        method: "DELETE",
      });


      if (response.ok) {
        await loadInvitations();
      }
    } catch {
      // Ignore errors
    } finally {
      setRevokingId(null);
    }
  }

  const userMenu = (dictionary?.userMenu as UserMenuDictionary) ?? {
    improvePlan: "Upgrade Plan",
    credits: "Credits",
    createTeam: "Create Team",
    sendInvitation: "Send Invitation",
    invitations: "Pending Invitations",
    revoke: "Revoke",
    settings: "Settings",
    appearance: "Appearance",
    helpCenter: "Help center",
    logout: "Log out",
    user: "User",
    emailPlaceholder: "user@email.com",
    workspace: "My personal workspace",
    organizations: "Organizations",
    noOrganizations: "No organizations",
    createOrganization: "Create organization",
    createPersonalSpace: "Create personal space",
    orgName: "Organization name",
    orgSlug: "Identifier (slug)",
    create: "Create",
    cancel: "Cancel",
    creating: "Creating...",
    uploadAvatar: "Upload profile photo",
    removeAvatar: "Remove profile photo",
    themeSystem: "System",
    themeLight: "Light",
    themeDark: "Dark",
    teamName: "Team Name",
    teamDescription: "Description",
    createTeamBtn: "Create Team",
    creatingTeam: "Creating...",
    teamCreated: "Team created",
    inviteEmail: "Email",
    inviteRole: "Role",
    sendInvitationBtn: "Send Invitation",
    sendingInvitation: "Sending...",
    invitationSent: "Invitation sent",
    noInvitations: "No pending invitations",
    invitationsPending: "Pending invitations",
    expires: "Expires",
    revokeInvitation: "Revoke invitation",
    revoking: "Revoking...",
    invitationRevoked: "Invitation revoked",
  };

  return (
    <>
      <div
      role="menu"
      aria-label={(dictionary as Record<string, any>)?.nav?.profile ?? "User profile"}
      className="
        absolute
        right-0
        top-[calc(100%+10px)]
        z-[100]
        w-80
        max-h-[calc(100vh-120px)]
        overflow-y-auto
        rounded-xl
        border
        border-white/[0.10]
        bg-[#111113]
        shadow-2xl
        shadow-black/40
        backdrop-blur-xl
      "
    >
      {/* CABECERA USUARIO */}
      <div
        className="
          flex
          items-center
          justify-between
          gap-3
          p-4
        "
      >
        <div
          className="
            flex
            min-w-0
            items-center
            gap-3
          "
        >
          {/* AVATAR */}
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={(dictionary as Record<string, any>)?.userMenu?.user ?? "User avatar"}
              className="
                h-10
                w-10
                shrink-0
                rounded-full
                border
                border-white/10
                bg-white/[0.03]
                object-cover
              "
            />
          ) : (
            <div
              className="
                flex
                h-10
                w-10
                shrink-0
                items-center
                justify-center
                rounded-full
                border
                border-[#6000FC]/20
                bg-[#6000FC]/10
                text-[#6000FC]
              "
            >
              {name.charAt(0).toUpperCase()}
            </div>
          )}

          {/* DATOS */}
          <div className="min-w-0">
            <p
              className="
                truncate
                text-sm
                font-medium
                text-white
              "
            >
              {name}
            </p>

            <p
              className="
                truncate
                text-xs
                text-white/40
              "
            >
              {email}
            </p>

            <Link
              href={`/${locale}/workspace/${workspaceId}`}
              onClick={onClose}
              className="
                flex
                items-center
                gap-2
                mt-1
                rounded-lg
                px-3
                py-1.5
                text-xs
                text-white/60
                transition
                hover:bg-white/5
                hover:text-white
              "
            >
              <Users size={12} strokeWidth={1.5} />
              {userMenu.workspace ?? ""}
            </Link>

            <div className="mt-2 px-3 py-1">
              <p
                className="
                  text-xs
                  font-semibold
                  uppercase
                  tracking-[0.1em]
                  text-white/40
                  mb-1
                "
              >
                {userMenu.organizations ?? ""}
              </p>

              {organizations && organizations.length > 0 ? (
                organizations.map((org) => (
                  <Link
                    key={org.id}
                    href={`/${locale}/organization/${org.id}`}
                    onClick={onClose}
                    className="
                      flex
                      items-center
                      gap-2
                      rounded-lg
                      px-3
                      py-1.5
                      text-xs
                      text-white/60
                      transition
                      hover:bg-white/5
                      hover:text-white
                      mb-1
                    "
                  >
                    <Building2 size={12} strokeWidth={1.5} />
                    {org.name}
                  </Link>
                ))
              ) : (
                <p
                  className="
                    text-xs
                    text-white/40
                    px-3
                    py-1
                    mb-1
                  "
                >
                    {userMenu.noOrganizations ?? ""}
                </p>
              )}

              <Link
                href="/organization/create"
                onClick={onClose}
                className="
                  flex
                  items-center
                  gap-2
                  rounded-lg
                  px-3
                  py-1.5
                  text-xs
                  text-white/60
                  transition
                  hover:bg-white/5
                  hover:text-white
                  mb-1
                "
              >
                <PlusCircle size={12} strokeWidth={1.5} />
                {userMenu.createOrganization ?? ""}
              </Link>

              <Link
                href="/workspace/create"
                onClick={onClose}
                className="
                  flex
                  items-center
                  gap-2
                  rounded-lg
                  px-3
                  py-1.5
                  text-xs
                  text-white/60
                  transition
                  hover:bg-white/5
                  hover:text-white
                "
              >
                <UserPlus size={12} strokeWidth={1.5} />
                {userMenu.createPersonalSpace ?? ""}
              </Link>
            </div>
          </div>
        </div>

        {/* CERRAR */}
        <button
          type="button"
          onClick={onClose}
          aria-label={(dictionary as Record<string, any>)?.common?.closeNav ?? "Close menu"}
          className="
            flex
            h-7
            w-7
            shrink-0
            items-center
            justify-center
            rounded-md
            text-white/40
            transition
            hover:bg-white/5
            hover:text-white
          "
        >
          <X
            size={15}
            strokeWidth={1.5}
          />
        </button>
      </div>

      {/* SEPARADOR */}
      <div className="border-t border-white/[0.07]" />

      {/* OPCIONES */}
      <div className="p-3">
        {/* MEJORAR PLAN */}
        <Link
          href={`/${locale}/precios`}
          onClick={onClose}
          role="menuitem"
          className="
            flex
            items-center
            gap-3
            rounded-lg
            border
            border-[#6000FC]/30
            bg-[#6000FC]/10
            px-3
            py-2.5
            text-sm
            font-medium
            text-[#6000FC]
            transition
            hover:border-[#6000FC]/50
            hover:bg-[#6000FC]/20
          "
        >
          <CreditCard
            size={16}
            strokeWidth={1.5}
          />

          {userMenu.improvePlan}
        </Link>

        {/* CRÉDITOS */}
        <Link
          href={`/${locale}/workspace/${workspaceId}/dashboard`}
          onClick={onClose}
          role="menuitem"
          className="
            mt-1
            flex
            items-center
            justify-between
            rounded-lg
            px-3
            py-2.5
            text-sm
            text-white/60
            transition
            hover:bg-white/5
            hover:text-white
          "
        >
          <span className="flex items-center gap-3">
            <CreditCard
              size={16}
              strokeWidth={1.5}
            />

            {userMenu.credits}
          </span>

          <span
            className="
              rounded-md
              border
              border-white/10
              bg-white/[0.04]
              px-2
              py-0.5
              text-xs
              text-white/50
            "
          >
            {balance === null ? "—" : spendableBalance}
          </span>
        </Link>

        {/* CREAR EQUIPO (solo B2B con organización) */}
        {isOrganization && (
          <button
            type="button"
            onClick={() => {
              setTeamModalOpen(true);
              onClose();
            }}
            role="menuitem"
            className="
              mt-1
              flex
              items-center
              gap-3
              rounded-lg
              border
              border-white/10
              bg-white/[0.03]
              px-3
              py-2.5
              text-sm
              text-white/60
              transition
              hover:bg-white/5
              hover:text-white
            "
          >
            <UserPlus
              size={16}
              strokeWidth={1.5}
            />

            {userMenu.createTeam}
          </button>
        )}

        {/* ENVIAR INVITACIÓN */}
        <button
          type="button"
          onClick={() => {
            setInviteModalOpen(true);
            onClose();
          }}
          role="menuitem"
          className="
            mt-1
            flex
            items-center
            gap-3
            rounded-lg
            border
            border-white/10
            bg-white/[0.03]
            px-3
            py-2.5
            text-sm
            text-white/60
            transition
            hover:bg-white/5
            hover:text-white
          "
        >
          <UserPlus
            size={16}
            strokeWidth={1.5}
          />

          {userMenu.sendInvitation}
        </button>

        {/* SETTINGS */}
        <Link
          href={`/${locale}/workspace/${workspaceId}/settings`}
          onClick={onClose}
          role="menuitem"
          className="
            mt-1
            flex
            items-center
            gap-3
            rounded-lg
            px-3
            py-2.5
            text-sm
            text-white/60
            transition
            hover:bg-white/5
            hover:text-white
          "
        >
          <Settings
            size={16}
            strokeWidth={1.5}
          />

          {userMenu.settings}
        </Link>

        {/* APARIENCIA */}
        <Link
          href={`/${locale}/workspace/${workspaceId}/settings`}
          onClick={onClose}
          role="menuitem"
          className="
            mt-1
            flex
            items-center
            gap-3
            rounded-lg
            px-3
            py-2.5
            text-sm
            text-white/60
            transition
            hover:bg-white/5
            hover:text-white
          "
        >
          <Palette
            size={16}
            strokeWidth={1.5}
          />

          {userMenu.appearance}
        </Link>

        {/* APARIENCIA RÁPIDA */}
        <div className="px-3 py-2">
          <p className="text-xs font-medium text-white/40 uppercase tracking-wider mb-3">
            {userMenu.appearance}
          </p>

          <button
            type="button"
            onClick={() => {
              setThemePreference("system");
              onClose();
            }}
            className={`
              flex
              items-center
              gap-3
              rounded-lg
              border
              px-3
              py-2
              text-sm
              transition
              ${themePreference === "system"
                ? "border-[#6000FC] bg-[#6000FC]/10 text-white"
                : "border-white/10 bg-white/[0.03] text-white/60 hover:border-white/20 hover:bg-white/[0.06] hover:text-white"}
            `}
          >
            <Monitor
              size={14}
              strokeWidth={1.5}
            />
            <span>{userMenu.themeSystem}</span>
            {themePreference === "system" && (
              <span className="text-[#6000FC]">✓</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setThemePreference("light");
              onClose();
            }}
            className={`
              flex
              items-center
              gap-3
              rounded-lg
              border
              px-3
              py-2
              text-sm
              transition
              ${themePreference === "light"
                ? "border-[#6000FC] bg-[#6000FC]/10 text-white"
                : "border-white/10 bg-white/[0.03] text-white/60 hover:border-white/20 hover:bg-white/[0.06] hover:text-white"}
            `}
          >
            <Sun
              size={14}
              strokeWidth={1.5}
            />
            <span>{userMenu.themeLight}</span>
            {themePreference === "light" && (
              <span className="text-[#6000FC]">✓</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setThemePreference("dark");
              onClose();
            }}
            className={`
              flex
              items-center
              gap-3
              rounded-lg
              border
              px-3
              py-2
              text-sm
              transition
              ${getEffectiveTheme() === "dark"
                ? "border-[#6000FC] bg-[#6000FC]/10 text-white"
                : "border-white/10 bg-white/[0.03] text-white/60 hover:border-white/20 hover:bg-white/[0.06] hover:text-white"}
            `}
          >
            <Moon
              size={14}
              strokeWidth={1.5}
            />
            <span>{userMenu.themeDark}</span>
            {themePreference === "dark" && (
              <span className="text-[#6000FC]">✓</span>
            )}
          </button>
        </div>

        {/* CENTRO DE AYUDA */}
        <Link
          href={`/${locale}/help-center`}
          onClick={onClose}
          role="menuitem"
          className="
            flex
            items-center
            gap-3
            rounded-lg
            px-3
            py-2.5
            text-sm
            text-white/60
            transition
            hover:bg-white/5
            hover:text-white
          "
        >
          <HelpCircle
            size={16}
            strokeWidth={1.5}
          />

          {userMenu.helpCenter}
        </Link>

        {/* INVITACIONES PENDIENTES */}
        {invitations.length > 0 && (
          <div className="px-3 py-2">
            <p className="text-xs font-medium text-white/40 uppercase tracking-wider mb-2">
              {userMenu.invitationsPending}
            </p>
            <div className="space-y-1 max-h-[200px] overflow-y-auto pr-1">
              {invitations.map((inv) => (
                <div
                  key={inv.id}
                  className="
                    flex
                    items-start
                    justify-between
                    gap-2
                    rounded-lg
                    border
                    border-white/10
                    bg-white/[0.03]
                    px-3
                    py-2.5
                    text-left
                  "
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-white truncate">
                      {inv.email}
                    </p>
                    <div className="flex items-center gap-1 mt-0.5">
                      <span
                        className="
                          rounded-md
                          border
                          border-white/10
                          bg-white/[0.04]
                          px-1.5
                          py-0.5
                          text-[10px]
                          text-white/50
                        "
                      >
                        {inv.role}
                      </span>
                      <span
                        className="
                          rounded-md
                          border
                          border-white/10
                          bg-white/[0.04]
                          px-1.5
                          py-0.5
                          text-[10px]
                          text-white/50
                        "
                      >
                        {userMenu.expires}:
                      </span>
                      <span className="text-[10px] text-white/50">
                        {new Date(inv.expires_at).toLocaleDateString(locale, {
                          day: "numeric",
                          month: "short",
                        })}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRevokeInvitation(inv.id)}
                    disabled={revokingId === inv.id}
                    className="
                      flex
                      items-center
                      gap-1
                      rounded-lg
                      border
                      border-white/10
                      bg-white/[0.03]
                      px-2
                      py-1.5
                      text-sm
                      text-red-400/70
                      transition
                      disabled:opacity-50
                      disabled:cursor-not-allowed
                      hover:border-red-400/30
                      hover:bg-red-400/10
                      hover:text-red-400
                    "
                  >
                    {revokingId === inv.id ? (
                      <span className="text-[10px]">…</span>
                    ) : (
                      <Trash2 size={12} strokeWidth={1.5} />
                    )}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* SEPARADOR LOGOUT */}
        <div className="my-2 border-t border-white/[0.06]" />

        {/* LOGOUT */}
        <button
          type="button"
          role="menuitem"
          onClick={async () => {
            onClose();

            await fetch(
              "/api/auth/logout",
              {
                method: "POST",
              },
            );

            window.location.href =
              `/${locale}/login`;
          }}
          className="
            flex
            w-full
            items-center
            gap-3
            rounded-lg
            px-3
            py-2.5
            text-left
            text-sm
            text-white/60
            transition
            hover:bg-white/5
            hover:text-white
          "
        >
          <LogOut
            size={16}
            strokeWidth={1.5}
          />

          {userMenu.logout}
        </button>
      </div>
    </div>

    {/* MODAL CREAR EQUIPO */}
    {teamModalOpen && (
      <div
        className="
          fixed
          inset-0
          z-[200]
          flex
          items-center
          justify-center
        "
        onClick={() => setTeamModalOpen(false)}
      >
        <div
          className="
            fixed
            inset-0
            bg-black/50
            backdrop-blur-sm
          "
          onClick={(e) => e.stopPropagation()}
        />
        <div
          className="
            relative
            w-full
            max-w-md
            rounded-xl
            border
            border-white/[0.10]
            bg-[#111113]
            shadow-2xl
            p-6
            mx-4
          "
          onClick={(e) => e.stopPropagation()}
        >
          <h3 className="text-lg font-semibold text-white mb-4">
            {userMenu.createTeam}
          </h3>
          <form onSubmit={handleCreateTeam} className="space-y-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-white/40 uppercase tracking-wider">
                {userMenu.teamName}
              </label>
              <input
                name="team-name"
                type="text"
                required
                className="
                  w-full
                  rounded-lg
                  border
                  border-white/10
                  bg-white/[0.03]
                  px-3
                  py-2
                  text-sm
                  text-white
                  focus:border-[#6000FC]
                  focus:outline-none
                "
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-white/40 uppercase tracking-wider">
                {userMenu.teamDescription}
              </label>
              <textarea
                name="team-description"
                rows={3}
                className="
                  w-full
                  rounded-lg
                  border
                  border-white/10
                  bg-white/[0.03]
                  px-3
                  py-2
                  text-sm
                  text-white
                  focus:border-[#6000FC]
                  focus:outline-none
                "
              />
            </div>

            {teamError && (
              <p className="text-xs text-red-400">{teamError}</p>
            )}

            <div className="flex gap-2 mt-4">
              <button
                type="button"
                onClick={() => setTeamModalOpen(false)}
                className="
                  flex-1
                  rounded-lg
                  border
                  border-white/10
                  bg-white/[0.03]
                  px-3
                  py-2
                  text-sm
                  text-white/60
                  transition
                  hover:bg-white/[0.06]
                "
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={teamCreating}
                className="
                  flex-1
                  rounded-lg
                  border
                  border-[#6000FC]
                  bg-[#6000FC]
                  px-3
                  py-2
                  text-sm
                  font-medium
                  text-white
                  transition
                  disabled:opacity-50
                "
              >
                {teamCreating ? userMenu.creatingTeam : userMenu.createTeamBtn}
              </button>
            </div>
          </form>
        </div>
      </div>
    )}

    {/* MODAL ENVIAR INVITACIÓN */}
    {inviteModalOpen && (
      <div
        className="
          fixed
          inset-0
          z-[200]
          flex
          items-center
          justify-center
        "
        onClick={() => setInviteModalOpen(false)}
      >
        <div
          className="
            fixed
            inset-0
            bg-black/50
            backdrop-blur-sm
          "
          onClick={(e) => e.stopPropagation()}
        />
        <div
          className="
            relative
            w-full
            max-w-md
            rounded-xl
            border
            border-white/[0.10]
            bg-[#111113]
            shadow-2xl
            p-6
            mx-4
          "
          onClick={(e) => e.stopPropagation()}
        >
          <h3 className="text-lg font-semibold text-white mb-4">
            {userMenu.sendInvitation}
          </h3>
          <form onSubmit={handleSendInvitation} className="space-y-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-white/40 uppercase tracking-wider">
                {userMenu.inviteEmail}
              </label>
              <input
                name="invite-email"
                type="email"
                required
                className="
                  w-full
                  rounded-lg
                  border
                  border-white/10
                  bg-white/[0.03]
                  px-3
                  py-2
                  text-sm
                  text-white
                  focus:border-[#6000FC]
                  focus:outline-none
                "
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-white/40 uppercase tracking-wider">
                {userMenu.inviteRole}
              </label>
              <select
                name="invite-role"
                className="
                  w-full
                  rounded-lg
                  border
                  border-white/10
                  bg-white/[0.03]
                  px-3
                  py-2
                  text-sm
                  text-white
                  focus:border-[#6000FC]
                  focus:outline-none
                "
              >
                <option value="member">{userMenu.roleMember ?? ""}</option>
                <option value="admin">{userMenu.roleAdmin ?? ""}</option>
                <option value="viewer">{userMenu.roleViewer ?? ""}</option>
              </select>
            </div>

            {inviteError && (
              <p className="text-xs text-red-400">{inviteError}</p>
            )}

            <div className="flex gap-2 mt-4">
              <button
                type="button"
                onClick={() => setInviteModalOpen(false)}
                className="
                  flex-1
                  rounded-lg
                  border
                  border-white/10
                  bg-white/[0.03]
                  px-3
                  py-2
                  text-sm
                  text-white/60
                  transition
                  hover:bg-white/[0.06]
                "
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={inviteSending}
                className="
                  flex-1
                  rounded-lg
                  border
                  border-[#6000FC]
                  bg-[#6000FC]
                  px-3
                  py-2
                  text-sm
                  font-medium
                  text-white
                  transition
                  disabled:opacity-50
                "
              >
                {inviteSending ? userMenu.sendingInvitation : userMenu.sendInvitationBtn}
              </button>
            </div>
          </form>
        </div>
      </div>
    )}
    </>
  );
  };






