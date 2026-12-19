import { createSupabaseServerClient } from "@/lib/supabase/server";

export function createClient() {
  return createSupabaseServerClient();
}
