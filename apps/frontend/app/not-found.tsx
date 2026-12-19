import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#09090b] text-white flex items-center justify-center">
      <div className="px-4 text-center">
        <h1 className="text-4xl font-bold mb-2">Página no encontrada</h1>
        <p className="text-white/50 mb-6">
          La página que buscas no existe o no está disponible.
        </p>
        <Link
          href="/login"
          className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-4 py-2 text-sm text-white/80 transition hover:border-white/20 hover:bg-white/[0.06] hover:text-white"
        >
          Volver al inicio
        </Link>
      </div>
    </div>
  );
}
