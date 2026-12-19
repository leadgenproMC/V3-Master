import type {
  LeadDiscoveryProvider,
} from "./lead-discovery.provider";

import type {
  LeadDiscoveryInput,
} from "../types/lead-discovery.types";

import type {
  DiscoveredLeadDTO,
} from "../dto/discovered-lead.dto";


interface GooglePlace {

  id?: string;

  displayName?: {
    text?: string;
  };

  formattedAddress?: string;

  websiteUri?: string;

  nationalPhoneNumber?: string;

  internationalPhoneNumber?: string;

  primaryTypeDisplayName?: {
    text?: string;
  };

}


interface GooglePlacesResponse {

  places?: GooglePlace[];

}


const GOOGLE_PLACES_SEARCH_URL =
  "https://places.googleapis.com/v1/places:searchText";


const GOOGLE_FIELD_MASK = [
  "places.id",
  "places.displayName",
  "places.formattedAddress",
  "places.websiteUri",
  "places.nationalPhoneNumber",
  "places.internationalPhoneNumber",
  "places.primaryTypeDisplayName",
].join(",");


function getGoogleApiKey(): string {

  const apiKey =
    process.env.GOOGLE_MAPS_API_KEY?.trim();

  if (!apiKey) {

    throw new Error(
      "GOOGLE_MAPS_API_KEY_NOT_CONFIGURED"
    );

  }

  return apiKey;

}


function normalizeLimit(
  limit?: number
): number {

  const requested =
    limit ?? 10;

  if (
    !Number.isInteger(requested) ||
    requested <= 0
  ) {

    throw new Error(
      "INVALID_DISCOVERY_LIMIT"
    );

  }

  return Math.min(
    requested,
    20
  );

}


function buildSearchText(
  input: LeadDiscoveryInput
): string {

  const niche =
    input.niche.trim();

  const location =
    input.location.trim();

  return `${niche} in ${location}`;

}


function mapPlaceToLead(
  place: GooglePlace
): DiscoveredLeadDTO | null {

  const companyName =
    place.displayName?.text?.trim();

  if (!companyName) {

    return null;

  }

  return {

    source:
      "google",

    externalId:
      place.id?.trim(),

    companyName,

    category:
      place.primaryTypeDisplayName?.text?.trim(),

    location:
      place.formattedAddress?.trim(),

    website:
      place.websiteUri?.trim(),

    phone:
      (
        place.internationalPhoneNumber ??
        place.nationalPhoneNumber
      )?.trim(),

  };

}


export class GoogleLeadProvider
  implements LeadDiscoveryProvider
{

  async discover(
    input: LeadDiscoveryInput
  ): Promise<DiscoveredLeadDTO[]> {

    if (!input.niche?.trim()) {

      throw new Error(
        "INVALID_NICHE"
      );

    }

    if (!input.location?.trim()) {

      throw new Error(
        "INVALID_LOCATION"
      );

    }

    const apiKey =
      getGoogleApiKey();

    const pageSize =
      normalizeLimit(
        input.limit
      );

    const response =
      await fetch(
        GOOGLE_PLACES_SEARCH_URL,
        {
          method: "POST",

          headers: {
            "Content-Type":
              "application/json",

            "X-Goog-Api-Key":
              apiKey,

            "X-Goog-FieldMask":
              GOOGLE_FIELD_MASK,
          },

          body: JSON.stringify({

            textQuery:
              buildSearchText(input),

            pageSize,

          }),

          cache: "no-store",
        }
      );

    if (!response.ok) {

      let details =
        "";

      try {

        const errorBody =
          await response.json();

        details =
          errorBody?.error?.message ??
          "";

      } catch {

        // Ignore malformed error responses.

      }

      throw new Error(
        details
          ? `GOOGLE_PLACES_DISCOVERY_FAILED: ${details}`
          : `GOOGLE_PLACES_DISCOVERY_FAILED: ${response.status}`
      );

    }

    const data =
      (await response.json()) as GooglePlacesResponse;

    const places =
      Array.isArray(data.places)
        ? data.places
        : [];

    return places
      .map(mapPlaceToLead)
      .filter(
        (
          lead
        ): lead is DiscoveredLeadDTO =>
          lead !== null
      )
      .slice(
        0,
        pageSize
      );

  }

}
