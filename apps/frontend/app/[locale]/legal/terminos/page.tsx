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
      ? "Términos y condiciones | LeadGenPro"
      : "Terms and Conditions | LeadGenPro",
  };
}

export default async function TermsPage({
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
              es ? "Términos y condiciones" : "Terms and Conditions"
            }
            description={
              es
                ? "Condiciones de uso de LeadGenPro."
                : "Terms governing the use of LeadGenPro."
            }
          >

            <section>
              <h2 className="text-2xl font-semibold text-white">
                {es ? "1. Identificación del titular del sitio web" : "1. Website holder identification"}
              </h2>
              <p>
                {es
                  ? "El presente sitio web es titularidad de SaaS V3, operando bajo la marca comercial LeadGenPro.\n• Nombre comercial: SaaS V3 / LeadGenPro.\n• Razón social: [RAZÓN SOCIAL].\n• NIF/CIF o identificación fiscal: [IDENTIFICACIÓN].\n• Domicilio social: [DIRECCIÓN].\n• Correo electrónico: [EMAIL DE CONTACTO].\n• Sitio web: [DOMINIO OFICIAL].\n• Datos registrales: [DATOS REGISTRALES, SI PROCEDE]."
                  : "The present website is owned by SaaS V3, operating under the trade name LeadGenPro.\n• Trade name: SaaS V3 / LeadGenPro.\n• Corporate name: [CORPORATE NAME].\n• Tax ID or tax identification: [TAX IDENTIFICATION].\n• Corporate address: [ADDRESS].\n• Contact email: [CONTACT EMAIL].\n• Website: [OFFICIAL DOMAIN].\n• Registration details: [REGISTRATION DETAILS, IF APPLICABLE]."}
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-white">
                {es ? "2. Objeto y ámbito de aplicación" : "2. Purpose and scope of application"}
              </h2>
              <p>
                {es
                  ? "Estos Términos y Condiciones regulan el acceso, navegación y utilización del sitio web público de SaaS V3, así como los contenidos informativos, comerciales y funcionales disponibles en él. Su aplicación comprende, entre otros: páginas informativas y corporativas, presentación de productos y funcionalidades, información sobre planes y suscripciones, formularios de contacto, solicitudes de demostración, recursos informativos y contenidos editoriales, acceso a áreas de registro o autenticación, y enlaces a plataformas y servicios relacionados."
                  : "These Terms and Conditions regulate access, navigation and use of the SaaS V3 public website, as well as the informative, commercial and functional content available on it. Its scope includes, among others: informative and corporate pages, presentation of products and functionalities, information on plans and subscriptions, contact forms, demonstration requests, informational resources and editorial content, access to registration or authentication areas, and links to related platforms and services."}
              </p>
              <p>
                {es
                  ? "La contratación de una suscripción, la creación de una cuenta o el uso de funcionalidades privadas de la plataforma podrán estar sujetos a condiciones contractuales adicionales y específicas. En caso de discrepancia, prevalecerán las condiciones particulares del servicio contratado en aquello que corresponda a la suscripción, sin perjuicio de las disposiciones legales imperativas aplicables."
                  : "The contracting of a subscription, the creation of an account or the use of private functionalities of the platform may be subject to additional and specific contractual conditions. In case of discrepancy, the particular conditions of the contracted service shall prevail in what corresponds to the subscription, without prejudice to applicable mandatory legal provisions."}
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-white">
                {es ? "3. Aceptación de los términos" : "3. Acceptance of the terms"}
              </h2>
              <p>
                {es
                  ? "El acceso y navegación por el sitio web implica el conocimiento de estos Términos y Condiciones. Cuando determinadas funcionalidades requieran aceptación expresa, registro, contratación o autorización, SaaS V3 solicitará la correspondiente acción afirmativa."
                  : "Access and navigation of the website implies knowledge of these Terms and Conditions. When certain functionalities require express acceptance, registration, contracting or authorization, SaaS V3 will request the corresponding affirmative action."}
              </p>
              <p>
                {es
                  ? "El simple acceso al sitio web no implica la contratación de un servicio de pago ni la aceptación de condiciones comerciales que requieran consentimiento específico. El usuario declara que utilizará el sitio web de manera responsable, legal y conforme a las presentes condiciones."
                  : "Simple access to the website does not imply contracting a paid service or acceptance of commercial conditions requiring specific consent. The user declares that they will use the website in a responsible, legal and in accordance with these terms."}
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-white">
                {es ? "4. Finalidad de SaaS V3" : "4. Purpose of SaaS V3"}
              </h2>
              <p>
                {es
                  ? "SaaS V3 es una plataforma tecnológica orientada a la inteligencia comercial, la investigación empresarial, la gestión de prospectos, el marketing y la productividad profesional. Su finalidad es proporcionar herramientas que ayuden a vendedores, empresas, agencias y profesionales a mejorar sus procesos comerciales."
                  : "SaaS V3 is a technology platform oriented to business intelligence, business research, prospect management, marketing and professional productivity. Its purpose is to provide tools that help salespeople, companies, agencies and professionals improve their commercial processes."}
              </p>
              <p>
                {es
                  ? "La filosofía de SaaS V3 se resume en el siguiente principio: **No vendemos datos. Vendemos la experiencia del vendedor para el vendedor.** SaaS V3 ofrece tecnología, herramientas, inteligencia comercial y capacidades de asistencia diseñadas para facilitar el trabajo de sus usuarios."
                  : "The philosophy of SaaS V3 is summarized in the following principle: **We do not sell data. We sell the salesperson's experience for the salesperson.** SaaS V3 offers technology, tools, business intelligence and assistance capabilities designed to facilitate the work of its users."}
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-white">
                {es ? "5. Condiciones de acceso y utilización" : "5. Access and use conditions"}
              </h2>
              <p>
                {es
                  ? "El usuario se compromete a utilizar el sitio web: de forma lícita, de buena fe, respetando los derechos de terceros, sin perjudicar la disponibilidad o seguridad del sitio, sin intentar acceder a áreas restringidas sin autorización, sin introducir software malicioso, sin realizar actividades fraudulentas, y sin utilizar los contenidos para fines contrarios a la legislación."
                  : "The user undertakes to use the website: lawfully, in good faith, respecting the rights of third parties, without prejudicing the availability or security of the site, without attempting to access restricted areas without authorization, without introducing malicious software, without carrying out fraudulent activities, and without using the content for purposes contrary to the legislation."}
              </p>
              <p>
                {es
                  ? "Queda prohibido: 1. Intentar vulnerar los mecanismos de seguridad. 2. Acceder a información o cuentas de terceros sin autorización. 3. Interferir en el funcionamiento del sitio web. 4. Utilizar robots, scripts o sistemas automatizados de forma abusiva o contraria a las condiciones de acceso. 5. Copiar o extraer contenidos protegidos sin autorización. 6. Suplantar identidades. 7. Distribuir malware o código dañino. 8. Utilizar los formularios para spam, fraude o comunicaciones ilícitas. 9. Realizar ingeniería inversa de componentes protegidos cuando esté legalmente prohibido. 10. Utilizar la web para vulnerar derechos de privacidad, propiedad intelectual o protección de datos."
                  : "Prohibited: 1. Attempting to breach security mechanisms. 2. Accessing information or third-party accounts without authorization. 3. Interfering with the operation of the website. 4. Using robots, scripts or automated systems in an abusive manner or contrary to access conditions. 5. Copying or extracting protected content without authorization. 6. Impersonating identities. 7. Distributing malware or harmful code. 8. Using forms for spam, fraud or illicit communications. 9. Performing reverse engineering of protected components when legally prohibited. 10. Using the website to violate privacy, intellectual property or data protection rights."}
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-white">
                {es ? "6. Información publicada y ausencia de garantía de resultados" : "6. Published information and absence of results guarantee"}
              </h2>
              <p>
                {es
                  ? "SaaS V3 procura que los contenidos de su sitio web sean claros, útiles y estén actualizados. No obstante, determinada información puede cambiar como consecuencia de mejoras tecnológicas, modificaciones comerciales, actualizaciones de producto o cambios en servicios de terceros."
                  : "SaaS V3 endeavors to ensure that the content of its website is clear, useful and up to date. However, certain information may change as a result of technological improvements, commercial modifications, product updates or changes in third-party services."}
              </p>
              <p>
                {es
                  ? "Las descripciones, ejemplos, demostraciones, imágenes y explicaciones de funcionalidades no constituyen una garantía de resultados comerciales concretos. SaaS V3 no garantiza que el uso de sus herramientas produzca un número determinado de ventas, clientes, conversiones, ingresos u oportunidades comerciales. Las funcionalidades disponibles, los límites de uso y las prestaciones contratadas se determinarán conforme a la configuración comercial y contractual correspondiente."
                  : "Descriptions, examples, demonstrations, images and explanations of functionalities do not constitute a guarantee of concrete commercial results. SaaS V3 does not guarantee that the use of its tools will produce a determined number of sales, customers, conversions, income or business opportunities. The functionalities available, usage limits and contracted services will be determined according to the corresponding commercial and contractual configuration."}
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-white">
                {es ? "7. Inteligencia artificial y contenidos generados" : "7. Artificial intelligence and generated content"}
              </h2>
              <p>
                {es
                  ? "El sitio web puede presentar información sobre funcionalidades de inteligencia artificial de SaaS V3. Los sistemas de IA pueden generar análisis, recomendaciones, resúmenes, textos, interpretaciones y otros resultados automatizados. Dichos resultados pueden contener errores, omisiones o interpretaciones que requieran comprobación."
                  : "The website may present information about SaaS V3 artificial intelligence functionalities. AI systems may generate analyses, recommendations, summaries, texts, interpretations and other automated results. Such results may contain errors, omissions or interpretations requiring verification."}
              </p>
              <p>
                {es
                  ? "La información generada mediante IA no debe considerarse automáticamente una confirmación de hechos, una garantía comercial ni asesoramiento profesional jurídico, financiero o de otra naturaleza especializada. Cuando el usuario utilice funcionalidades de IA dentro de la plataforma, se aplicarán también las condiciones específicas del servicio y las políticas correspondientes."
                  : "Information generated by IA shall not be automatically considered a confirmation of facts, a commercial guarantee or professional legal, financial or other specialized advice. When the user uses IA functionalities within the platform, the specific service conditions and corresponding policies shall also apply."}
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-white">
                {es ? "8. Propiedad intelectual e industrial" : "8. Intellectual and industrial property"}
              </h2>
              <p>
                {es
                  ? "Los elementos que integran el sitio web, incluyendo: Marca SaaS V3, logotipos, diseños, interfaces, textos, imágenes, gráficos, vídeos, software, código, arquitectura, elementos visuales, documentación, metodologías y materiales comerciales, están protegidos por los derechos de propiedad intelectual e industrial correspondientes."
                  : "The elements that integrate the website, including: SaaS V3 brand, logos, designs, interfaces, texts, images, graphics, videos, software, code, architecture, visual elements, documentation, methodologies and commercial materials, are protected by the corresponding intellectual and industrial property rights."}
              </p>
              <p>
                {es
                  ? "Salvo autorización expresa o excepción legal, queda prohibida su reproducción, distribución, transformación, comunicación pública, explotación comercial o utilización no autorizada. El acceso al sitio web no implica la cesión de derechos de propiedad intelectual o industrial."
                  : "Unless express authorization or legal exception, its reproduction, distribution, transformation, public communication, commercial exploitation or unauthorized use is prohibited. Access to the website does not imply the assignment of intellectual or industrial property rights."}
              </p>
              <p>
                {es
                  ? "Los derechos de terceros sobre sus respectivas marcas, contenidos y tecnologías permanecen bajo titularidad de sus propietarios."
                  : "Third-party rights over their respective trademarks, content and technologies remain with their owners."}
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-white">
                {es ? "9. Marcas y referencias a terceros" : "9. Trademarks and third-party references"}
              </h2>
              <p>
                {es
                  ? "Las referencias a productos, empresas, marcas, plataformas o servicios de terceros tienen finalidad informativa o descriptiva. Salvo que se indique expresamente, dichas referencias no implican patrocinio, asociación, representación, colaboración comercial ni aprobación por parte de esos terceros. Los nombres y marcas de terceros pertenecen a sus respectivos titulares."
                  : "References to products, companies, brands, platforms or third-party services have an informative or descriptive purpose. Unless expressly indicated, such references do not imply sponsorship, association, representation, commercial collaboration or approval by those third parties. Third-party names and trademarks belong to their respective owners."}
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-white">
                {es ? "10. Enlaces externos" : "10. External links"}
              </h2>
              <p>
                {es
                  ? "El sitio web puede incluir enlaces a páginas, aplicaciones o servicios de terceros. SaaS V3 no controla necesariamente los contenidos, condiciones, políticas de privacidad, seguridad o disponibilidad de dichos recursos externos. La inclusión de un enlace no implica una recomendación ni una garantía sobre el contenido de destino. El usuario deberá consultar las condiciones aplicables a los servicios externos que decida utilizar."
                  : "The website may include links to pages, applications or third-party services. SaaS V3 does not necessarily control the content, conditions, privacy policies, security or availability of said external resources. The inclusion of a link does not imply a recommendation or a guarantee about the destination content. The user shall consult the conditions applicable to the external services they decide to use."}
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-white">
                {es ? "11. Protección de datos personales" : "11. Personal data protection"}
              </h2>
              <p>
                {es
                  ? "El tratamiento de datos personales realizado a través del sitio web se rige por la Política de Privacidad de SaaS V3. Esta política informa sobre las categorías de datos tratados, finalidades, bases jurídicas, destinatarios, conservación y derechos de los interesados."
                  : "The processing of personal data carried out through the website is governed by the SaaS V3 Privacy Policy. This policy informs about the categories of data processed, purposes, legal bases, recipients, retention and data subject rights."}
              </p>
              <p>
                {es
                  ? "La utilización de cookies y tecnologías similares se regula en la Política de Cookies correspondiente."
                  : "The use of cookies and similar technologies is governed by the corresponding Cookie Policy."}
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-white">
                {es ? "12. Disponibilidad y seguridad" : "12. Availability and security"}
              </h2>
              <p>
                {es
                  ? "SaaS V3 realizará esfuerzos razonables para mantener el sitio web disponible y seguro. Sin embargo, no garantiza la disponibilidad ininterrumpida ni la ausencia absoluta de errores o incidencias. Podrán producirse interrupciones por: mantenimiento, actualizaciones, incidencias técnicas, fallos de infraestructura, problemas de conectividad, ataques o incidentes de seguridad, y circunstancias externas fuera del control razonable de SaaS V3."
                  : "SaaS V3 will make reasonable efforts to keep the website available and secure. However, it does not guarantee uninterrupted availability or absolute absence of errors or incidents. Interruptions may occur due to: maintenance, updates, technical incidents, infrastructure failures, connectivity problems, attacks or security incidents, and external circumstances outside SaaS V3's reasonable control."}
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-white">
                {es ? "13. Limitación de responsabilidad" : "13. Limitation of liability"}
              </h2>
              <p>
                {es
                  ? "En la medida permitida por la legislación aplicable, SaaS V3 no será responsable de daños derivados de: uso indebido del sitio web, incumplimiento de estos términos, información incorrecta proporcionada por el usuario, fallos de servicios externos, interrupciones causadas por terceros, circunstancias de fuerza mayor, y accesos no autorizados derivados de actuaciones ajenas a las medidas razonables de seguridad implementadas."
                  : "To the extent permitted by applicable law, SaaS V3 shall not be liable for damages arising from: misuse of the website, breach of these terms, incorrect information provided by the user, external service failures, interruptions caused by third parties, force majeure circumstances, and unauthorized access arising from actions outside the reasonable security measures implemented."}
              </p>
              <p>
                {es
                  ? "Nada de lo establecido en esta cláusula excluye o limita responsabilidades que legalmente no puedan excluirse o limitarse. Tampoco se restringen los derechos irrenunciables reconocidos a consumidores y usuarios."
                  : "Nothing established in this clause excludes or limits liabilities that legally cannot be excluded or limited. Nor are the inalienable rights recognized to consumers and users restricted."}
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-white">
                {es ? "14. Suspensión o restricción del acceso" : "14. Suspension or restriction of access"}
              </h2>
              <p>
                {es
                  ? "SaaS V3 podrá restringir temporalmente el acceso al sitio web cuando resulte necesario para: proteger la seguridad, realizar tareas de mantenimiento, prevenir usos fraudulentos, cumplir obligaciones legales, responder a incidentes técnicos, y evitar actividades ilícitas o abusivas. Cuando corresponda, las medidas se aplicarán de manera proporcionada."
                  : "SaaS V3 may temporarily restrict access to the website when necessary to: protect security, perform maintenance tasks, prevent fraudulent uses, comply with legal obligations, respond to technical incidents, and avoid illicit or abusive activities. Where appropriate, measures shall be applied proportionately."}
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-white">
                {es ? "15. Modificaciones de los términos" : "15. Modifications of the terms"}
              </h2>
              <p>
                {es
                  ? "SaaS V3 podrá actualizar estos Términos y Condiciones para adaptarlos a cambios normativos, tecnológicos, organizativos o funcionales. La versión vigente estará disponible en el sitio web e identificará su fecha de actualización. Cuando una modificación requiera comunicación o aceptación específica, SaaS V3 actuará conforme a la legislación aplicable."
                  : "SaaS V3 may update these Terms and Conditions to adapt to regulatory, technological, organizational or functional changes. The current version will be available on the website and will identify its update date. When a modification requires specific communication or acceptance, SaaS V3 will act in accordance with applicable legislation."}
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-white">
                {es ? "16. Legislación aplicable y jurisdicción" : "16. Applicable legislation and jurisdiction"}
              </h2>
              <p>
                {es
                  ? "Estos términos se interpretarán conforme a la legislación que resulte aplicable atendiendo a la identidad del titular, la naturaleza de la relación y la condición del usuario. Cuando resulte aplicable la legislación española y de la Unión Europea, se respetarán las disposiciones imperativas de protección de consumidores, comercio electrónico, propiedad intelectual y protección de datos."
                  : "These terms shall be interpreted in accordance with the applicable legislation considering the identity of the holder, the nature of the relationship and the condition of the user. When Spanish and European Union legislation is applicable, the mandatory provisions on consumer protection, e-commerce, intellectual property and data protection shall be respected."}
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-white">
                {es ? "17. Contacto" : "17. Contact"}
              </h2>
              <p>
                {es
                  ? "Para consultas relacionadas con estos términos: SaaS V3. Correo electrónico: [EMAIL LEGAL O DE CONTACTO]. Dirección: [DIRECCIÓN LEGAL]. Sitio web: [DOMINIO OFICIAL]."
                  : "For inquiries related to these terms: SaaS V3. Email: [LEGAL OR CONTACT EMAIL]. Address: [LEGAL ADDRESS]. Website: [OFFICIAL DOMAIN]."}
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
