"use client";

import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  useRouter,
  useParams,
} from "next/navigation";

import Link from "next/link";

import {
  createClient,
} from "@/lib/supabase/client";

import {
  getDictionary,
} from "@/core/i18n/get-dictionary";

import type { Locale } from "@/core/i18n/config";

type LoginStage = "idle" | "authenticating" | "onboarding" | "redirecting";

export default function LoginForm() {

  const router = useRouter();

  const params = useParams();

  const locale =
    typeof params.locale === "string"
      ? params.locale
      : "es";

  const [dictionary, setDictionary] =
    useState<Record<string, any> | null>(null);

  useEffect(() => {
    let mounted = true;

    getDictionary(locale as Locale).then(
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

  const t = dictionary?.auth ?? {};

  const supabase =
    useMemo(
      () => createClient(),
      []
    );


  const [
    email,
    setEmail,
  ] = useState("");


  const [
    password,
    setPassword,
  ] = useState("");

  const [showPassword, setShowPassword] = useState(false);

  const [rememberMe, setRememberMe] = useState(false);


  const [
    error,
    setError,
  ] = useState("");


  const [
    stage,
    setStage,
  ] = useState<LoginStage>("idle");

  const [
    submitting,
    setSubmitting,
  ] = useState(false);


  async function login() {

    if (submitting) {
      return;
    }

    setError("");
    setSubmitting(true);

    if (!email || !email.includes("@")) {

      setError(t.invalidEmail ?? "Introduce un email válido.");

      setSubmitting(false);
      return;

    }


    if (!password) {

      setError(t.requiredPassword ?? "Introduce tu contraseña.");

      setSubmitting(false);
      return;

    }


    try {

      setStage("authenticating");

      const {
        error: loginError,
      } =
        await supabase.auth.signInWithPassword({
          email,
          password,
        });


      if (loginError) {

        setError(
          loginError.message
        );

        setStage("idle");
        setSubmitting(false);
        return;

      }


      setStage("onboarding");

      const onboardingResponse =
        await fetch(
          "/api/onboarding",
          {
            method: "POST",
          }
        );

      if (!onboardingResponse.ok) {

        let message = t.accountPreparationError ?? "No se pudo preparar tu Workspace.";

        try {

          const data =
            await onboardingResponse.json();

          if (
            data?.error
          ) {

            message =
              data.error;

          }

        } catch {

          // Mantener mensaje genérico.

        }


        setError(
          message
        );

        setStage("idle");
        setSubmitting(false);
        return;

      }

      const onboardingData =
        await onboardingResponse.json();
      const workspaceId =
        onboardingData?.workspaceId;

      if (!workspaceId) {

        setError(t.workspaceError ?? "No se pudo obtener tu Workspace.");

        setStage("idle");
        setSubmitting(false);
        return;

      }

      /*
       * El onboarding esencial se completó correctamente (status 200).
       * La promoción FIRST_99_2026 puede estar pendiente (onboardingData.promotion
       * con status "pending", "not_found", "inactive" o "exhausted") pero
       * no debe bloquear el acceso al workspace. La elegibilidad se recupera
       * posteriormente mediante /api/onboarding/repair.
       */

      setStage("redirecting");

      router.push(
        `/${locale}/workspace/${workspaceId}/generator-leads`
      );

      router.refresh();

    } catch (error) {

      console.error(
        "LOGIN ERROR:",
        error
      );

      setError(t.unexpectedError ?? "Ha ocurrido un error inesperado.");

      setStage("idle");
      setSubmitting(false);

    } finally {

      setSubmitting(false);

    }

  }

    const stageLabels: Record<LoginStage, string> = { idle: t.login ?? "Entrar", authenticating: t.authenticating ?? "Autenticando...", onboarding: t.onboarding ?? "Preparando tu workspace...", redirecting: t.redirecting ?? "Redirigiendo..." };

  return (

    <div
      className="
        w-full
        max-w-sm
        space-y-5
      "
    >

      <h1
        className="
          text-2xl
          font-semibold
          text-white
        "
      >{t.loginTitle ?? "Iniciar sesión"}</h1>


      <input
        value={email}
        onChange={
          e => setEmail(
            e.target.value
          )
        }
        placeholder={t.emailPlaceholder ?? "Email"}
        autoComplete="email"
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


      <div
        className="
        relative
        w-full
        "
      >

        <input
          type={showPassword ? "text" : "password"}
          value={password}
          onChange={
            e => setPassword(
              e.target.value
            )
          }
          placeholder={t.passwordPlaceholder ?? "Contraseña"}
          autoComplete="current-password"
          className="
          w-full
          pr-12
          rounded-lg
          border
          border-zinc-800
          bg-zinc-950
          px-4
          py-3
          text-white
          "
        />

        <button
          type="button"
          onClick={() => setShowPassword(!showPassword)}
          className="
          absolute
          right-3
          top-1/2
          -mt-2
          rounded-md
          p-1
          text-zinc-400
          hover:text-white
          transition-colors
          "
          aria-label={showPassword ? (t.hidePassword ?? "Ocultar contraseña") : (t.showPassword ?? "Mostrar contraseña")}
        >

          {showPassword ? (

            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >

              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
              />

              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
              />

            </svg>

          ) : (

            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >

              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L9.88 9.88"
              />

            </svg>

          )}

        </button>

      </div>

      <div
        className="
        flex
        items-center
        gap-2
        mb-3
        "

      >

        <input

          type="checkbox"

          id="remember-me"

          checked={rememberMe}

          onChange={
            e => setRememberMe(e.target.checked)
          }

          className="
          rounded
          border-zinc-600
          bg-zinc-950
          text-zinc-900
          focus:ring-offset-white
          focus:ring-2
          focus:ring-zinc-400

          "

        />

        <label

          htmlFor="remember-me"

          className="
          text-sm
          text-zinc-300
          "

        >{t.rememberMe ?? "Recordar contraseña"}</label>

      </div>

      <button
        type="button"
        onClick={login}
        disabled={submitting}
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
          disabled:hover:translate-y-0
          transition-all
          duration-200
        "
      >
        {
          stage !== "idle" ? stageLabels[stage] : (t.login ?? "Entrar")
        }
      </button>


      {
        error && (
          <p
            className="
              text-sm
              text-red-400
            "
          >
            {error}
          </p>
        )
      }
      <Link
        href={`/${locale}/recuperar-contrasena`}
        className="
          block
          w-full
          text-center
          text-sm
          text-zinc-400
          hover:text-white
        "
      >
        {t.forgotPassword ?? (locale === "en" ? "Forgot your password?" : locale === "it" ? "Hai dimenticato la password?" : "¿Olvidaste tu contraseña?")}
      </Link>

      <Link
        href={`/${locale}/registro`}
        className="
          block
          text-center
          text-sm
          text-zinc-400
        "
      >{t.registerLink ?? "Crear una cuenta"}</Link>

    </div>

  );

}
