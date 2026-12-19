import type {
  LeadDiscoveryProvider,
} from "./lead-discovery.provider";

import type {
  LeadDiscoveryInput,
} from "../types/lead-discovery.types";

import type {
  DiscoveredLeadDTO,
} from "../dto/discovered-lead.dto";


const COMPANY_NAMES = [
  "Grupo Restauración Madrid",
  "Restaurante Central",
  "Sabores Urbanos",
  "Gastro Experience",
  "Cocina Premium",
  "Madrid Food House",
];


const QUALIFICATIONS = [
  "Alta oportunidad",
  "Oportunidad",
  "Por revisar",
  "Baja",
];


function generateCompanyName(
  niche: string,
  index: number
): string {

  return (
    COMPANY_NAMES[
      index % COMPANY_NAMES.length
    ] +
    " " +
    niche
  );

}


function generateName(
  index: number
): string {

  return `Contacto Comercial ${index + 1}`;

}


function generateWebsite(
  index: number
): string {

  return `https://www.empresa${index}.com`;

}


function generateEmail(
  index: number
): string {

  return `contacto${index}@empresa.com`;

}


function generatePhone(
  index: number
): string {

  return `+34 600 000 ${String(index).padStart(3, "0")}`;

}


function selectQualification(
  index: number
): string {

  return QUALIFICATIONS[index % QUALIFICATIONS.length];

}


export class MockLeadDiscoveryProvider
  implements LeadDiscoveryProvider
{

  async discover(
    input: LeadDiscoveryInput
  ): Promise<DiscoveredLeadDTO[]> {

    const quantity =
      input.limit ?? 10;


    return Array.from(
      {
        length: quantity,
      },
      (_, index) => ({

        source:
          "mock" as const,

        externalId:
          `mock-${index + 1}`,

        companyName:
          generateCompanyName(
            input.niche,
            index
          ),

        category:
          input.niche,

        location:
          input.location,

        website:
          generateWebsite(index),

        email:
          generateEmail(index),

        phone:
          generatePhone(index),

        name:
          generateName(index),

        qualification:
          selectQualification(index),

        simulated:
          true,

      })
    );

  }

}
