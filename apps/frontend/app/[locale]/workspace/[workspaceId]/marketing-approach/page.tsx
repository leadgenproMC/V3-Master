import { getServerContext } from "@/core/context/server-context";
import { getDictionary } from "@/core/i18n/get-dictionary";
import MarketingApproachClient from "@/features/marketing-approach/components/MarketingApproachClient";

interface MarketingApproachPageProps {
  params: Promise<{
    locale: string;
    workspaceId: string;
  }>;
}

export default async function MarketingApproachPage({
  params,
}: MarketingApproachPageProps) {
  const { locale, workspaceId } = await params;

  const serverContext = await getServerContext(workspaceId);
  const authenticatedWorkspaceId = serverContext.workspaceId;

  const dictionary = await getDictionary(
    locale as "es" | "en" | "it"
  );

  return (
    <main className="flex h-full min-h-0 w-full min-w-0 flex-1 flex-col text-white max-lg:h-auto max-lg:min-h-0 max-lg:flex-none">
      <MarketingApproachClient
        workspaceId={authenticatedWorkspaceId}
        locale={locale}
        dictionary={
          dictionary.marketingApproach ?? {
            title: "Marketing Approach",
            subtitle: "Define la estrategia comercial y de marketing para tu negocio.",
            blueprint: "Marketing Strategy Blueprint",
            blueprintDesc:
              "Documento estratégico estructurado con todas las secciones de tu plan de marketing y ventas.",
            capabilities: "Capacidades de Estrategia",
            capabilitiesDesc:
              "Selecciona una capacidad para definir su contenido en el blueprint estratégico.",
            editor: "Editor de Sección",
            editorDesc:
              "Edita el contenido de cada sección del Marketing Strategy Blueprint.",
            noCapability: "Sin capacidad seleccionada",
            noCapabilityDesc:
              "Selecciona una capacidad de estrategia para comenzar a editar.",
            save: "Guardar",
            saving: "Guardando...",
            viewStrategies: "Ver estrategias",
            closeEditor: "Cerrar editor",
            resizeEditor: "Redimensionar editor",
            resizeCapabilities: "Redimensionar capacidades",
            aiAssistant: "Asistente IA",
            aiPlaceholder: "Pregunta sobre tu estrategia de marketing...",
            aiEmptyMessage:
              "Pregunta a la IA sobre tu estrategia. Usará el blueprint y la sección seleccionada como contexto.",
            aiSending: "La IA está respondiendo...",
            aiSend: "Enviar mensaje",
            aiClose: "Cerrar asistente IA",
            resizeAi: "Redimensionar asistente IA",
            strategyType: "Tipo de Estrategia",
            selectType: "Selecciona el tipo de estrategia comercial.",
            status: {
              completed: "Completado",
              draft: "Borrador",
            },
            placeholderSectionContent:
              "Escribe el contenido de esta sección estratégica...",
          }
        }
      />
    </main>
  );
}
