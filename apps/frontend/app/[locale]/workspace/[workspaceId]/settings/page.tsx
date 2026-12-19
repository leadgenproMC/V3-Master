"use client";

import { useEffect, useState } from "react";

import {
  getDictionary,
} from "@/core/i18n/get-dictionary";

import type { Locale } from "@/core/i18n/config";

import { useTheme } from "@/core/theme/theme-context";

interface SettingsDictionary {
  title: string;
  profile: string;
  name: string;
  email: string;
  language: string;
  languageLabel: string;
  save: string;
  avatar: string;
  avatarLabel: string;
  uploadAvatar: string;
  replaceAvatar: string;
  removeAvatar: string;
  noAvatar: string;
  organizationLogo: string;
  organizationLogoLabel: string;
  uploadLogo: string;
  replaceLogo: string;
  removeLogo: string;
  noLogo: string;
  isOrganizationOwner: string;
  appearance: string;
  appearanceLabel: string;
  themeSystem: string;
  themeLight: string;
  themeDark: string;
}

interface SettingsProps {
  params: Promise<{
    locale: string;
    workspaceId: string;
  }>;
}

interface ProfileData {
  id: string;
  fullName: string | null;
  email: string | null;
  avatarUrl: string | null;
  themePreference: string | null;
}

interface LogoData {
  logoUrl: string | null;
}

export default function SettingsPage({
  params,
}: SettingsProps) {
  const [dictionary, setDictionary] =
    useState<SettingsDictionary | null>(null);
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [logo, setLogo] = useState<LogoData | null>(null);
  const [loading, setLoading] = useState(true);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [logoUploading, setLogoUploading] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const { themePreference, setThemePreference } = useTheme();

  useEffect(() => {
    let mounted = true;

    async function init() {
      try {
        const {
          locale,
          workspaceId,
        } = await params;

        const dict = await getDictionary(locale as Locale);
        if (mounted) {
          setDictionary(dict.settings as SettingsDictionary);
        }

        const profileRes = await fetch("/api/user/profile", {
          cache: "no-store",
        });
        if (profileRes.ok) {
          const data = await profileRes.json();
          if (mounted && data.profile) {
            setProfile({
              id: data.profile.id,
              fullName: data.profile.fullName ?? null,
              email: data.profile.email ?? null,
              avatarUrl: data.profile.avatarUrl ?? null,
              themePreference: data.profile.themePreference ?? null,
            });
            setAvatarPreview(data.profile.avatarUrl ?? null);

            const pref =
              data.profile.themePreference ??
              "system";

            if (
              pref === "system" ||
              pref === "light" ||
              pref === "dark"
            ) {
              setThemePreference(pref);
            }
          }
        }

        const logoRes = await fetch(
          `/api/organization/logo?workspaceId=${workspaceId}`,
          { cache: "no-store" },
        );
        if (logoRes.ok) {
          const data = await logoRes.json();
          if (mounted) {
            setLogo({ logoUrl: data.logoUrl ?? null });
            setLogoPreview(data.logoUrl ?? null);
          }
        }
      } catch {
        // Ignore fetch errors
      }

      if (mounted) {
        setLoading(false);
      }
    }

    init();

    return () => {
      mounted = false;
    };
  }, [params, setThemePreference]);

  const dict = dictionary ?? {
    title: "Configuración",
    profile: "Perfil",
    name: "Nombre",
    email: "Correo electrónico",
    language: "Idioma",
    languageLabel: "Idioma de la interfaz",
    save: "Guardar cambios",
    avatar: "Foto de perfil",
    avatarLabel: "Imagen de perfil personal",
    uploadAvatar: "Subir foto",
    replaceAvatar: "Sustituir foto",
    removeAvatar: "Eliminar foto",
    noAvatar: "Sin foto de perfil",
    organizationLogo: "Logotipo de organización",
    organizationLogoLabel: "Logotipo de la organización activa",
    uploadLogo: "Subir logotipo",
    replaceLogo: "Sustituir logotipo",
    removeLogo: "Eliminar logotipo",
    noLogo: "Sin logotipo",
    isOrganizationOwner: "Solo administradores de organización",
    appearance: "Apariencia",
    appearanceLabel: "Modo de visualización",
    themeSystem: "Sistema",
    themeLight: "Claro",
    themeDark: "Oscuro",
  };

  const handleAvatarChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const allowedTypes = ["image/png", "image/jpeg", "image/webp", "image/gif"];
    if (!allowedTypes.includes(file.type)) {
      alert(dict.avatarLabel + ": tipo de archivo no válido");
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      alert(dict.avatarLabel + ": archivo demasiado grande (máx. 2 MB)");
      return;
    }

    setAvatarPreview(URL.createObjectURL(file));
    uploadAvatar(file);
  };

  async function uploadAvatar(file: File) {
    setAvatarUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/user/avatar", {
        method: "POST",
        body: formData,
      });

      if (response.ok) {
        const data = await response.json();
        setProfile((prev) =>
          prev ? { ...prev, avatarUrl: data.avatarUrl } : prev,
        );
        setAvatarPreview(data.avatarUrl);
      } else {
        const error = await response.json();
        alert(error.error || "Error al subir foto de perfil");
      }
    } catch {
      alert("Error inesperado al subir foto de perfil");
    } finally {
      setAvatarUploading(false);
    }
  }

  async function removeAvatar() {
    if (!confirm(dict.removeAvatar)) return;

    setAvatarUploading(true);
    try {
      const response = await fetch("/api/user/avatar", {
        method: "DELETE",
      });

      if (response.ok) {
        setProfile((prev) =>
          prev ? { ...prev, avatarUrl: null } : prev,
        );
        setAvatarPreview(null);
        const input = document.getElementById(
          "avatar-input",
        ) as HTMLInputElement | null;
        if (input) input.value = "";
      } else {
        const error = await response.json();
        alert(error.error || "Error al eliminar foto de perfil");
      }
    } catch {
      alert("Error inesperado al eliminar foto de perfil");
    } finally {
      setAvatarUploading(false);
    }
  }

  const handleLogoChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const allowedTypes = [
      "image/png",
      "image/jpeg",
      "image/webp",
      "image/gif",
      "image/svg+xml",
    ];
    if (!allowedTypes.includes(file.type)) {
      alert(dict.organizationLogoLabel + ": tipo de archivo no válido");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      alert(dict.organizationLogoLabel + ": archivo demasiado grande (máx. 5 MB)");
      return;
    }

    setLogoPreview(URL.createObjectURL(file));
    uploadLogo(file);
  };

  async function uploadLogo(file: File) {
    setLogoUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/organization/logo", {
        method: "POST",
        body: formData,
      });

      if (response.ok) {
        const data = await response.json();
        setLogo({ logoUrl: data.logoUrl });
        setLogoPreview(data.logoUrl);
      } else {
        const error = await response.json();
        alert(error.error || "Error al subir logotipo");
      }
    } catch {
      alert("Error inesperado al subir logotipo");
    } finally {
      setLogoUploading(false);
    }
  }

  async function removeLogo() {
    if (!confirm(dict.removeLogo)) return;

    setLogoUploading(true);
    try {
      const response = await fetch("/api/organization/logo", {
        method: "DELETE",
      });

      if (response.ok) {
        setLogo({ logoUrl: null });
        setLogoPreview(null);
        const input = document.getElementById(
          "logo-input",
        ) as HTMLInputElement | null;
        if (input) input.value = "";
      } else {
        const error = await response.json();
        alert(error.error || "Error al eliminar logotipo");
      }
    } catch {
      alert("Error inesperado al eliminar logotipo");
    } finally {
      setLogoUploading(false);
    }
  }

  async function handleSave() {
    if (!profile) return;

    const fullName = (
      document.getElementById("profile-name") as HTMLInputElement | null
    )?.value;

    try {
      const response = await fetch("/api/user/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName }),
      });

      if (response.ok) {
        setProfile((prev) =>
          prev ? { ...prev, fullName: fullName ?? null } : prev,
        );
        alert(dict.save + " correctamente");
      } else {
        alert("Error al guardar cambios");
      }
    } catch {
      alert("Error inesperado al guardar cambios");
    }
  }

  async function handleSaveTheme() {
    try {
      const response = await fetch("/api/user/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          themePreference: themePreference,
        }),
      });

      if (response.ok) {
        alert(dict.save + " correctamente");
      } else {
        alert("Error al guardar apariencia");
      }
    } catch {
      alert("Error inesperado al guardar apariencia");
    }
  }

  const nameInitial = profile?.fullName
    ? profile.fullName.charAt(0).toUpperCase()
    : profile?.email
      ? profile.email.charAt(0).toUpperCase()
      : "?";

  return (
    <div className="min-h-screen bg-[#09090b] text-white">
      <div className="px-4 py-6 sm:px-6 sm:py-8 lg:px-10 lg:py-8 xl:px-16">
        <div className="mx-auto w-full max-w-[1800px]">
          <h1 className="text-2xl font-semibold mb-6">
            {dict.title}
          </h1>

          {loading ? (
            <div className="flex items-center justify-center min-h-[300px]">
              <p className="text-white/40">Cargando...</p>
            </div>
          ) : (
            <>
              <div className="space-y-8">
                {/* PERFIL PERSONAL */}
                <section className="rounded-lg border border-white/10 bg-white/[0.03] p-6">
                  <h2 className="text-lg font-medium mb-6">
                    {dict.profile}
                  </h2>

                  <div className="space-y-6">
                    {/* AVATAR */}
                    <div className="flex items-start gap-6">
                      <div className="shrink-0">
                        <div
                          className="
                            flex
                            items-center
                            justify-center
                            rounded-full
                            border
                            border-white/10
                            bg-white/[0.03]
                            object-cover
                          "
                          style={{
                            width: 96,
                            height: 96,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          {avatarPreview ? (
                            <img
                              src={avatarPreview}
                              alt="Avatar de usuario"
                              className="h-full w-full rounded-full object-cover"
                            />
                          ) : (
                            <span className="text-2xl font-medium text-white">
                              {nameInitial}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-col gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            const input = document.getElementById(
                              "avatar-input",
                            ) as HTMLInputElement | null;
                            input?.click();
                          }}
                          disabled={avatarUploading}
                          className="
                            flex
                            items-center
                            gap-2
                            rounded-lg
                            border
                            border-white/10
                            bg-white/[0.03]
                            px-4
                            py-2
                            text-sm
                            text-white/70
                            transition
                            disabled:opacity-50
                            disabled:cursor-not-allowed
                            hover:border-white/20
                            hover:bg-white/[0.06]
                            hover:text-white
                          "
                        >
                          <span>{avatarUploading ? "..." : dict.uploadAvatar}</span>
                          <input
                            id="avatar-input"
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/gif"
                            onChange={handleAvatarChange}
                            className="hidden"
                          />
                        </button>

                        {avatarPreview && profile?.avatarUrl && (
                          <button
                            type="button"
                            onClick={removeAvatar}
                            disabled={avatarUploading}
                            className="
                              flex
                              items-center
                              gap-2
                              rounded-lg
                              border
                              border-white/10
                              bg-white/[0.03]
                              px-4
                              py-2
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
                            {dict.removeAvatar}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* NOMBRE */}
                    <div className="space-y-2">
                      <label
                        className="text-xs font-medium text-white/40 uppercase tracking-wider"
                      >
                        {dict.name}
                      </label>
                      <input
                        id="profile-name"
                        type="text"
                        defaultValue={profile?.fullName ?? ""}
                        className="
                          w-full
                          rounded-lg
                          border
                          border-white/10
                          bg-white/[0.03]
                          px-4
                          py-2
                          text-sm
                          text-white
                          focus:border-[#6000FC]
                          focus:outline-none
                        "
                      />
                    </div>

                    {/* EMAIL */}
                    <div className="space-y-2">
                      <label
                        className="text-xs font-medium text-white/40 uppercase tracking-wider"
                      >
                        {dict.email}
                      </label>
                      <p className="text-sm text-white">
                        {profile?.email ?? "—"}
                      </p>
                    </div>

                    {/* IDIOMA */}
                    <div className="space-y-2">
                      <label
                        className="text-xs font-medium text-white/40 uppercase tracking-wider"
                      >
                        {dict.languageLabel}
                      </label>
                      <p className="text-sm text-white">
                        (se gestiona desde el selector de idioma del navbar)
                      </p>
                    </div>

                    {/* GUARDAR */}
                    <button
                      type="button"
                      onClick={handleSave}
                      className="
                        mt-4
                        inline-flex
                        items-center
                        gap-2
                        rounded-lg
                        border
                        border-white/10
                        bg-white/[0.03]
                        px-4
                        py-2
                        text-sm
                        text-white/80
                        transition
                        hover:border-white/20
                        hover:bg-white/[0.06]
                        hover:text-white
                      "
                    >
                      {dict.save}
                    </button>
                  </div>
                </section>

                {/* LOGO DE ORGANIZACIÓN */}
                <section className="rounded-lg border border-white/10 bg-white/[0.03] p-6">
                  <div className="flex items-start gap-6 mb-6">
                    <div className="shrink-0">
                      <h2 className="text-lg font-medium">
                        {dict.organizationLogo}
                      </h2>
                      <p className="text-xs text-white/40 mt-1">
                        {dict.organizationLogoLabel}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-6">
                    <div className="shrink-0">
                      <div
                        className="
                          flex
                          items-center
                          justify-center
                          border
                          border-white/10
                          bg-white/[0.03]
                          object-contain
                        "
                        style={{
                          width: 120,
                          height: 48,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        {logoPreview ? (
                          <img
                            src={logoPreview}
                            alt="Logotipo de organización"
                            className="h-full w-full object-contain"
                          />
                        ) : (
                          <span className="text-xs text-white/40">
                            {dict.noLogo}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          const input = document.getElementById(
                            "logo-input",
                          ) as HTMLInputElement | null;
                          input?.click();
                        }}
                        disabled={logoUploading}
                        className="
                          flex
                          items-center
                          gap-2
                          rounded-lg
                          border
                          border-white/10
                          bg-white/[0.03]
                          px-4
                          py-2
                          text-sm
                          text-white/70
                          transition
                          disabled:opacity-50
                          disabled:cursor-not-allowed
                          hover:border-white/20
                          hover:bg-white/[0.06]
                          hover:text-white
                        "
                      >
                        <span>
                          {logoUploading ? "..." : logo ? dict.replaceLogo : dict.uploadLogo}
                        </span>
                        <input
                          id="logo-input"
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
                          onChange={handleLogoChange}
                          className="hidden"
                        />
                      </button>

                      {logoPreview && logo?.logoUrl && (
                        <button
                          type="button"
                          onClick={removeLogo}
                          disabled={logoUploading}
                          className="
                            flex
                            items-center
                            gap-2
                            rounded-lg
                            border
                            border-white/10
                            bg-white/[0.03]
                            px-4
                            py-2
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
                          {dict.removeLogo}
                        </button>
                      )}
                    </div>
                  </div>
                </section>

                {/* APARIENCIA */}
                <section className="rounded-lg border border-white/10 bg-white/[0.03] p-6">
                  <h2 className="text-lg font-medium mb-6">
                    {dict.appearance}
                  </h2>

                  <p className="text-xs text-white/40 mb-6">
                    {dict.appearanceLabel}
                  </p>

                  <div className="space-y-3">
                    <button
                      type="button"
                      onClick={() => {
                        setThemePreference("system");
                        handleSaveTheme();
                      }}
                      className={`
                        flex
                        items-center
                        justify-between
                        rounded-lg
                        border
                        px-4
                        py-3
                        text-left
                        text-sm
                        transition
                        ${themePreference === "system"
                          ? "border-[#6000FC] bg-[#6000FC]/10 text-white"
                          : "border-white/10 bg-white/[0.03] text-white/60 hover:border-white/20 hover:bg-white/[0.06] hover:text-white"}
                      `}
                    >
                      <span>{dict.themeSystem}</span>
                      {themePreference === "system" && (
                        <span className="text-[#6000FC]">✓</span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setThemePreference("light");
                        handleSaveTheme();
                      }}
                      className={`
                        flex
                        items-center
                        justify-between
                        rounded-lg
                        border
                        px-4
                        py-3
                        text-left
                        text-sm
                        transition
                        ${themePreference === "light"
                          ? "border-[#6000FC] bg-[#6000FC]/10 text-white"
                          : "border-white/10 bg-white/[0.03] text-white/60 hover:border-white/20 hover:bg-white/[0.06] hover:text-white"}
                      `}
                    >
                      <span>{dict.themeLight}</span>
                      {themePreference === "light" && (
                        <span className="text-[#6000FC]">✓</span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setThemePreference("dark");
                        handleSaveTheme();
                      }}
                      className={`
                        flex
                        items-center
                        justify-between
                        rounded-lg
                        border
                        px-4
                        py-3
                        text-left
                        text-sm
                        transition
                        ${themePreference === "dark"
                          ? "border-[#6000FC] bg-[#6000FC]/10 text-white"
                          : "border-white/10 bg-white/[0.03] text-white/60 hover:border-white/20 hover:bg-white/[0.06] hover:text-white"}
                      `}
                    >
                      <span>{dict.themeDark}</span>
                      {themePreference === "dark" && (
                        <span className="text-[#6000FC]">✓</span>
                      )}
                    </button>
                  </div>
                </section>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
