"use client";

import { ShieldAlert } from "lucide-react";

import {
  SectionHeading,
  SourceTag,
} from "../base";

export function AIExecutiveAssessmentSection({
  profileData,
  dictionary,
}: {
  profileData: any;
  dictionary: any;
}) {
  const assessment = profileData.aiExecutiveAssessment;

  return (
    <section className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">
      <div className="p-5 sm:p-6">
        <SectionHeading
          title={dictionary.executiveAssessment}
          description="Evaluación ejecutiva de la IA sobre este prospecto."
          icon={<ShieldAlert size={18} strokeWidth={1.7} />}
        />
        <div className="mt-4 space-y-4 text-sm">
          {assessment.estadoActual && (
            <div className="flex flex-col gap-2">
              <p className="text-xs font-medium uppercase tracking-wide text-white/35">
                Estado actual
              </p>
              <p className="text-sm text-white/65 leading-snug">{assessment.estadoActual}</p>
            </div>
          )}
          {assessment.cambiosSenalesRecientes && (
            <div className="flex flex-col gap-2">
              <p className="text-xs font-medium uppercase tracking-wide text-white/35">
                Cambios y señales recientes
              </p>
              <p className="text-sm text-white/65 leading-snug">{assessment.cambiosSenalesRecientes}</p>
            </div>
          )}
          {assessment.personasClaveContactar && (
            <div className="flex flex-col gap-2">
              <p className="text-xs font-medium uppercase tracking-wide text-white/35">
                Personas clave para contactar
              </p>
              <p className="text-sm text-white/65 leading-snug">{assessment.personasClaveContactar}</p>
            </div>
          )}
          {assessment.necesidadesDetectadas && (
            <div className="flex flex-col gap-2">
              <p className="text-xs font-medium uppercase tracking-wide text-white/35">
                Necesidades detectadas
              </p>
              <p className="text-sm text-white/65 leading-snug">{assessment.necesidadesDetectadas}</p>
            </div>
          )}
          {assessment.oportunidadesComerciales && (
            <div className="flex flex-col gap-2">
              <p className="text-xs font-medium uppercase tracking-wide text-white/35">
                Oportunidades comerciales
              </p>
              <p className="text-sm text-white/65 leading-snug">{assessment.oportunidadesComerciales}</p>
            </div>
          )}
          {assessment.riesgosObjeciones && (
            <div className="flex flex-col gap-2">
              <p className="text-xs font-medium uppercase tracking-wide text-white/35">
                Riesgos y objeciones previsibles
              </p>
              <p className="text-sm text-white/65 leading-snug">{assessment.riesgosObjeciones}</p>
            </div>
          )}
          {assessment.recomendacionSiguientePaso && (
            <div className="flex flex-col gap-2">
              <p className="text-xs font-medium uppercase tracking-wide text-white/35">
                Recomendación de siguiente paso
              </p>
              <p className="text-sm text-white/65 leading-snug">{assessment.recomendacionSiguientePaso}</p>
            </div>
          )}
        </div>
        {assessment.fuente && (
          <div className="mt-4 pt-4 border-t border-white/10">
            <SourceTag source={assessment.fuente.source} date={assessment.fuente.date} />
          </div>
        )}
      </div>
    </section>
  );
}
