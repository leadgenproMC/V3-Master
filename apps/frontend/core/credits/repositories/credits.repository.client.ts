import {
  createClient,
} from "@/lib/supabase/client";

export async function grantDailyPersonalCreditsClient(
  userId: string,
): Promise<number> {
  const supabase =
    createClient();

  const {
    data,
    error,
  } = await supabase.rpc(
    "grant_daily_credits",
    {
      p_user_id: userId,
    }
  );

  if (error) {
    throw error;
  }

  return data as number;
}
