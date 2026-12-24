import "./globals.css";
import { headers } from "next/headers";
import { defaultLocale, locales } from "@/core/i18n/config";
export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const requestHeaders = await headers();
  const requestedLocale = requestHeaders.get("x-app-locale");
  const locale =
    requestedLocale &&
    locales.some((supportedLocale) => supportedLocale === requestedLocale)
      ? requestedLocale
      : defaultLocale;
  return (
    <html lang={locale}>
      <body className="min-h-screen bg-zinc-950 text-zinc-100 antialiased" suppressHydrationWarning>
        <div className="min-h-screen">
          {children}
        </div>
      </body>
    </html>
  );
}
export const metadata = {
  title: "LeadGenPro",
  icons: {
    icon: "https://res.cloudinary.com/dekh6hwys/image/upload/v1782554833/Lead-gen-pro-logo-32_kizqz7.webp",
  },
};
