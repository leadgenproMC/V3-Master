interface LegalPageProps {
  title: string;
  description: string;
  children: React.ReactNode;
}

export function LegalPage({
  title,
  description,
  children,
}: LegalPageProps) {
  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <div className="mx-auto max-w-4xl px-6 py-16">
        <header className="mb-12">
          <h1 className="text-4xl font-semibold tracking-tight text-white">
            {title}
          </h1>

          <p className="mt-4 max-w-2xl text-lg leading-8 text-zinc-400">
            {description}
          </p>
        </header>

        <div className="space-y-10 text-base leading-8 text-zinc-300">
          {children}
        </div>
      </div>
    </main>
  );
}
