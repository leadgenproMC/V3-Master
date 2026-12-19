import { redirect } from "next/navigation";

interface CheckoutRedirectProps {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{
    plan?: string;
    interval?: string;
    creditPackId?: string;
  }>;
}

export default async function CheckoutRedirect({
  params,
  searchParams,
}: CheckoutRedirectProps) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  const checkoutQuery = new URLSearchParams();

  if (query.plan) checkoutQuery.set("plan", query.plan);
  if (query.interval) checkoutQuery.set("interval", query.interval);
  if (query.creditPackId) {
    checkoutQuery.set("creditPackId", query.creditPackId);
  }

  const queryString = checkoutQuery.toString();
  redirect(`/${locale}/checkout${queryString ? `?${queryString}` : ""}`);
}
