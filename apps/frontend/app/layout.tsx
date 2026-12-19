import "./globals.css";


export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es">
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

