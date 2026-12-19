import "server-only";

import { createClient } from "@supabase/supabase-js";

const TEST_URL = process.env.SUPABASE_TEST_URL;
const TEST_SERVICE_ROLE_KEY = process.env.SUPABASE_TEST_SERVICE_ROLE_KEY;

const ALLOWED_HOSTS = new Set(["localhost", "127.0.0.1"]);

function validateTestUrl(url: string | undefined): string {
  if (!url) {
    throw new Error(
      "SUPABASE_TEST_URL no configurada. Variable requerida para pruebas de integración.",
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error(
      `SUPABASE_TEST_URL inválida: ${url}. No es una URL válida.`,
    );
  }

  if (!ALLOWED_HOSTS.has(parsed.hostname)) {
    throw new Error(
      `SUPABASE_TEST_URL apunta a host no permitido: ${parsed.hostname}. Solo se permiten localhost y 127.0.0.1.`,
    );
  }

  return url;
}

function validateTestKey(key: string | undefined): string {
  if (!key) {
    throw new Error(
      "SUPABASE_TEST_SERVICE_ROLE_KEY no configurada. Variable requerida para pruebas de integración.",
    );
  }

  return key;
}

const resolvedUrl = validateTestUrl(TEST_URL);
const resolvedKey = validateTestKey(TEST_SERVICE_ROLE_KEY);

export function createSupabaseTestClient() {
  return createClient(resolvedUrl, resolvedKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
