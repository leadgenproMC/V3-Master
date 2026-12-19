import type { Metadata } from "next";

import type { Locale } from "@/core/i18n/config";

import { LegalPage } from "@/features/legal/components/LegalPage";
import WorkspaceHeader from "@/features/layout/components/WorkspaceHeader";
import WorkspaceSidebar from "@/features/layout/components/WorkspaceSidebar";
import Link from "next/link";
import { getUser } from "@/core/auth/server/get-user";

interface PageProps {
  params: Promise<{
    locale: Locale;
  }>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const es = locale === "es";

  return {
    title: es
      ? "Política de cookies | LeadGenPro"
      : "Cookie Policy | LeadGenPro",
  };
}

export default async function CookiesPage({
  params,
}: PageProps) {
  const { locale } = await params;
  const es = locale === "es";
  const user = await getUser();
  const workspaceId = "";

  return (
    <>
      <WorkspaceHeader
        locale={locale}
        user={user}
        workspaceId={workspaceId}
      />
      <WorkspaceSidebar
        locale={locale}
        workspaceId={workspaceId}
      />
      <main className="min-h-screen bg-zinc-950 text-zinc-100 pt-20 lg:ml-20">
        <div className="px-4 py-6 sm:px-6 lg:px-10">
          <LegalPage
            title={
              es ? "Política de cookies" : "Cookie Policy"
            }
            description={
              es
                ? "Información sobre el uso de cookies y tecnologías similares."
                : "Information about the use of cookies and similar technologies."
            }
          >

            <section>
              <h2 className="text-2xl font-semibold text-white">
                {es ? "1. ¿Qué son las cookies?" : "1. What are cookies?"}
              </h2>
              <p>
                {es
                  ? "Las cookies son pequeños archivos de texto que los sitios web pueden almacenar en el dispositivo del usuario cuando este los visita. Permiten recordar información sobre la navegación, reconocer determinadas preferencias y facilitar el funcionamiento de los servicios."
                  : "Cookies are small text files that websites may store on the user's device when they visit them. They allow remembering information about navigation, recognizing certain preferences and facilitating the functioning of services."}
              </p>
              <p>
                {es
                  ? "Además de las cookies, pueden utilizarse tecnologías similares, como píxeles, etiquetas, almacenamiento local del navegador o identificadores de dispositivos. A efectos de esta política, nos referiremos conjuntamente a ellas como tecnologías de almacenamiento y seguimiento."
                  : "In addition to cookies, similar technologies may be used, such as pixels, tags, browser local storage or device identifiers. For the purposes of this policy, we will refer to them jointly as storage and tracking technologies."}
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-white">
                {es ? "2. Responsable del sitio web" : "2. Website controller"}
              </h2>
              <p>
                {es
                  ? "El responsable del uso de cookies en este sitio web es SaaS V3, operando bajo la marca comercial LeadGenPro."
                  : "The controller for the use of cookies on this website is SaaS V3, operating under the trade name LeadGenPro."}
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-white">
                {es ? "3. ¿Qué tipos de cookies utilizamos?" : "3. What types of cookies do we use?"}
              </h2>

              <h3 className="text-xl font-semibold text-white mt-6">
                {es ? "3.1. Cookies técnicas o estrictamente necesarias" : "3.1. Technical or strictly necessary cookies"}
              </h3>
              <p>
                {es
                  ? "Son aquellas imprescindibles para que el sitio web funcione correctamente y para proporcionar los servicios solicitados por el usuario. Pueden utilizarse, entre otras finalidades, para: permitir la navegación y el funcionamiento de la página, mantener la seguridad del sitio web, gestionar sesiones de usuario, recordar las preferencias de consentimiento de cookies, prevenir actividades fraudulentas o accesos no autorizados, y garantizar el funcionamiento de determinadas funcionalidades técnicas. Estas cookies no requieren consentimiento cuando cumplen los requisitos legales para estar exentas."
                  : "They are those essential for the website to function correctly and to provide the services requested by the user. They may be used, among other purposes, to: allow navigation and the functioning of the page, maintain website security, manage user sessions, remember cookie consent preferences, prevent fraudulent activities or unauthorized access, and guarantee the functioning of certain technical functionalities. These cookies do not require consent when they meet the legal requirements to be exempt."}
              </p>

              <h3 className="text-xl font-semibold text-white mt-6">
                {es ? "3.2. Cookies de preferencias o personalización" : "3.2. Preference or personalization cookies"}
              </h3>
              <p>
                {es
                  ? "Permiten recordar determinadas elecciones del usuario, como el idioma, las preferencias de visualización u otras configuraciones, para ofrecer una experiencia más adaptada. Cuando no sean estrictamente necesarias para proporcionar un servicio expresamente solicitado, se instalarán únicamente después de obtener el consentimiento correspondiente."
                  : "They allow remembering certain user choices, such as language, display preferences or other settings, to offer a more tailored experience. When they are not strictly necessary to provide an expressly requested service, they will be installed only after obtaining the corresponding consent."}
              </p>

              <h3 className="text-xl font-semibold text-white mt-6">
                {es ? "3.3. Cookies analíticas o de medición" : "3.3. Analytical or measurement cookies"}
              </h3>
              <p>
                {es
                  ? "Permiten obtener información estadística sobre el uso del sitio web, por ejemplo: número de visitas y usuarios, páginas consultadas, duración de las sesiones, navegación e interacciones, rendimiento y posibles errores, y funcionamiento y mejora de las distintas secciones. Estas cookies se utilizarán únicamente cuando corresponda y después de obtener el consentimiento del usuario, salvo que una tecnología concreta esté legalmente exenta."
                  : "They allow obtaining statistical information about the use of the website, for example: number of visits and users, pages consulted, session duration, navigation and interactions, performance and possible errors, and functioning and improvement of the different sections. These cookies will be used only when appropriate and after obtaining user consent, unless a specific technology is legally exempt."}
              </p>

              <h3 className="text-xl font-semibold text-white mt-6">
                {es ? "3.4. Cookies de publicidad y marketing" : "3.4. Advertising and marketing cookies"}
              </h3>
              <p>
                {es
                  ? "Pueden utilizarse para gestionar campañas publicitarias, medir su rendimiento, limitar la frecuencia de los anuncios o personalizar contenidos comerciales. Solo se instalarán cuando el usuario haya otorgado su consentimiento."
                  : "They may be used to manage advertising campaigns, measure their performance, limit the frequency of ads or personalize commercial content. They will only be installed when the user has granted their consent."}
              </p>

              <h3 className="text-xl font-semibold text-white mt-6">
                {es ? "3.5. Cookies de terceros" : "3.5. Third-party cookies"}
              </h3>
              <p>
                {es
                  ? "Algunas funcionalidades pueden depender de servicios proporcionados por terceros, como herramientas de análisis, servicios audiovisuales, integraciones tecnológicas, plataformas de comunicación o herramientas de marketing. Estos proveedores podrían utilizar sus propias cookies o tecnologías similares. SaaS V3 identificará los proveedores y las tecnologías que realmente se encuentren activos en el sitio web, así como sus finalidades y condiciones de tratamiento. La utilización de servicios de terceros no implica necesariamente que se instalen cookies. Cada integración será evaluada individualmente."
                  : "Some functionalities may depend on services provided by third parties, such as analysis tools, audiovisual services, technological integrations, communication platforms or marketing tools. These providers could use their own cookies or similar technologies. SaaS V3 will identify the providers and technologies that are actually active on the website, as well as their purposes and processing conditions. The use of third-party services does not necessarily imply that cookies are installed. Each integration will be evaluated individually."}
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-white">
                {es ? "4. ¿Qué cookies utiliza actualmente SaaS V3?" : "4. What cookies does SaaS V3 currently use?"}
              </h2>
              <p>
                {es
                  ? "La relación concreta de cookies y tecnologías utilizadas deberá mantenerse actualizada de acuerdo con la configuración técnica real del sitio web. El inventario podrá incluir: nombre (identificador de la cookie o tecnología), proveedor (SaaS V3 o tercero responsable), finalidad (motivo de su utilización), categoría (técnica, preferencias, analítica o publicidad), duración (tiempo de conservación) y tipo (propia o de terceros)."
                  : "The concrete list of cookies and technologies used shall be kept up to date according to the actual technical configuration of the website. The inventory may include: name (cookie or technology identifier), provider (SaaS V3 or responsible third party), purpose (reason for its use), category (technical, preferences, analytical or advertising), duration (retention time) and type (own or third-party)."}
              </p>
            </section>

          </LegalPage>
        </div>
      </main>

      <div className="mt-12 flex items-center gap-2">
        <Link
          href={`/${locale}`}
          className="inline-flex items-center gap-2 text-sm text-violet-400 hover:text-violet-300 transition"
        >
          ← {es ? "Regresar a la plataforma" : "Return to platform"}
        </Link>
      </div>

    </>
  );
}
