import "server-only";

import { createClient } from "@supabase/supabase-js";


export function createSupabaseAdmin() {

  const url =
    process.env?.SUPABASE_URL;


  const key =
    process.env?.SUPABASE_SERVICE_ROLE_KEY;


  if (!url || !key) {

    // Cliente "no-op" para evitar errores en nivel de módulo
    // cuando se importa desde Client Components sin variables de entorno.
    // Lanza un error claro solo al intentar usarlo.
    return new Proxy(
      {},
      {
        get() {
          throw new Error(
            "SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY missing",
          );
        },
      },
    ) as any;

  }


  return createClient(
    url,
    key,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  );

}