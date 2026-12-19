import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function createSupabaseServerClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll().map(({ name, value }) => ({
            name,
            value,
          }));
        },

        setAll(cookiesToSet, headers) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options);
            });
          } catch {
            // Server Components puede no permitir escribir cookies.
          }
          // `headers` (Cache-Control, Expires, Pragma) son cabeceras de
          // respuesta HTTP. En Server Components de Next.js App Router no
          // se pueden establecer cabeceras de respuesta desde cookies();
          // se ignoran aquí. En Middleware o Route Handlers se debe usar
          // el objeto Response para establecerlas.
        },
      },
    }
  );
}

export type ServerSupabaseClient = Awaited<
  ReturnType<typeof createSupabaseServerClient>
>;
