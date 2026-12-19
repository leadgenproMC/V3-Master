"use client";

import {
  useEffect,
  useState,
} from "react";

import Link from "next/link";

import {
  createClient,
} from "@/lib/supabase/client";

import {
  getDictionary,
} from "@/core/i18n/get-dictionary";

import type { Locale } from "@/core/i18n/config";

export default function ResetPasswordForm({
  locale,
}: {
  locale: Locale;
}) {
  const supabase = createClient();

  const [dictionary, setDictionary] =
    useState<Record<string, any> | null>(null);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [stage, setStage] =
    useState<"checking" | "idle" | "submitting" | "success" | "error">("checking");
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;

    getDictionary(locale).then(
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
    let mounted = true;

    (async () => {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (mounted) {
        if (userError || !user) {
          setStage("error");
          setError(
            dictionary?.resetPassword?.sessionRequired ??
            "Se requiere una sesión de recuperación válida."
          );
        } else {
          setStage("idle");
        }
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!newPassword || newPassword.length < 6) {
      setError(
        dictionary?.setPassword?.minLength ??
        "La contraseña debe tener al menos 6 caracteres."
      );
      return;
    }

    if (newPassword !== confirmPassword) {
      setError(
        dictionary?.setPassword?.passwordsDontMatch ??
        "Las contraseñas no coinciden."
      );
      return;
    }

    setStage("submitting");
    setError("");

    const { error: updateError } = await supabase.auth.updateUser({
      password: newPassword,
    });

    if (updateError) {
      setStage("error");
      setError(
        (updateError.message ||
        dictionary?.setPassword?.error) ??
        "No se pudo restablecer la contraseña. Inténtalo de nuevo."
      );
      return;
    }

    setStage("success");
  };

  const t = dictionary ?? {};

  if (stage === "success") {
    return (
      <main
        className="
          min-h-[calc(100vh-3.5rem)]
          bg-zinc-950
          text-white
          flex
          items-center
          justify-center
          px-6
        "
      >
        <div className="mx-auto max-w-xl text-center">
          <p className="text-sm font-medium uppercase tracking-[0.2em] text-[#6000fc]">
            LeadGenPro
          </p>
          <h1 className="mt-5 text-4xl font-bold tracking-tight md:text-5xl">
            {t.setPassword?.successTitle ?? "Contraseña restablecida"}
          </h1>
          <p className="mt-6 text-lg leading-relaxed text-zinc-400">
            {t.setPassword?.success ??
            "Tu contraseña se ha restablecido correctamente. Ya puedes iniciar sesión."}
          </p>
          <div className="mt-8">
            <Link
              href={`/${locale}/login`}
              className="
                inline-flex
                items-center
                justify-center
                rounded-xl
                border
                border-white/10
                px-6
                py-3
                text-sm
                font-medium
                text-white
                transition
                hover:bg-white/5
              "
            >
              Iniciar sesión
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main
      className="
        min-h-[calc(100vh-3.5rem)]
        flex
        items-center
        justify-center
        bg-zinc-950
        text-white
        px-4
        py-12
        sm:px-6
        sm:py-16
        lg:px-8
      "
    >
      <div className="mx-auto max-w-sm w-full space-y-5">
        <h1 className="text-2xl font-semibold text-white">
          {t.setPassword?.title ?? "Establecer nueva contraseña"}
        </h1>

        <p className="text-sm text-zinc-400">
          {t.setPassword?.description ?? "Introduce tu nueva contraseña."}
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative w-full">
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder={t.setPassword?.newPassword ?? "Nueva contraseña"}
              autoComplete="new-password"
              className="
                w-full
                rounded-lg
                border
                border-zinc-800
                bg-zinc-950
                px-4
                py-3
                text-white
              "
            />
          </div>

          <div className="relative w-full">
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder={t.setPassword?.confirmPassword ?? "Confirmar contraseña"}
              autoComplete="new-password"
              className="
                w-full
                rounded-lg
                border
                border-zinc-800
                bg-zinc-950
                px-4
                py-3
                text-white
              "
            />
          </div>

          <button
            type="submit"
            disabled={stage === "submitting"}
            className="
              w-full
              rounded-lg
              bg-zinc-200
              px-4
              py-3
              text-zinc-900
              font-medium
              disabled:cursor-not-allowed
              disabled:opacity-50
              transition-all
              duration-200
            "
          >
            {stage === "submitting"
              ? (t.setPassword?.submitting ?? "Restableciendo...")
              : (t.setPassword?.button ?? "Restablecer contraseña")}
          </button>
        </form>

        {error && (
          <p className="text-sm text-red-400">{error}</p>
        )}

        <Link
          href={`/${locale}/login`}
          className="
            block
            text-center
            text-sm
            text-zinc-400
          "
        >
          {t.setPassword?.loginLink ?? "Volver a iniciar sesión"}
        </Link>
      </div>
    </main>
  );
}
