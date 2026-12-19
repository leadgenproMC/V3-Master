import LoginForm from "@/components/auth/LoginForm";

export default function LoginPage() {
  return (
    <main
      className="
      min-h-[calc(100vh-3.5rem)]
      flex
      items-center
      justify-center
      bg-zinc-950
      text-white
      px-4
      py-12
      sm:px-6
      sm:py-16
      lg:px-8
      "
    >
      <div className="
      mx-auto
      max-w-6xl
      grid
      w-full
      items-center
      gap-8
      sm:gap-12
      lg:grid-cols-2
      lg:gap-20
    ">

      {/* COLUMNA IZQUIERDA — Formulario */}
      <div className="max-w-xl flex flex-col items-center justify-center">
        <LoginForm />
      </div>

      {/* COLUMNA DERECHA — Video SaaS */}
        <div className="relative mt-2 w-full sm:mt-0">

          <div className="overflow-hidden rounded-3xl border border-zinc-800 bg-zinc-900 shadow-2xl h-[13.5cm] w-full">

          <video
            src="https://res.cloudinary.com/dekh6hwys/video/upload/v1794548614/client-search_ai-prospecting_lead-mining.mp4_lef2fe.mp4"
            className="w-full h-full object-cover"
            autoPlay
            loop
            muted
            playsInline
          />

          </div>

        </div>

      </div>
    </main>
  );
}