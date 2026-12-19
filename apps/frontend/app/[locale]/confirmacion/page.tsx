import Link from "next/link";

import Container from "@/components/ui/Container";

import type {
  Locale,
} from "@/core/i18n/config";


interface ConfirmacionPageProps {

  params: Promise<{
    locale: Locale;
  }>;

}


export default async function ConfirmacionPage({
  params,
}: ConfirmacionPageProps) {

  const {
    locale,
  } = await params;


  return (

    <main
      className="
        min-h-[calc(100vh-3.5rem)]
        bg-zinc-950
        text-white
      "
    >

      <div
        className="
          flex
          min-h-[calc(100vh-3.5rem)]
          items-center
          justify-center
          px-6
        "
      >

        <Container>

          <section
            className="
              mx-auto
              max-w-xl
              text-center
            "
          >

            <p
              className="
                text-sm
                font-medium
                uppercase
                tracking-[0.2em]
                text-[#6000fc]
              "
            >
              LeadGenPro
            </p>


            <h1
              className="
                mt-5
                text-4xl
                font-bold
                tracking-tight
                md:text-5xl
              "
            >
              Revisa tu correo electrónico
            </h1>


            <p
              className="
                mt-6
                text-lg
                leading-relaxed
                text-zinc-400
              "
            >
              Hemos enviado un enlace de confirmación
              a tu dirección de correo electrónico.
            </p>


            <p
              className="
                mt-4
                text-sm
                leading-relaxed
                text-zinc-500
              "
            >
              Confirma tu cuenta desde el correo que
              acabamos de enviarte. Después podrás acceder
              a tu Workspace de LeadGenPro.
            </p>


            <div className="mt-8">

              <Link
                href={`/${locale}`}
                className="
                  inline-flex
                  items-center
                  justify-center
                  rounded-xl
                  border
                  border-white/10
                  px-6
                  py-3
                  text-sm
                  font-medium
                  text-white
                  transition
                  hover:bg-white/5
                "
              >
                Volver a LeadGenPro
              </Link>

            </div>

          </section>

        </Container>

      </div>

    </main>

  );

}


