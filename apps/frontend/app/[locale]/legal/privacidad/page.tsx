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
      ? "Política de privacidad | LeadGenPro"
      : "Privacy Policy | LeadGenPro",
  };
}

export default async function PrivacyPage({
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
              es ? "Política de privacidad" : "Privacy Policy"
            }
            description={
              es
                ? "Información sobre cómo LeadGenPro trata y protege los datos personales."
                : "Information about how LeadGenPro processes and protects personal data."
            }
          >

            <section>
              <h2 className="text-2xl font-semibold text-white">
                {es ? "1. Introducción" : "1. Introduction"}
              </h2>
              <p>
                {es
                  ? "La presente Política de Privacidad describe cómo se recopilan, consultan, utilizan, organizan, analizan, almacenan y, cuando corresponda, comunican datos personales en relación con LeadGenPro. LeadGenPro es una plataforma tecnológica de inteligencia comercial que ofrece funcionalidades de investigación, identificación y análisis de oportunidades comerciales, automatización de procesos, inteligencia artificial y gestión de actividades relacionadas con el desarrollo de negocio."
                  : "This Privacy Policy describes how personal data is collected, consulted, used, organized, analyzed, stored and, where applicable, communicated in connection with LeadGenPro. LeadGenPro is a business intelligence technology platform offering functionalities for research, identification and analysis of business opportunities, process automation, artificial intelligence and management of activities related to business development."}
              </p>
              <p>
                {es
                  ? "La protección de los datos personales, la confidencialidad de la información y la separación entre los distintos ámbitos de datos constituyen principios esenciales del diseño y funcionamiento previsto de la plataforma."
                  : "The protection of personal data, the confidentiality of information and the separation between the different data domains constitute essential principles of the design and intended operation of the platform."}
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-white">
                {es ? "2. Identidad del responsable y datos de contacto" : "2. Data controller identity and contact details"}
              </h2>
              <p>
                {es
                  ? "La actividad se proyecta inicialmente bajo la titularidad de una persona física que opera comercialmente bajo la marca LeadGenPro.\n• Titular legal: Johanny Michell Rodriguez Caro.\n• NIF: X4478362-D.\n• Marca comercial: LeadGenPro.\n• Dominio: https://leadgenpro.space.\n• Correo de privacidad: privacy@leadgenpro.space."
                  : "The activity is initially projected under the ownership of a natural person operating commercially under the LeadGenPro brand.\n• Legal holder: Johanny Michell Rodriguez Caro.\n• Tax ID: X4478362-D.\n• Trade name: LeadGenPro.\n• Domain: https://leadgenpro.space.\n• Privacy email: privacy@leadgenpro.space."}
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-white">
                {es ? "3. Ámbito de aplicación" : "3. Scope of application"}
              </h2>
              <p>
                {es
                  ? "Esta Política se aplica a los tratamientos de datos personales relacionados con: visitantes del sitio web, personas que crean una cuenta o utilizan LeadGenPro, usuarios individuales y representantes de organizaciones, empleados, colaboradores y administradores de organizaciones clientes, personas de contacto de empresas, prospectos comerciales, y personas cuyos datos aparecen en información aportada por clientes o consultada mediante fuentes externas."
                  : "This Policy applies to personal data processing related to: website visitors, persons who create an account or use LeadGenPro, individual users and representatives of organizations, employees, collaborators and administrators of customer organizations, company contact persons, business prospects, and persons whose data appear in information provided by customers or consulted through external sources."}
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-white">
                {es ? "4. Categorías de datos tratados" : "4. Categories of data processed"}
              </h2>
              <p>
                {es
                  ? "Dependiendo de la funcionalidad utilizada, podrán tratarse: datos de identificación y cuenta (nombre, apellidos, correo electrónico, identificadores de usuario, credenciales); datos profesionales y empresariales (nombre de empresa, cargo, departamento, correo profesional, teléfono profesional, perfil profesional); datos de contratación y facturación (datos para gestionar suscripciones, información de facturación, historial de contratación y pagos, datos fiscales); datos de actividad y seguridad (registros de acceso, fecha y hora de operaciones, dirección IP, dispositivo, navegador, acciones realizadas, registros de seguridad e auditoría); datos aportados por usuarios y organizaciones (información de formularios, contactos y prospectos, documentos, configuraciones e instrucciones de IA); y datos inferidos o derivados (clasificaciones, indicadores, recomendaciones, estimaciones o hipótesis comerciales)."
                  : "Depending on the functionality used, the following may be processed: identification and account data (name, surname, email address, user identifiers, credentials); professional and business data (company name, position, department, professional email, professional phone, professional profile); contracting and billing data (data to manage subscriptions, billing information, contracting and payment history, tax data); activity and security data (access logs, date and time of operations, IP address, device, browser, actions performed, security and audit logs); data provided by users and organizations (form information, contacts and prospects, documents, AI configurations and instructions); and inferred or derived data (classifications, indicators, recommendations, estimates or business hypotheses)."}
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-white">
                {es ? "5. Finalidades del tratamiento" : "5. Processing purposes"}
              </h2>
              <p>
                {es
                  ? "Los datos podrán tratarse para: crear, administrar y mantener cuentas de usuario; prestar las funcionalidades contratadas de LeadGenPro; gestionar organizaciones, usuarios, equipos y Workspaces; permitir investigaciones empresariales y profesionales; facilitar la identificación y el análisis de oportunidades comerciales; organizar y gestionar información de prospectos y contactos profesionales; ejecutar automatizaciones autorizadas; proporcionar funcionalidades de inteligencia artificial; mantener la seguridad, disponibilidad e integridad de la plataforma; gestionar pagos, facturación y obligaciones administrativas; atender consultas, solicitudes y ejercicios de derechos; cumplir obligaciones legales; gestionar comunicaciones operativas y comerciales; detectar usos indebidos, accesos no autorizados y posibles incidentes; y mejorar el funcionamiento del servicio."
                  : "Data may be processed to: create, administer and maintain user accounts; provide contracted LeadGenPro functionalities; manage organizations, users, teams and Workspaces; allow business and professional research; facilitate the identification and analysis of business opportunities; organize and manage prospect and professional contact information; execute authorized automations; provide artificial intelligence functionalities; maintain platform security, availability and integrity; manage payments, invoicing and administrative obligations; handle inquiries, requests and exercise of rights; comply with legal obligations; manage operational and commercial communications; detect abusive uses, unauthorized access and possible incidents; and improve service operation."}
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-white">
                {es ? "6. Bases jurídicas" : "6. Legal bases"}
              </h2>
              <p>
                {es
                  ? "Cada tratamiento deberá apoyarse en una de las bases jurídicas previstas en el artículo 6 del Reglamento General de Protección de Datos (RGPD): ejecución de un contrato, obligación legal, consentimiento, interés legítimo y otras bases legalmente aplicables. La existencia de información disponible públicamente no constituye por sí sola una base jurídica para cualquier tratamiento posterior."
                  : "Each processing shall be based on one of the legal bases provided for in Article 6 of the General Data Protection Regulation (GDPR): performance of a contract, legal obligation, consent, legitimate interest and other legally applicable bases. The existence of publicly available information does not by itself constitute a legal basis for any subsequent processing."}
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-white">
                {es ? "7. Investigación de datos profesionales y contactos empresariales" : "7. Research of professional data and business contacts"}
              </h2>
              <p>
                {es
                  ? "LeadGenPro podrá ofrecer herramientas para investigar empresas, identificar oportunidades comerciales y consultar información profesional relacionada con personas que actúan en un contexto empresarial. Estas funcionalidades podrán utilizar información procedente de sitios web corporativos, directorios empresariales y profesionales, registros y publicaciones de acceso público, perfiles profesionales accesibles legítimamente, fuentes documentales y publicaciones especializadas, proveedores externos de información, bases de datos y servicios de consulta contratados o autorizados, e información facilitada por los propios clientes."
                  : "LeadGenPro may offer tools to research companies, identify business opportunities and consult professional information related to persons acting in a business context. These functionalities may use information from corporate websites, business and professional directories, records and public access publications, legitimately accessible professional profiles, documentary sources and specialized publications, external information providers, contracted or authorized databases and consultation services, and information provided by the customers themselves."}
              </p>
              <p>
                {es
                  ? "Que un dato sea accesible públicamente no significa que pueda utilizarse libremente para cualquier finalidad. La consulta, extracción, almacenamiento, análisis, combinación, comunicación o reutilización de información deberá respetar la normativa de protección de datos, los derechos de las personas afectadas, las condiciones de uso de los sitios y servicios consultados, las licencias de bases de datos y proveedores, los derechos de propiedad intelectual e industrial, las restricciones de redistribución, extracción o explotación comercial, y la normativa aplicable a las comunicaciones comerciales."
                  : "That data is publicly accessible does not mean it may be used freely for any purpose. The consultation, extraction, storage, analysis, combination, communication or reuse of information shall respect data protection regulations, the rights of data subjects, the terms of use of the consulted sites and services, database and provider licenses, intellectual and industrial property rights, restrictions on redistribution, extraction or commercial exploitation, and applicable regulations on commercial communications."}
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-white">
                {es ? "8. Titularidad, control y utilización de la información" : "8. Ownership, control and use of information"}
              </h2>
              <p>
                {es
                  ? "LeadGenPro mantiene una separación entre la propiedad intelectual de la plataforma y los derechos, responsabilidades y facultades de control que correspondan sobre los datos tratados. LeadGenPro no vende ni comercializa los datos empresariales o personales de sus clientes como producto independiente. El modelo de negocio se basa en ofrecer acceso al software, la tecnología, las funcionalidades, los procesos de automatización, las capacidades de inteligencia artificial, las herramientas de investigación y análisis y los servicios de valor añadido de la plataforma."
                  : "LeadGenPro maintains a separation between the intellectual property of the platform and the rights, responsibilities and control powers that correspond over the processed data. LeadGenPro does not sell or commercialize the business or personal data of its customers as an independent product. The business model is based on offering access to the software, technology, functionalities, automation processes, artificial intelligence capabilities, research and analysis tools and value-added services of the platform."}
              </p>
              <p>
                {es
                  ? "Los datos personales no deben tratarse jurídicamente como bienes cuya propiedad se atribuya automáticamente a una empresa o plataforma. Las personas afectadas conservan los derechos que les reconoce la normativa de protección de datos."
                  : "Personal data shall not be legally treated as assets whose ownership is automatically attributed to a company or platform. Data subjects retain the rights recognized to them by data protection regulations."}
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-white">
                {es ? "9. Roles de LeadGenPro y de las organizaciones clientes" : "9. Roles of LeadGenPro and customer organizations"}
              </h2>
              <p>
                {es
                  ? "La posición jurídica de LeadGenPro dependerá de quién determine los fines y medios de cada tratamiento. LeadGenPro podrá actuar como responsable del tratamiento respecto de operaciones cuyos fines y medios determine directamente (gestión de cuentas propias, administración de la relación contractual, facturación y obligaciones legales, seguridad de la plataforma, gestión de solicitudes de soporte, comunicaciones propias). Cuando una organización utilice LeadGenPro para tratar datos personales por su cuenta y siguiendo sus instrucciones, LeadGenPro podrá actuar como encargado del tratamiento."
                  : "The legal position of LeadGenPro will depend on who determines the purposes and means of each processing. LeadGenPro may act as data controller for operations whose purposes and means it determines directly (management of its own accounts, administration of the contractual relationship, invoicing and legal obligations, platform security, management of support requests, own communications). When an organization uses LeadGenPro to process personal data on its own account and following its instructions, LeadGenPro may act as data processor."}
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-white">
                {es ? "10. Inteligencia artificial y tratamientos automatizados" : "10. Artificial intelligence and automated processing"}
              </h2>
              <p>
                {es
                  ? "LeadGenPro podrá incorporar funcionalidades de inteligencia artificial para facilitar tareas de investigación, análisis, clasificación, generación de contenidos, recomendaciones y automatización. El tratamiento de información mediante estas funcionalidades deberá ajustarse a la finalidad solicitada o autorizada y a los permisos aplicables. Los datos privados de clientes no se utilizarán para entrenar modelos generales de proveedores externos por defecto. Cuando una funcionalidad pueda implicar decisiones automatizadas con efectos jurídicos o efectos significativamente similares sobre una persona, deberá evaluarse específicamente conforme al artículo 22 del RGPD."
                  : "LeadGenPro may incorporate artificial intelligence functionalities to facilitate research, analysis, classification, content generation, recommendations and automation tasks. The processing of information through these functionalities shall be adjusted to the requested or authorized purpose and applicable permissions. Private customer data will not be used to train general-purpose models of external providers by default. When a functionality may imply automated decisions with legal effects or effects significantly similar on a person, it shall be evaluated specifically in accordance with Article 22 of the GDPR."}
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-white">
                {es ? "11. Comunicaciones y notificaciones" : "11. Communications and notifications"}
              </h2>
              <p>
                {es
                  ? "LeadGenPro podrá enviar comunicaciones necesarias para: crear y verificar cuentas, gestionar accesos y seguridad, informar sobre operaciones y cambios del servicio, comunicar incidencias técnicas, gestionar facturación y suscripciones, atender solicitudes de soporte e informar sobre cambios contractuales o legales. Las comunicaciones comerciales y promocionales se someterán a la normativa aplicable. Cuando sea necesario obtener consentimiento, se solicitará de forma válida y separada de otras finalidades. Se ofrecerán mecanismos para retirar el consentimiento o dejar de recibir comunicaciones comerciales."
                  : "LeadGenPro may send communications necessary to: create and verify accounts, manage access and security, inform about operations and service changes, communicate technical incidents, manage invoicing and subscriptions, handle support requests and inform about contractual or legal changes. Commercial and promotional communications shall be subject to applicable regulations. When consent is necessary, it shall be requested validly and separately from other purposes. Mechanisms will be offered to withdraw consent or stop receiving commercial communications."}
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-white">
                {es ? "12. Conservación de los datos" : "12. Data retention"}
              </h2>
              <p>
                {es
                  ? "Los datos se conservarán durante el tiempo necesario para cumplir las finalidades correspondientes y atender las obligaciones legales o contractuales aplicables. Los criterios de conservación podrán tener en cuenta: la vigencia de la cuenta, la relación contractual, la finalidad de cada tratamiento, las obligaciones fiscales y contables, los plazos de prescripción de posibles responsabilidades, las necesidades justificadas de seguridad y auditoría, y las solicitudes válidas de supresión u oposición. Cuando los datos dejen de ser necesarios, se suprimirán, anonimizarán o bloquearán, según corresponda legalmente."
                  : "Data will be retained for the time necessary to fulfill the corresponding purposes and attend to applicable legal or contractual obligations. Retention criteria may take into account: account validity, contractual relationship, purpose of each processing, tax and accounting obligations, limitation periods for possible responsibilities, justified security and audit needs, and valid requests for deletion or opposition. When data are no longer necessary, they shall be deleted, anonymized or blocked, as legally appropriate."}
              </p>
              <p>
                {es
                  ? "A partir de 45 días sin actividad, la cuenta gratuita podrá identificarse como potencialmente inactiva y comenzar un proceso de comunicaciones de recuperación. Si la cuenta continúa inactiva hasta alcanzar 90 días, podrá iniciarse un procedimiento de eliminación. Antes de ejecutar la eliminación deberán verificarse la titularidad de la cuenta, las obligaciones legales y la existencia de datos que deban conservarse o pertenezcan a otros ámbitos."
                  : "From 45 days without activity, the free account may be identified as potentially inactive and a recovery communication process may begin. If the account remains inactive until reaching 90 days, a deletion procedure may be initiated. Before executing the deletion, account ownership, legal obligations and the existence of data that must be retained or belong to other domains must be verified."}
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-white">
                {es ? "13. Destinatarios y proveedores" : "13. Recipients and providers"}
              </h2>
              <p>
                {es
                  ? "Los datos podrán ser accesibles para proveedores que presten servicios necesarios para la actividad, tales como: alojamiento e infraestructura tecnológica, almacenamiento y gestión de bases de datos, seguridad y prevención del fraude, comunicaciones electrónicas, gestión de pagos y facturación, analítica y monitorización, soporte técnico, servicios de inteligencia artificial, y fuentes y proveedores externos de información empresarial o profesional. El acceso se limitará a lo necesario para la prestación del servicio correspondiente."
                  : "Data may be accessible to providers that render services necessary for the activity, such as: hosting and technological infrastructure, storage and database management, security and fraud prevention, electronic communications, payment and invoicing management, analytics and monitoring, technical support, artificial intelligence services, and external sources and providers of business or professional information. Access shall be limited to what is necessary for the provision of the corresponding service."}
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-white">
                {es ? "14. Transferencias internacionales" : "14. International transfers"}
              </h2>
              <p>
                {es
                  ? "Si los datos personales se alojan, consultan o tratan desde países situados fuera del Espacio Económico Europeo, se analizará la existencia de una transferencia internacional de datos. Cuando resulte aplicable, se utilizarán los mecanismos previstos por el RGPD, como: decisiones de adecuación, cláusulas contractuales tipo, garantías adicionales cuando sean necesarias, y otros mecanismos legalmente válidos."
                  : "If personal data are hosted, consulted or processed from countries located outside the European Economic Area, the existence of an international data transfer will be analyzed. When applicable, the mechanisms provided for in the GDPR will be used, such as: adequacy decisions, standard contractual clauses, additional guarantees when necessary, and other legally valid mechanisms."}
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-white">
                {es ? "15. Seguridad" : "15. Security"}
              </h2>
              <p>
                {es
                  ? "LeadGenPro deberá aplicar medidas técnicas y organizativas apropiadas al riesgo, atendiendo a la naturaleza de los datos y a la características de los tratamientos. Entre las medidas previstas se encuentran: control de acceso basado en permisos, autenticación y protección de credenciales, separación entre usuarios, organizaciones y Workspaces, verificación de permisos antes de ejecutar operaciones, registros de actividad y auditoría, protección frente a accesos no autorizados, control de operaciones sensibles, gestión de incidencias y vulnerabilidades, protección de copias de seguridad, y revisión de proveedores y accesos externos."
                  : "LeadGenPro shall apply technical and organizational measures appropriate to the risk, taking into account the nature of the data and the characteristics of the processing. Among the foreseen measures are: access control based on permissions, authentication and credential protection, separation between users, organizations and Workspaces, verification of permissions before executing operations, activity and audit logs, protection against unauthorized access, sensitive operation control, incident and vulnerability management, backup protection, and review of providers and external accesses."}
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-white">
                {es ? "16. Derechos de las personas afectadas" : "16. Data subject rights"}
              </h2>
              <p>
                {es
                  ? "Las personas cuyos datos personales sean tratados podrán ejercer, cuando proceda, los derechos reconocidos por la normativa: acceso, rectificación, supresión, oposición, limitación del tratamiento, portabilidad y retirada del consentimiento. También podrán presentar una reclamación ante la Agencia Española de Protección de Datos (AEPD). Las solicitudes podrán dirigirse a: privacy@leadgenpro.space."
                  : "Persons whose personal data is processed may exercise, where applicable, the rights recognized by the regulations: access, rectification, erasure, objection, restriction of processing, data portability and withdrawal of consent. They may also file a complaint with the Spanish Data Protection Agency (AEPD). Requests may be addressed to: privacy@leadgenpro.space."}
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
