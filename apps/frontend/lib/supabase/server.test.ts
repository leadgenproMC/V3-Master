import { createClient } from "@supabase/supabase-js";

// JWT de prueba firmado con el secreto de PostgREST de pruebas.
// Este JWT contiene el rol 'authenticated' que tiene permisos EXECUTE en todas las RPCs
// y SELECT/INSERT en todas las tablas de leadgenpro_b1_test.
// Se genera una sola vez para todas las pruebas de este archivo.
const E2E_JWT =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyLXRlc3QtMTIzNC01Njc4LTEyMzQtNTY3ODkwMDEyMzQiLCJyb2xlIjoiYXV0aGVudGljYXRlZCIsImlhdCI6MTcwMDAwMDAwMCwiZXhwIjoxNzM1NjgwMDAwfQ.TEST_SIGNATURE_PLACEHOLDER";

// Nota: El JWT real se genera dinámicamente en el archivo de pruebas usando
// la librería 'jsonwebtoken' o equivalente, ya que el secreto y la firma
// deben ser válidos para que PostgREST acepte el token.
// Este archivo expone la configuración base y el helper para crear el cliente.

const SUPABASE_URL = process.env.SUPABASE_URL ?? "http://localhost:54321";
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY ?? "anon-key-placeholder";

export function createTestSupabaseClient(jwt?: string) {
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    global: {
      headers: jwt ? { Authorization: `Bearer ${jwt}` } : undefined,
    },
  });
}

export const TEST_USER_ID = "aaaaaaaa-1111-1111-1111-aaaaaaaaaaaa";
export const TEST_WORKSPACE_ID = "cccccccc-3333-3333-3333-cccccccccccc";
export const TEST_ORGANIZATION_ID = "bbbbbbbb-2222-2222-2222-bbbbbbbbbbbb";
