"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useParams } from "next/navigation";

import { createClient } from "@/lib/supabase/client";

import {
  getDictionary,
} from "@/core/i18n/get-dictionary";

import type { Locale } from "@/core/i18n/config";

export default function RegisterForm() {

  const router = useRouter();

  const params = useParams();

  const locale =
    typeof params.locale === "string"
      ? params.locale
      : "es";

  const supabase = useMemo(
    () => createClient(),
    []
  );

  const [dictionary, setDictionary] =
    useState<Record<string, any> | null>(null);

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

  const [email, setEmail] = useState("");

  const [password, setPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);

  const [name, setName] = useState("");

  const [organizationName, setOrganizationName] = useState("");

  const [accountType, setAccountType] =
    useState<"business" | "individual">("business");

  const [accepted, setAccepted] = useState(false);

  const [showTerms, setShowTerms] = useState(false);
  const [error, setError] = useState("");

  const [loading, setLoading] = useState(false);

  const [resendLoading, setResendLoading] = useState(false);

  const [showResend, setShowResend] = useState(false);


  async function resendConfirmation() {

    setError("");

    setResendLoading(true);

    try {

      const response =
        await fetch("/api/auth/resend-confirmation", {

          method: "POST",

          headers: {

            "Content-Type": "application/json",

          },

          body: JSON.stringify({ email }),

        });

      const data =
        await response.json();

      if (!response.ok) {

        setError(

          (data?.error || t?.resendErrors?.failed) ??

          "No se pudo reenviar el email de confirmación."

        );

        return;

      }

      setError(

        t?.resendErrors?.success ?? "Email de confirmación reenviado. Revisa tu bandeja de entrada."

      );

    } catch {

      setError(

        t?.resendErrors?.connectionError ?? "No se pudo conectar con el servidor de autenticación."

      );

    } finally {

      setResendLoading(false);

    }

  }


  async function register() {
    setError("");

    if (!accepted) {
      setError(t?.errors?.acceptTerms ?? "Debes aceptar las condiciones de uso.");
      return;
    }

    if (!email || !email.includes("@")) {
      setError(t?.email?.invalid ?? "Introduce un email válido.");
      return;
    }

    if (!password || password.length < 6) {
      setError(t?.password?.minLength ?? "La contraseña debe tener al menos 6 caracteres.");
      return;
    }

    setLoading(true);

    try {
      const redirect =
        `${window.location.origin}/api/auth/callback`;

      const fullName =
        accountType === "business"
          ? organizationName || name
          : name || organizationName;

      const result =
        await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: fullName,
              organization_name:
                accountType === "business"
                  ? organizationName
                  : undefined,
              account_type: accountType,
            },
            emailRedirectTo: redirect,
          },
        });

      const {
        data,
        error,
      } = result;

      if (error) {

        setError(error.message);

        const errorMessage =

          String(error.message || "").toLowerCase();

        if (

          errorMessage.includes("already registered") ||

          errorMessage.includes("user already exists") ||

          errorMessage.includes("email already") ||

          errorMessage.includes("duplicate")

        ) {

          setShowResend(true);

        }

        return;

      }

      router.push(
        `/${locale}/confirmacion`
      );

      router.refresh();

    } catch (e) {
      console.error(
        "SIGNUP EXCEPTION:",
        e
      );

      if (
        e instanceof TypeError &&
        e.message.includes("fetch")
      ) {
        setError(
          t?.errors?.connectionError ?? "No se pudo conectar con el servidor de autenticación."
        );

        return;
      }

      setError(
        t?.errors?.unexpectedError ?? "Ha ocurrido un error inesperado."
      );

    } finally {
      setLoading(false);
    }
  }

  const t = dictionary?.auth ?? {};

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
      >
        {t?.register ?? dictionary?.landing?.register ??
        "Crear cuenta"}
      </h1>

      {/* TIPO DE CUENTA */}
      <section
        className="
          rounded-xl
          border
          border-white/10
          bg-white/[0.03]
          p-4
          sm:p-5
        "
      >

        <p className="text-sm font-medium text-zinc-300 mb-4">
          {t?.accountType?.title ?? "Tipo de cuenta"}
        </p>

        <div
          className="
            flex
            items-center
            gap-3
            rounded-lg
            border
            border-white/10
            bg-white/[0.02]
            p-1
          "
        >

          <button
            type="button"
            onClick={() => setAccountType("business")}
            aria-pressed={accountType === "business"}
            className={`
              flex
              flex-1
              items-center
              gap-2
              px-3
              py-2.5
              text-sm
              font-medium
              rounded-md
              transition-colors
              ${accountType === "business"
                ? "bg-white/[0.08] text-white border-white/20"
                : "text-zinc-400 hover:text-white hover:bg-white/[0.03]"
              }
            `}
          >

            {t?.accountType?.business ?? "Empresa"}

          </button>

          <button
            type="button"
            onClick={() => setAccountType("individual")}
            aria-pressed={accountType === "individual"}
            className={`
              flex
              flex-1
              items-center
              gap-2
              px-3
              py-2.5
              text-sm
              font-medium
              rounded-md
              transition-colors
              ${accountType === "individual"
                ? "bg-white/[0.08] text-white border-white/20"
                : "text-zinc-400 hover:text-white hover:bg-white/[0.03]"
              }
            `}
          >

            {t?.accountType?.individual ?? "Particular"}

          </button>

        </div>

        {accountType === "business" && (

          <p className="mt-2 text-xs text-zinc-500">
            {t?.accountType?.businessDescription ??
            "Gestiona tu empresa, equipos y campañas."}
          </p>

        )}

        {accountType === "individual" && (

          <p className="mt-2 text-xs text-zinc-500">
            {t?.accountType?.individualDescription ??
            "Gestiona tu actividad profesional personal."}
          </p>

        )}

      </section>

      {/* NOMBRE */}
      <div>

        {accountType === "business" ? (

          <>

            <label
              className="
              text-sm
              font-medium
              text-zinc-300
              "
            >

              {t?.organization?.fieldLabel ?? "Nombre comercial"}

            </label>

            <input

              value={organizationName}

              onChange={
                e => setOrganizationName(e.target.value)
              }

              placeholder={
                t?.organization?.placeholder ??
                "Nombre de tu empresa"
              }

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

          </>

        ) : (

          <>

            <label
              className="
              text-sm
              font-medium
              text-zinc-300
              "
            >

              {t?.individual?.fieldLabel ?? "Nombre y apellidos"}

            </label>

            <input

              value={name}

              onChange={
                e => setName(e.target.value)
              }

              placeholder={
                t?.individual?.placeholder ??
                "Tu nombre y apellidos"
              }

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

          </>

        )}

      </div>

      <input

        value={email}

        onChange={
          e => setEmail(e.target.value)
        }

        placeholder={
          t?.email?.placeholder ?? "Email"
        }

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
            e => setPassword(e.target.value)
          }

          placeholder={
            t?.password?.placeholder ?? "Contraseña"
          }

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

          aria-label={showPassword ? t?.password?.hide ?? "Ocultar contraseña" : t?.password?.show ?? "Mostrar contraseña"}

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

      <div className="flex items-start gap-2 text-sm leading-6 text-zinc-600">
        <label className="flex items-start gap-1 cursor-pointer">
          <input
            type="checkbox"
            checked={accepted}
            onChange={
              e => setAccepted(e.target.checked)
            }
            required
            className={`
            mt-1
            h-4
            w-4
            rounded
            border-zinc-300
            text-zinc-900
            focus:ring-zinc-900
            `}
          />
          <span className="mt-0.5">
            {t?.terms?.acceptLabel ?? "Acepto las "}
          </span>
        </label>
        <button
          type="button"
          className={`
          flex
          items-start
          gap-2
          cursor-pointer
          select-none
          `}
          onClick={() => setShowTerms(!showTerms)}
          aria-label={t?.terms?.termsOfUse ?? "Condiciones de uso"}
        >
          <span className={`
          font-medium
          underline
          underline-offset-4
          hover:text-zinc-800
          `}
          >
            {t?.terms?.termsOfUse ?? "Condiciones de uso"}
          </span>
        </button>
        <span className="mx-1 text-zinc-400">·</span>
        <Link
          href={`/${locale}/legal/privacidad`}
          className={`
          text-sm
          text-zinc-200
          underline
          underline-offset-4
          hover:text-white
          `}
        >
          {t?.terms?.privacyLink ?? "Política de privacidad"}
        </Link>
      </div>

      {showTerms && (
        <div className={`
        mt-4
        p-4 sm:p-5
        border
        border-white/10
        bg-white/[0.04]
        rounded-xl
        max-w-md
        w-full
        text-zinc-300
        text-sm
        leading-relaxed
        relative
        `}
      >
          <button
            type="button"
            onClick={() => setShowTerms(false)}
            className={`
            absolute
            right-3
            top-3
            rounded-md
            p-1
            text-zinc-400
            hover:text-white
            hover:bg-white/[0.05]
            transition-colors
            `}
            aria-label={t?.terms?.termsContent?.closeLabel ?? "Cerrar condiciones de uso"}
          >
            ✕
          </button>
          <div className="mt-1 mb-3 font-semibold text-zinc-300">
            {t?.terms?.termsContent?.title ?? "CONDICIONES DE USO"}
          </div>
          <p className="mb-2">
            {t?.terms?.termsContent?.intro ?? ""}
          </p>
          <p className="mb-2">
            {t?.terms?.termsContent?.commitment ?? ""}
          </p>
          <p className="mb-2">
            {t?.terms?.termsContent?.updates ?? ""}
          </p>
          <div className="mt-3">
            <div className={`
            font-semibold
            text-zinc-300
            mb-1
            `}
            >
              {t?.terms?.termsContent?.privacyTitle ?? "PRIVACIDAD Y PROTECCIÓN DE DATOS"}
            </div>
            <p className="mb-2">
              {t?.terms?.termsContent?.privacyIntro ?? ""}
            </p>
            <p className="mb-2">
              {t?.terms?.termsContent?.privacyLinkText ?? ""}
              {" "}
              <Link
                href={`/${locale}/legal/privacidad`}
                className={`
                text-zinc-200
                underline
                underline-offset-4
                hover:text-white
                ml-1
                `}
              >
                {t?.terms?.privacyLink ?? "Política de privacidad"}
              </Link>
            </p>
          </div>
        </div>
      )}

      <button

        onClick={() => {
          console.log("BUTTON CLICKED");
          register();
        }}

        disabled={loading || !accepted}

        className="
        w-full
        rounded-lg
        bg-zinc-200
        px-4
        py-3
        text-zinc-900
        "

      >

        {

          loading
            ? t?.button?.creating ?? "Creando..."
            : t?.button?.createAccount ?? "Crear cuenta"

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

      {

        showResend && (

          <div className="mt-4">

            <button

              onClick={resendConfirmation}

              disabled={resendLoading}

              className="
              w-full
              rounded-lg
              border
              border-white/10
              bg-white/[0.03]
              px-4
              py-3
              text-sm
              font-medium
              text-white
              transition
              hover:bg-white/5
              disabled:opacity-50
              disabled:cursor-not-allowed
              "

            >

              {

                resendLoading

                  ? t?.resend?.sending ?? "Reenviando..."

                  : t?.resend?.sendConfirmation ?? "Reenviar email de confirmación"

              }

            </button>

          </div>

        )

      }

      <Link

        href={`/${locale}/login`}

        className="
        block
        text-center
        text-sm
        text-zinc-400
        mb-[4cm]
        "

      >

        {t?.loginLink ?? "Ya tengo cuenta"}

      </Link>

    </div>

  );

}
