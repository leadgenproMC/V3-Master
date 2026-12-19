"use client";
import { useState } from "react";
import Link from "next/link";
import type { Locale } from "@/core/i18n/config";
const COPY = {
  es: {
    title: "Recuperar contraseña",
    description: "Introduce tu correo electrónico y te enviaremos un enlace para restablecer tu contraseña.",
    email: "Correo electrónico",
    submit: "Enviar enlace de recuperación",
    sending: "Enviando...",
    back: "Volver al inicio de sesión",
    invalid: "Introduce un correo electrónico válido.",
    error: "No se pudo procesar la solicitud. Inténtalo de nuevo.",
    success: "Si el correo existe, recibirás un enlace para restablecer tu contraseña.",
  },
  en: {
    title: "Recover your password",
    description: "Enter your email address and we will send you a link to reset your password.",
    email: "Email address",
    submit: "Send recovery link",
    sending: "Sending...",
    back: "Back to login",
    invalid: "Enter a valid email address.",
    error: "Unable to process the request. Please try again.",
    success: "If the email exists, you will receive a password reset link.",
  },
  it: {
    title: "Recupera la password",
    description: "Inserisci il tuo indirizzo email e ti invieremo un link per reimpostare la password.",
    email: "Indirizzo email",
    submit: "Invia link di recupero",
    sending: "Invio in corso...",
    back: "Torna al login",
    invalid: "Inserisci un indirizzo email valido.",
    error: "Impossibile elaborare la richiesta. Riprova.",
    success: "Se l'indirizzo email esiste, riceverai un link per reimpostare la password.",
  },
} satisfies Record<Locale, Record<string, string>>;
export default function RecoveryRequestForm({ locale }: { locale: Locale }) {
  const copy = COPY[locale] ?? COPY.es;
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedEmail = email.trim();
    setMessage("");
    setError("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError(copy.invalid);
      return;
    }
    setSubmitting(true);
    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: normalizedEmail, locale }),
      });
      const data = await response.json();
      if (response.status === 400) {
        setError(copy.invalid);
      } else if (!response.ok) {
        setError(copy.error);
      } else {
        setMessage(data.message || copy.success);
      }
    } catch {
      setError(copy.error);
    } finally {
      setSubmitting(false);
    }
  }
  return (
    <main className="flex min-h-[calc(100vh-3.5rem)] w-full items-center justify-center bg-zinc-950 px-4 py-12 text-white sm:px-6 lg:px-8">
      <section className="w-full max-w-md space-y-6 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6 sm:p-8">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[#6000fc]">
            LeadGenPro
          </p>
          <h1 className="mt-4 text-2xl font-semibold">{copy.title}</h1>
          <p className="mt-3 text-sm leading-relaxed text-zinc-400">
            {copy.description}
          </p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block space-y-2">
            <span className="text-sm text-zinc-300">{copy.email}</span>
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              required
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-4 py-3 text-white outline-none focus:border-[#6000fc]"
            />
          </label>
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-zinc-200 px-4 py-3 font-medium text-zinc-900 transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? copy.sending : copy.submit}
          </button>
        </form>
        {message && (
          <p className="text-sm text-green-400" role="status">
            {message}
          </p>
        )}
        {error && (
          <p className="text-sm text-red-400" role="alert">
            {error}
          </p>
        )}
        <Link
          href={`/${locale}/login`}
          className="block text-center text-sm text-zinc-400 hover:text-white"
        >
          {copy.back}
        </Link>
      </section>
    </main>
  );
}