import {
  notFound,
} from "next/navigation";

import {
  getDictionary,
} from "@/core/i18n/get-dictionary";

import type { Locale } from "@/core/i18n/config";

import AuthLayout from "@/components/layout/AuthLayout";
import ContractAcceptance from "@/components/contract/ContractAcceptance";

interface ContractPageProps {
  params: Promise<{
    locale: string;
    plan: string;
    interval: string;
  }>;
}

const PLAN_INFO: Record<
  string,
  {
    name: string;
    features: string[];
    includes: string[];
    credits: number;
    dailyCredits: number;
    ai: boolean;
    markets: boolean;
    automation: boolean;
    export: boolean;
  }
> = {
  free: {
    name: "Free",
    features: ["Dashboard", "Leads Finder", "Generación de leads", "Acceso a funciones básicas"],
    includes: ["Acceso a dashboard básico", "Búsqueda de prospectos básica", "Hasta 3 leads cualificados por mes", "Soporte por email"],
    credits: 70,
    dailyCredits: 3,
    ai: false,
    markets: false,
    automation: false,
    export: false,
  },
  pro: {
    name: "Pro",
    features: ["Todo lo incluido en Free", "Más capacidades de prospección", "Companies", "Billing", "Funciones avanzadas de LeadGenPro"],
    includes: ["Acceso completo a prospección", "Gestión de empresas (Companies)", "Facturación y suscripción", "Hasta 200 leads cualificados por mes", "Soporte por email prioritario"],
    credits: 200,
    dailyCredits: 5,
    ai: false,
    markets: false,
    automation: false,
    export: false,
  },
  premium: {
    name: "Premium",
    features: ["Todo lo incluido en Pro", "Exportación de leads", "Generación con IA", "Mercados: investigación de mercado con IA", "Automatización", "Capacidades Premium"],
    includes: ["Acceso completo a todas las funcionalidades", "Exportación de leads a CSV/Excel", "Generación de contenido con IA", "Investigación de mercados con IA", "Automatización de campañas", "Hasta 1,000 leads cualificados por mes", "Soporte prioritario 24/7"],
    credits: 1000,
    dailyCredits: 10,
    ai: true,
    markets: true,
    automation: true,
    export: true,
  },
};

function getPlanData(
  plan: string,
  interval: string,
): {
  name: string;
  monthlyPrice: string;
  annualPrice: string;
  intervalLabel: string;
  fullName: string;
  credits: number;
  dailyCredits: number;
} {
  const info = PLAN_INFO[plan] ?? PLAN_INFO.free;
  const isAnnual = interval === "year";

  const prices: Record<string, { monthly: string; annual: string }> = {
    free: { monthly: "Gratis", annual: "Gratis" },
    pro: { monthly: "259,72 €", annual: "2.780,98 €" },
    premium: { monthly: "379,97 €", annual: "4.078,02 €" },
  };

  const price = prices[plan] ?? prices.free;

  return {
    name: info.name,
    monthlyPrice: price.monthly,
    annualPrice: price.annual,
    intervalLabel: isAnnual ? "anual" : "mensual",
    fullName: isAnnual
      ? `${info.name} - Suscripción Anual`
      : `${info.name} - Suscripción Mensual`,
    credits: info.credits,
    dailyCredits: info.dailyCredits,
  };
}

const CONTRACT_VERSION = "v1.0-2026";
const EFFECTIVE_DATE = "12 de noviembre de 2026";

const CONTRACT_CONTENT: Record<
  string,
  (locale: Locale, planData: ReturnType<typeof getPlanData>) => React.ReactNode
> = {
  section1: (locale: Locale, planData) => (
    <>
      <h2 className="text-xl font-semibold text-white mt-8 mb-4">
        {tSection(locale, "section1")}
      </h2>
      <p className="text-white/80 mb-4 leading-relaxed">
        <strong>Proveedor:</strong> LeadGenPro V3, sociedad responsable de la plataforma SaaS V3 de inteligencia comercial y gestión de ventas.{" "}
      </p>
      <p className="text-white/80 mb-4 leading-relaxed">
        <strong>Cliente:</strong> El usuario u organización que acepta el presente contrato al suscribirse al plan {planData.name} ({planData.intervalLabel}).
      </p>
      <p className="text-white/80 mb-4 leading-relaxed">
        <strong>Dirección de contacto:</strong> Según configuración del workspace del cliente en LeadGenPro V3.
      </p>
      <p className="text-white/80 mb-4 leading-relaxed">
        <strong>Correo de contacto:</strong> Según registro del usuario en la plataforma.
      </p>
    </>
  ),
  section2: (locale: Locale, planData) => (
    <>
      <h2 className="text-xl font-semibold text-white mt-8 mb-4">
        {tSection(locale, "section2")}
      </h2>
      <p className="text-white/80 mb-4 leading-relaxed">
        LeadGenPro V3 concede al cliente un derecho limitado, no exclusivo e intransferible de acceso y uso de la plataforma durante el periodo de suscripción activo, sujeto a las condiciones del presente contrato.
      </p>
      <p className="text-white/80 mb-4 leading-relaxed">
        El servicio incluye las funcionalidades y capacidades específicamente incluidas en el plan de suscripción seleccionado ({planData.name}, {planData.intervalLabel}).
      </p>
      <p className="text-white/80 mb-4 leading-relaxed">
        LeadGenPro V3 es una plataforma de tecnología e inteligencia comercial diseñada para asistir actividades comerciales y de marketing. La plataforma puede incluir: descubrimiento de leads, gestión de prospectos, inteligencia comercial, investigación de prospectos, análisis asistido por IA, desarrollo de estrategias comerciales, creación de flujos de trabajo, gestión de campañas, comunicación de marketing, analíticas, estadísticas, inteligencia de mercados, calendario y funciones de productividad.
      </p>
      <p className="text-white/80 mb-4 leading-relaxed">
        Solo se listan las funcionalidades realmente incluidas en el plan seleccionado.
      </p>
    </>
  ),
  section3: (locale: Locale) => (
    <>
      <h2 className="text-xl font-semibold text-white mt-8 mb-4">
        {tSection(locale, "section3")}
      </h2>
      <p className="text-white/80 mb-4 leading-relaxed font-bold">
        SaaS V3 no vende bases de datos de clientes ni comercializa información de clientes. Vendemos tecnología, inteligencia empresarial y la experiencia profesional de venta, diseñada por vendedores para vendedores.
      </p>
      <p className="text-white/80 mb-4 leading-relaxed">
        El cliente paga por:
      </p>
      <ul className="list-disc list-inside text-white/80 mb-4 leading-relaxed">
        <li>Acceso al software.</li>
        <li>Capacidades disponibles de la plataforma.</li>
        <li>Herramientas de inteligencia comercial.</li>
        <li>Funcionalidad de flujo de trabajo y productividad.</li>
        <li>Servicios asistidos por IA.</li>
        <li>Recursos de suscripción incluidos.</li>
        <li>Infraestructura técnica y capacidades de servicio.</li>
      </ul>
      <p className="text-white/80 mb-4 leading-relaxed">
        El cliente no compra propiedad de bases de datos de terceros, algoritmos propietarios, la plataforma SaaS V3 ni la propiedad intelectual perteneciente a SaaS V3 u otros titulares de derechos.
      </p>
    </>
  ),
  section4: (locale: Locale, planData) => (
    <>
      <h2 className="text-xl font-semibold text-white mt-8 mb-4">
        {tSection(locale, "section4")}
      </h2>
      <p className="text-white/80 mb-4 leading-relaxed">
        <strong>Nombre del plan:</strong> {planData.name}
      </p>
      <p className="text-white/80 mb-4 leading-relaxed">
        <strong>Modalidad:</strong> {planData.intervalLabel}
      </p>
      <p className="text-white/80 mb-4 leading-relaxed">
        <strong>Precio de suscripción:</strong> {planData.monthlyPrice}
      </p>
      <p className="text-white/80 mb-4 leading-relaxed">
        <strong>Frecuencia de facturación:</strong> {planData.intervalLabel}
      </p>
      <p className="text-white/80 mb-4 leading-relaxed">
        <strong>Funcionalidad incluida:</strong>
      </p>
      <ul className="list-disc list-inside text-white/80 mb-4 leading-relaxed">
        {PLAN_INFO[planData.name.toLowerCase()]?.features.map((f, i) => (
          <li key={i}>{f}</li>
        ))}
      </ul>
      <p className="text-white/80 mb-4 leading-relaxed">
        La descripción debe coincidir con la configuración comercial real. El cliente no debe ser prometido con funcionalidades que no estén disponibles o excluidas del plan seleccionado.
      </p>
    </>
  ),
  section5: (locale: Locale, planData) => (
    <>
      <h2 className="text-xl font-semibold text-white mt-8 mb-4">
        {tSection(locale, "section5")}
      </h2>
      {planData.intervalLabel === "mensual" ? (
        <>
          <p className="text-white/80 mb-4 leading-relaxed">
            La suscripción opera con periodos de facturación mensuales.
          </p>
          <p className="text-white/80 mb-4 leading-relaxed">
            Se especifican:
          </p>
          <ul className="list-disc list-inside text-white/80 mb-4 leading-relaxed">
            <li>Fecha de inicio: efectiva al momento de la confirmación del pago.</li>
            <li>Periodo de facturación: mensual, renovado automáticamente.</li>
            <li>Fecha de renovación: el mismo día de cada mes subsiguiente.</li>
            <li>Condiciones de cancelación: el cliente puede cancelar en cualquier momento, con efecto al final del periodo de facturación en curso.</li>
            <li>Fecha efectiva de cancelación: último día del periodo de facturación pagado.</li>
            <li>Condiciones de acceso tras cancelación: el acceso a la plataforma permanece hasta el final del periodo pagado.</li>
          </ul>
        </>
      ) : (
        <>
          <p className="text-white/80 mb-4 leading-relaxed">
            La suscripción opera con un periodo contractual de doce meses, a menos que el producto configurado especifique otra duración.
          </p>
          <p className="text-white/80 mb-4 leading-relaxed">
            Se especifican:
          </p>
          <ul className="list-disc list-inside text-white/80 mb-4 leading-relaxed">
            <li>Fecha de inicio: efectiva al momento de la confirmación del pago.</li>
            <li>Fecha contractual de finalización: doce meses después de la fecha de inicio.</li>
            <li>Condiciones de facturación anual: cobro único anual por el importe total.</li>
            <li>Condiciones de renovación: renovación automática por periodos anuales, salvo cancelación previa.</li>
            <li>Plazos de cancelación y no renovación: el cliente debe notificar la no renovación con al menos 30 días de antelación al final del periodo contractual.</li>
            <li>Consecuencias de la cancelación antes del final del periodo contractual: no se reembolsarán importes pagados por periodos no consumidos, salvo que la ley aplicable disponga lo contrario.</li>
            <li>Condiciones de terminación anticipada: sujetas a la normativa aplicable y a las condiciones comerciales de LeadGenPro V3.</li>
          </ul>
          <p className="text-white/80 mb-4 leading-relaxed">
            La suscripción anual no se describe como cancelable mensualmente, salvo que así forme parte de la oferta comercial real.
          </p>
        </>
      )}
    </>
  ),
  section6: (locale: Locale, planData) => (
    <>
      <h2 className="text-xl font-semibold text-white mt-8 mb-4">
        {tSection(locale, "section6")}
      </h2>
      <p className="text-white/80 mb-4 leading-relaxed">
        Se explican:
      </p>
      <ul className="list-disc list-inside text-white/80 mb-4 leading-relaxed">
        <li>Precio de suscripción: {planData.monthlyPrice}</li>
        <li>Moneda aplicable: Euro (EUR)</li>
        <li>Frecuencia de facturación: {planData.intervalLabel}</li>
        <li>Métodos de pago: tarjeta de crédito/débito y SEPA / IBAN (bancos españoles y europeos)</li>
        <li>Impuestos aplicables: según normativa vigente en el territorio del cliente</li>
        <li>Facturación: recibo emitido tras cada cobro exitoso</li>
        <li>Pagos fallidos: intentos de reintento automático según configuración de Stripe</li>
        <li>Restricciones de servicio por pago: suspensión temporal del acceso tras impago persistente</li>
        <li>Cambios de precio: comunicados con antelación conforme a la ley aplicable</li>
        <li>Cargos de renovación: aplicados automáticamente en cada periodo de renovación</li>
      </ul>
      <p className="text-white/80 mb-4 leading-relaxed">
        Los cambios de precio se comunicarán con antelación de acuerdo con la ley aplicable y el contrato.
        No se inventan derechos de reembolso, tasas, penalizaciones o plazos de pago.
        Cualquier política de reembolso debe ser explícita, coherente con la ley de consumidores y comercial aplicable y la configuración real de facturación de SaaS V3.
      </p>
    </>
  ),
  section7: (locale: Locale, planData) => (
    <>
      <h2 className="text-xl font-semibold text-white mt-8 mb-4">
        {tSection(locale, "section7")}
      </h2>
      <p className="text-white/80 mb-4 leading-relaxed">
        Se explica cómo funcionan los créditos en el plan seleccionado:
      </p>
      <ul className="list-disc list-inside text-white/80 mb-4 leading-relaxed">
        <li>Créditos incluidos: {planData.credits} créditos iniciales</li>
        <li>Créditos diarios: {planData.dailyCredits} créditos acumulables diariamente</li>
        <li>Actividades que consumen créditos: generación de leads cualificados</li>
        <li>Reglas de consumo de créditos: 1 crédito por lead válido entregado</li>
        <li>Compras de créditos adicionales: disponibles según configuración comercial</li>
        <li>Expiración de créditos: los créditos no expiran mientras la suscripción esté activa</li>
        <li>Disponibilidad de créditos: consultable en el panel de créditos del workspace</li>
        <li>Restricciones de uso: los créditos solo pueden usarse para generar leads dentro de la plataforma</li>
        <li>Tratamiento de créditos no utilizados tras cancelación o renovación: los créditos acumulados permanecen disponibles durante el periodo de suscripción activo</li>
      </ul>
      <p className="text-white/80 mb-4 leading-relaxed">
        Los créditos no deben confundirse con saldos monetarios a menos que estén explícitamente diseñados y tratados legalmente como tales.
        No se crean condiciones automáticas de expiración o pérdida de créditos a menos que estén configuradas y reveladas.
      </p>
    </>
  ),
  section8: (locale: Locale) => (
    <>
      <h2 className="text-xl font-semibold text-white mt-8 mb-4">
        {tSection(locale, "section8")}
      </h2>
      <p className="text-white/80 mb-4 leading-relaxed">
        Esta sección es fundamental y debe ser particularmente clara.
      </p>
      <p className="text-white/80 mb-4 leading-relaxed">
        Se explica que la información del cliente, la información comercial y los datos subidos o generados a través del uso de SaaS V3 por parte del cliente no son vendidos por SaaS V3 a terceros.
      </p>
      <p className="text-white/80 mb-4 leading-relaxed">
        SaaS V3 no opera como intermediario comercial de bases de datos.
      </p>
      <p className="text-white/80 mb-4 leading-relaxed">
        Los datos del cliente no se venden, alquilan, licencian ni se comercializan de otra forma como producto de datos independiente.
      </p>
      <p className="text-white/80 mb-4 leading-relaxed">
        Se aclara la distinción entre:
      </p>
      <ul className="list-disc list-inside text-white/80 mb-4 leading-relaxed">
        <li><strong>A. Datos proporcionados por el cliente:</strong> Información suministrada, subida o conectada por el cliente.</li>
        <li><strong>B. Datos generados por el cliente:</strong> Informes, análisis, registros de prospectos, notas comerciales, información de campaña y otros resultados creados a través del uso autorizado de la plataforma.</li>
        <li><strong>C. Datos operativos generados por la plataforma:</strong> Información técnica necesaria para operar, proteger, mantener y mejorar el servicio, sujeta a los requisitos de privacidad aplicables.</li>
        <li><strong>D. Información de terceros:</strong> Información obtenida de fuentes públicas, integraciones autorizadas, proveedores con licencia u otras fuentes legalmente permitidas.</li>
      </ul>
      <p className="text-white/80 mb-4 leading-relaxed">
        El tratamiento contractual de cada categoría debe respetar los derechos de las partes relevantes.
        El acuerdo no debe reclamar propiedad de información de terceros meramente porque se muestre o procese a través de SaaS V3.
      </p>
      <p className="text-white/80 mb-4 leading-relaxed">
        Cuando corresponda, el cliente retiene sus derechos sobre la información comercial enviada y generada por el cliente.
        SaaS V3 recibe únicamente los derechos limitados necesarios para alojar, procesar, mostrar, asegurar y proporcionar el servicio contratado.
      </p>
    </>
  ),
  section9: (locale: Locale) => (
    <>
      <h2 className="text-xl font-semibold text-white mt-8 mb-4">
        {tSection(locale, "section9")}
      </h2>
      <p className="text-white/80 mb-4 leading-relaxed font-bold">
        SaaS V3 no vende, alquila ni comercializa datos de clientes. El propósito de recopilar y procesar la información es proporcionar el servicio contratado, mantener la plataforma, proteger su infraestructura y cumplir con obligaciones legales legítimas.
      </p>
      <p className="text-white/80 mb-4 leading-relaxed">
        SaaS V3 no debe usar datos de clientes para fines comerciales no relacionados sin una base legal apropiada y, cuando sea requerido, la autorización del cliente.
      </p>
      <p className="text-white/80 mb-4 leading-relaxed">
        El acuerdo debe explicar:
      </p>
      <ul className="list-disc list-inside text-white/80 mb-4 leading-relaxed">
        <li>Propósitos del procesamiento de datos.</li>
        <li>Base legal aplicable.</li>
        <li>Categorías de datos relevantes.</li>
        <li>Proveedores de servicios y subprocesadores autorizados.</li>
        <li>Medidas de seguridad.</li>
        <li>Reglas de retención.</li>
        <li>Transferencias internacionales de datos, cuando corresponda.</li>
        <li>Derechos del cliente.</li>
        <li>Derechos del titular de los datos.</li>
        <li>Canales de contacto para solicitudes de privacidad.</li>
      </ul>
      <p className="text-white/80 mb-4 leading-relaxed">
        Cuando SaaS V3 actúe como responsable del tratamiento, el correspondiente Acuerdo de Tratamiento de Datos debe estar disponible.
        Cuando SaaS V3 actúe como responsable independiente del tratamiento, sus propias actividades de tratamiento deben explicarse en la Política de Privacidad.
        No se deben confundir los roles de responsable y encargado.
      </p>
    </>
  ),
  section10: (locale: Locale) => (
    <>
      <h2 className="text-xl font-semibold text-white mt-8 mb-4">
        {tSection(locale, "section10")}
      </h2>
      <p className="text-white/80 mb-4 leading-relaxed">
        SaaS V3 debe utilizar información obtenida por medios lícitos y autorizados.
      </p>
      <p className="text-white/80 mb-4 leading-relaxed">
        Las fuentes potenciales pueden incluir:
      </p>
      <ul className="list-disc list-inside text-white/80 mb-4 leading-relaxed">
        <li>Información empresarial de acceso público.</li>
        <li>Sitios web oficiales de empresas.</li>
        <li>Registros corporativos públicos.</li>
        <li>Publicaciones oficiales.</li>
        <li>Información profesional de acceso público.</li>
        <li>Bases de datos de terceros autorizadas.</li>
        <li>Proveedores de información con licencia.</li>
        <li>Integraciones autorizadas por el cliente.</li>
        <li>Otras fuentes legalmente permitidas.</li>
      </ul>
      <p className="text-white/80 mb-4 leading-relaxed">
        El hecho de que la información sea de acceso público no autoriza automáticamente toda forma de recopilación, almacenamiento, perfilado, reutilización o comunicación comercial.
      </p>
      <p className="text-white/80 mb-4 leading-relaxed">
        SaaS V3 debe aplicar los requisitos legales relevantes a cada origen de datos y actividad de tratamiento.
      </p>
      <p className="text-white/80 mb-4 leading-relaxed">
        El cliente también debe utilizar la información obtenida a través de SaaS V3 de manera lícita.
        El cliente es responsable de asegurar que sus actividades de prospección, marketing, comunicaciones y ventas cumplan con la legislación aplicable.
      </p>
      <p className="text-white/80 mb-4 leading-relaxed">
        La plataforma no debe usarse para:
      </p>
      <ul className="list-disc list-inside text-white/80 mb-4 leading-relaxed">
        <li>Obtener información mediante acceso no autorizado.</li>
        <li>Eludir restricciones de acceso.</li>
        <li>Suplantar a personas o empresas.</li>
        <li>Recopilar información personal prohibida.</li>
        <li>Violar derechos de propiedad intelectual de terceros.</li>
        <li>Realizar marketing ilícito.</li>
        <li>Eludir requisitos de consentimiento o exclusión voluntaria.</li>
        <li>Violar la legislación aplicable de privacidad y protección de datos.</li>
      </ul>
    </>
  ),
  section11: (locale: Locale) => (
    <>
      <h2 className="text-xl font-semibold text-white mt-8 mb-4">
        {tSection(locale, "section11")}
      </h2>
      <p className="text-white/80 mb-4 leading-relaxed font-bold">
        SaaS V3 mantiene los datos del cliente y la información generada a través del servicio de acuerdo con sus políticas de retención, obligaciones contractuales y requisitos legales aplicables.
      </p>
      <p className="text-white/80 mb-4 leading-relaxed">
        Los datos no se venden ni se eliminan arbitrariamente.
      </p>
      <p className="text-white/80 mb-4 leading-relaxed">
        Durante una suscripción activa, el cliente debe poder acceder a la información asociada con su cuenta, sujeta al plan seleccionado y a las condiciones técnicas aplicables.
      </p>
      <p className="text-white/80 mb-4 leading-relaxed">
        El acuerdo debe especificar:
      </p>
      <ul className="list-disc list-inside text-white/80 mb-4 leading-relaxed">
        <li>Retención de datos durante la suscripción.</li>
        <li>Disponibilidad de datos.</li>
        <li>Políticas de copia de seguridad.</li>
        <li>Procedimientos de recuperación.</li>
        <li>Capacidades de exportación.</li>
        <li>Consecuencias de la cancelación.</li>
        <li>Periodo de retención posterior a la terminación.</li>
        <li>Procedimientos de eliminación.</li>
        <li>Excepciones de retención legal.</li>
      </ul>
      <p className="text-white/80 mb-4 leading-relaxed">
        No se promete almacenamiento perpetuo ni retención indefinida a menos que SaaS V3 lo haya establecido expresamente y pueda garantizar dicho servicio.
      </p>
      <p className="text-white/80 mb-4 leading-relaxed">
        Al cliente se le debe dar una oportunidad razonable para exportar datos elegibles antes de la eliminación permanente, sujeta a la ley aplicable y a las políticas documentadas de retención.
      </p>
    </>
  ),
  section12: (locale: Locale) => (
    <>
      <h2 className="text-xl font-semibold text-white mt-8 mb-4">
        {tSection(locale, "section12")}
      </h2>
      <p className="text-white/80 mb-4 leading-relaxed font-bold">
        SaaS V3 mantiene y protege la información generada y almacenada a través de su plataforma de acuerdo con sus obligaciones contractuales y legales. Cuando sea legalmente apropiado, dicha información puede ponerse a disposición del cliente o entregarse a una parte autorizada bajo las condiciones aplicables.
      </p>
      <p className="text-white/80 mb-4 leading-relaxed">
        Se explica la distinción entre:
      </p>
      <ul className="list-disc list-inside text-white/80 mb-4 leading-relaxed">
        <li><strong>Exportación de datos del cliente:</strong> El cliente puede solicitar o realizar una exportación de información elegible asociada con su organización, sujeta a: verificación de identidad, autorización de la organización, permisos aplicables, disponibilidad técnica, condiciones contractuales, derechos de terceros y requisitos de protección de datos.</li>
        <li><strong>Divulgación legalmente requerida:</strong> SaaS V3 puede revelar o proporcionar información cuando lo requiera una obligación legal válida, una orden judicial, una autoridad competente u otro requisito legalmente reconocido. Dicha divulgación debe limitarse a lo que sea legalmente requerido. Cuando lo permita la ley, SaaS V3 debe informar al cliente afectado de la solicitud.</li>
        <li><strong>Solicitudes de terceros:</strong> SaaS V3 no debe entregar información del cliente a terceros no autorizados simplemente porque lo soliciten. Todas las solicitudes de divulgación deben ser evaluadas y documentadas.</li>
      </ul>
    </>
  ),
  section13: (locale: Locale) => (
    <>
      <h2 className="text-xl font-semibold text-white mt-8 mb-4">
        {tSection(locale, "section13")}
      </h2>
      <p className="text-white/80 mb-4 leading-relaxed">
        Se explica que SaaS V3 puede usar inteligencia artificial para asistir con:
      </p>
      <ul className="list-disc list-inside text-white/80 mb-4 leading-relaxed">
        <li>Investigación.</li>
        <li>Análisis de prospectos.</li>
        <li>Inteligencia comercial.</li>
        <li>Clasificación de datos.</li>
        <li>Generación de contenido.</li>
        <li>Recomendaciones comerciales.</li>
        <li>Asistencia en flujos de trabajo.</li>
        <li>Soporte de marketing.</li>
        <li>Analíticas e interpretación.</li>
      </ul>
      <p className="text-white/80 mb-4 leading-relaxed">
        Se aclara que los resultados generados por IA pueden contener inexactitudes, información incompleta o interpretaciones que requieren verificación humana.
      </p>
      <p className="text-white/80 mb-4 leading-relaxed">
        El cliente sigue siendo responsable de revisar y aprobar decisiones comerciales relevantes y comunicaciones externas.
      </p>
      <p className="text-white/80 mb-4 leading-relaxed">
        Se explica qué proveedores de IA o subprocesadores pueden procesar datos, cuando corresponda, y se proporciona información apropiada sobre sus condiciones de procesamiento.
      </p>
      <p className="text-white/80 mb-4 leading-relaxed">
        Los datos del cliente no se usarán para entrenar modelos externos o de propósito general de formas inconsistentes con los compromisos de privacidad aplicables, los términos contractuales y la base legal.
      </p>
    </>
  ),
  section14: (locale: Locale) => (
    <>
      <h2 className="text-xl font-semibold text-white mt-8 mb-4">
        {tSection(locale, "section14")}
      </h2>
      <p className="text-white/80 mb-4 leading-relaxed">
        Se explica que SaaS V3 puede conectarse a servicios de terceros, incluyendo:
      </p>
      <ul className="list-disc list-inside text-white/80 mb-4 leading-relaxed">
        <li>Infraestructura en la nube.</li>
        <li>Proveedores de IA.</li>
        <li>Servicios de correo electrónico.</li>
        <li>Redes sociales.</li>
        <li>Plataformas de mensajería.</li>
        <li>Almacenamiento de medios.</li>
        <li>Servicios de analítica.</li>
        <li>Proveedores de pagos.</li>
        <td>Otras integraciones autorizadas.</td>
      </ul>
      <p className="text-white/80 mb-4 leading-relaxed">
        Tales servicios pueden tener sus propias condiciones, límites de disponibilidad y políticas de privacidad.
      </p>
      <p className="text-white/80 mb-4 leading-relaxed">
        SaaS V3 debe identificar subprocesadores e integraciones relevantes a través de su documentación aplicable.
      </p>
      <p className="text-white/80 mb-4 leading-relaxed">
        El cliente es responsable de otorgar los permisos apropiados para las integraciones conectadas a su organización.
      </p>
    </>
  ),
  section15: (locale: Locale) => (
    <>
      <h2 className="text-xl font-semibold text-white mt-8 mb-4">
        {tSection(locale, "section15")}
      </h2>
      <p className="text-white/80 mb-4 leading-relaxed">
        Se describen las condiciones de soporte y disponibilidad correspondientes al plan seleccionado.
      </p>
      <p className="text-white/80 mb-4 leading-relaxed">
        Se especifican:
      </p>
      <ul className="list-disc list-inside text-white/80 mb-4 leading-relaxed">
        <li>Canales de soporte disponibles.</li>
        <li>Horario de soporte.</li>
        <li>Compromisos de respuesta aplicables.</li>
        <li>Procedimientos de mantenimiento.</li>
        <li>Notificaciones de mantenimiento planificado.</li>
        <li>Compromisos de disponibilidad del servicio, si los hubiera.</li>
        <li>Comunicación de incidentes.</li>
      </ul>
      <p className="text-white/80 mb-4 leading-relaxed">
        No se inventan garantías de disponibilidad ni tiempos de respuesta.
        Si existe un SLA formal, se enlaza y se incorpora la versión aplicable.
      </p>
    </>
  ),
  section16: (locale: Locale) => (
    <>
      <h2 className="text-xl font-semibold text-white mt-8 mb-4">
        {tSection(locale, "section16")}
      </h2>
      <p className="text-white/80 mb-4 leading-relaxed">
        El cliente acepta:
      </p>
      <ul className="list-disc list-inside text-white/80 mb-4 leading-relaxed">
        <li>Proporcionar información de cuenta precisa.</li>
        <li>Proteger las credenciales de la cuenta.</li>
        <li>Gestionar usuarios autorizados.</li>
        <li>Utilizar el servicio de manera lícita.</li>
        <li>Respetar derechos de terceros.</li>
        <li>Mantener permisos apropiados.</li>
        <li>Respetar requisitos de privacidad y marketing.</li>
        <li>Gestionar el consentimiento de comunicación y las exclusiones voluntarias.</li>
        <li>Revisar los resultados generados por IA.</li>
        <li>Evitar el uso prohibido o abusivo de la plataforma.</li>
        <li>Pagar las tarifas de suscripción aplicables.</li>
        <li>Notificar a SaaS V3 de incidentes de seguridad relevantes.</li>
      </ul>
    </>
  ),
  section17: (locale: Locale) => (
    <>
      <h2 className="text-xl font-semibold text-white mt-8 mb-4">
        {tSection(locale, "section17")}
      </h2>
      <p className="text-white/80 mb-4 leading-relaxed">
        Se explica que SaaS V3 y sus licenciantes retienen los derechos sobre:
      </p>
      <ul className="list-disc list-inside text-white/80 mb-4 leading-relaxed">
        <li>Software.</li>
        <li>Código fuente.</li>
        <li>Arquitectura de la plataforma.</li>
        <li>Tecnología propietaria.</li>
        <li>Algoritmos.</li>
        <li>Interfaces y sistemas de diseño.</li>
        <li>Marcas registradas.</li>
        <li>Documentación.</li>
        <li>Metodologías propietarias.</li>
        <li>Otros materiales protegidos.</li>
      </ul>
      <p className="text-white/80 mb-4 leading-relaxed">
        La suscripción no transfiere la propiedad de estos elementos.
      </p>
      <p className="text-white/80 mb-4 leading-relaxed">
        El cliente retiene los derechos aplicables sobre su propio contenido enviado e información comercial.
      </p>
      <p className="text-white/80 mb-4 leading-relaxed">
        Cualquier licencia concedida a SaaS V3 para procesar el contenido del cliente debe limitarse a lo necesario para proporcionar y proteger el servicio.
      </p>
    </>
  ),
  section18: (locale: Locale) => (
    <>
      <h2 className="text-xl font-semibold text-white mt-8 mb-4">
        {tSection(locale, "section18")}
      </h2>
      <p className="text-white/80 mb-4 leading-relaxed">
        Se describen las circunstancias bajo las cuales el servicio puede ser suspendido o terminado, incluyendo:
      </p>
      <ul className="list-disc list-inside text-white/80 mb-4 leading-relaxed">
        <li>Impago.</li>
        <li>Amenazas de seguridad.</li>
        <li>Uso ilegal.</li>
        <li>Incumplimiento material de obligaciones contractuales.</li>
        <li>Acceso no autorizado.</li>
        <li>Abuso de la plataforma.</li>
        <li>Requisitos legales.</li>
        <li>Expiración o cancelación de la suscripción.</li>
      </ul>
      <p className="text-white/80 mb-4 leading-relaxed">
        Cuando corresponda, se proporciona notificación y una oportunidad para subsanar el incumplimiento.
      </p>
      <p className="text-white/80 mb-4 leading-relaxed">
        Se explican las consecuencias de la suspensión o terminación, incluido el acceso a datos, exportación, retención y eliminación.
      </p>
    </>
  ),
  section19: (locale: Locale) => (
    <>
      <h2 className="text-xl font-semibold text-white mt-8 mb-4">
        {tSection(locale, "section19")}
      </h2>
      <p className="text-white/80 mb-4 leading-relaxed">
        Se explica claramente que SaaS V3 proporciona herramientas tecnológicas y asistencia de inteligencia.
        La plataforma no garantiza:
      </p>
      <ul className="list-disc list-inside text-white/80 mb-4 leading-relaxed">
        <li>Un número específico de ventas.</li>
        <li>Una tasa de conversión específica.</li>
        <li>Un resultado comercial garantizado.</li>
        <li>La precisión de toda la información de terceros.</li>
        <li>El éxito de cada recomendación de IA.</li>
        <li>La disponibilidad de servicios de terceros más allá del control de SaaS V3.</li>
      </ul>
      <p className="text-white/80 mb-4 leading-relaxed">
        Cualquier limitación de responsabilidad debe ser redactada de acuerdo con la ley aplicable y no debe excluir derechos o responsabilidades que no puedan excluirse legalmente.
      </p>
    </>
  ),
  section20: (locale: Locale) => (
    <>
      <h2 className="text-xl font-semibold text-white mt-8 mb-4">
        {tSection(locale, "section20")}
      </h2>
      <p className="text-white/80 mb-4 leading-relaxed">
        Se explica cómo SaaS V3 puede actualizar su software, funcionalidades, medidas de seguridad y servicios.
      </p>
      <p className="text-white/80 mb-4 leading-relaxed">
        Los cambios materiales del contrato deben comunicarse adecuadamente.
      </p>
      <p className="text-white/80 mb-4 leading-relaxed">
        Cuando lo requiera la ley, se debe obtener la aceptación del cliente.
      </p>
      <p className="text-white/80 mb-4 leading-relaxed">
        El cliente debe poder consultar la versión histórica aplicable del acuerdo.
      </p>
    </>
  ),
  section21: (locale: Locale, planData) => (
    <>
      <h2 className="text-xl font-semibold text-white mt-8 mb-4">
        {tSection(locale, "section21")}
      </h2>
      <p className="text-white/80 mb-4 leading-relaxed">
        Se describen las condiciones de cancelación y renovación de la suscripción, sujetas al plan y modalidad seleccionados ({planData.name}, {planData.intervalLabel}).
      </p>
      {planData.intervalLabel === "mensual" ? (
        <>
          <p className="text-white/80 mb-4 leading-relaxed">
            Renovación mensual automática salvo cancelación previa.
            El cliente puede cancelar en cualquier momento con efecto al final del periodo de facturación en curso.
          </p>
        </>
      ) : (
        <>
          <p className="text-white/80 mb-4 leading-relaxed">
            Renovación anual automática salvo notificación de no renovación con al menos 30 días de antelación.
            La cancelación antes del final del periodo contractual no genera reembolso de periodos no consumidos, salvo que la ley aplicable disponga lo contrario.
          </p>
        </>
      )}
    </>
  ),
};

function tSection(locale: Locale, key: string): string {
  const labels: Record<string, Record<string, string>> = {
    es: {
      section1: "1. Identificación de las Partes",
      section2: "2. Propósito del Acuerdo",
      section3: "3. Filosofía Comercial de SaaS V3",
      section4: "4. Descripción del Plan Seleccionado",
      section5: "5. Duración de la Suscripción",
      section6: "6. Facturación y Pagos",
      section7: "7. Créditos y Uso",
      section8: "8. Datos del Cliente y Propiedad de los Datos",
      section9: "9. Protección de Datos y No Comercialización",
      section10: "10. Fuentes Legales y Uso Lícito de Datos",
      section11: "11. Retención y Disponibilidad de Datos",
      section12: "12. Exportación de Datos y Divulgación Legal",
      section13: "13. Inteligencia Artificial",
      section14: "14. Servicios de Terceros e Integraciones",
      section15: "15. Disponibilidad del Servicio y Soporte",
      section16: "16. Responsabilidades del Cliente",
      section17: "17. Propiedad Intelectual",
      section18: "18. Suspensión y Terminación",
      section19: "19. Limitaciones y Responsabilidad",
      section20: "20. Cambios al Servicio y al Contrato",
      section21: "21. Cancelación y Renovación",
    },
    en: {
      section1: "1. Identification of the Parties",
      section2: "2. Purpose of the Agreement",
      section3: "3. SaaS V3 Commercial Philosophy",
      section4: "4. Description of the Selected Plan",
      section5: "5. Subscription Duration",
      section6: "6. Billing and Payments",
      section7: "7. Credits and Usage",
      section8: "8. Customer Data and Data Ownership",
      section9: "9. Data Protection and Non-Commercialization",
      section10: "10. Legal Sources and Lawful Data Use",
      section11: "11. Data Retention and Availability",
      section12: "12. Data Export and Legal Disclosure",
      section13: "13. Artificial Intelligence",
      section14: "14. Third-Party Services and Integrations",
      section15: "15. Service Availability and Support",
      section16: "16. Customer Responsibilities",
      section17: "17. Intellectual Property",
      section18: "18. Suspension and Termination",
      section19: "19. Limitations and Responsibility",
      section20: "20. Changes to the Service and Contract",
      section21: "21. Cancellation and Renewal",
    },
    it: {
      section1: "1. Identificazione delle Parti",
      section2: "2. Scopo dell'Accordo",
      section3: "3. Filosofia Commerciale di SaaS V3",
      section4: "4. Descrizione del Piano Selezionato",
      section5: "5. Durata dell'Abbonamento",
      section6: "6. Fatturazione e Pagamenti",
      section7: "7. Crediti e Uso",
      section8: "8. Dati del Cliente e Proprietà dei Dati",
      section9: "9. Protezione dei Dati e Non Commercializzazione",
      section10: "10. Fonti Legali e Uso Leco dei Dati",
      section11: "11. Ritenzione e Disponibilità dei Dati",
      section12: "12. Esportazione dei Dati e Divulgazione Legale",
      section13: "13. Intelligenza Artificiale",
      section14: "14. Servizi di Terzi e Integrazioni",
      section15: "15. Disponibilità del Servizio e Supporto",
      section16: "16. Responsabilità del Cliente",
      section17: "17. Proprietà Intellettuale",
      section18: "18. Sospensione e Terminazione",
      section19: "19. Limitazioni e Responsabilità",
      section20: "20. Modifiche al Servizio e al Contratto",
      section21: "21. Cancellazione e Rinnovo",
    },
  };
  return labels[locale]?.[key] ?? key;
}

export default async function ContractPage({
  params,
}: ContractPageProps) {
  const { locale, plan, interval } = await params;

  const dictionary = await getDictionary(locale as Locale);
  const t = dictionary?.serviceAgreement ?? {};

  const planData = getPlanData(plan, interval);

  const validPlans = ["free", "pro", "premium"];
  const validIntervals = ["month", "quarter", "year"];

  if (!validPlans.includes(plan) || !validIntervals.includes(interval)) {
    notFound();
  }

  return (
    <AuthLayout locale={locale}>
      <div className="max-w-4xl mx-auto py-12 px-4 text-white">
        {/* Header */}
        <div className="mb-8 border-b border-white/10 pb-6">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-8 h-8 rounded bg-[#6000FC] flex items-center justify-center text-white text-sm font-bold">
              LG
            </div>
            <span className="text-sm font-medium text-zinc-400">LeadGenPro V3</span>
          </div>

          <h1 className="text-2xl font-bold text-white mb-2">
            {t?.planMonthly?.replace("{planName}", planData.name) ??
            planData.fullName}
          </h1>

          <div className="flex flex-wrap gap-4 text-sm text-zinc-400">
            <span>
              {t?.contractVersion}: {CONTRACT_VERSION}
            </span>
            <span>
              {t?.effectiveDate}: {EFFECTIVE_DATE}
            </span>
            <span>
              {t?.language}: {locale.toUpperCase()}
            </span>
          </div>
        </div>

        {/* Contract Navigation */}
        <nav className="mb-8 hidden md:flex gap-2 border-b border-white/10 pb-2">
          {["section1", "section2", "section3", "section4", "section5", "section6", "section7", "section8", "section9", "section10", "section11", "section12", "section13", "section14", "section15", "section16", "section17", "section18", "section19", "section20", "section21"].map((key) => (
            <a
              key={key}
              href={`#${key}`}
              className="text-xs text-zinc-500 hover:text-white hover:bg-white/[0.03] px-3 py-1.5 rounded-md transition-colors"
            >
              {tSection(locale as Locale, key)}
            </a>
          ))}
        </nav>

        {/* Contract Content */}
        <div className="space-y-2" id="contract-content">
          {Object.keys(CONTRACT_CONTENT).map((key) => (
            <section
              key={key}
              id={key}
              className="mb-10 border-b border-white/5 pb-8 last:mb-0 last:border-0 last:pb-0"
            >
              {CONTRACT_CONTENT[key](locale as Locale, planData)}
            </section>
          ))}
        </div>

        {/* Acceptance Section */}
        <div className="mt-12 border-t border-white/10 pt-8">
          <ContractAcceptance
            plan={plan}
            interval={interval}
            contractVersion={CONTRACT_VERSION}
            contractLanguage={locale}
            planData={{
              name: planData.name,
              intervalLabel: planData.intervalLabel,
            }}
            dictionary={t}
          />
        </div>
      </div>
    </AuthLayout>
  );
}
