import type {
  LeadDiscoveryProvider,
} from "./lead-discovery.provider";

import {
  MockLeadDiscoveryProvider,
} from "./mock.provider.ts";

import {
  GoogleLeadProvider,
} from "./google-lead.provider.ts";


type LeadDiscoveryProviderName =
  | "mock"
  | "google";

function isProduction(): boolean {

  return process.env.NODE_ENV === "production";

}


function getGoogleApiKey(): string | undefined {

  return process.env.GOOGLE_MAPS_API_KEY?.trim() ||
    undefined;


}


function resolveProviderName():
  LeadDiscoveryProviderName
{

  const provider =
    process.env.LEAD_DISCOVERY_PROVIDER;

  if (
    provider === "google"
  ) {

    return "google";

  }

  if (
    provider === "mock"
  ) {

    if (isProduction()) {

      throw new Error(
        "MOCK_PROVIDER_NOT_ALLOWED_IN_PRODUCTION",
      );

    }

    return "mock";

  }

  if (
    isProduction()
  ) {

    throw new Error(
      "NO_LEAD_DISCOVERY_PROVIDER_CONFIGURED",
    );

  }

  return "mock";


}


export function getLeadDiscoveryProvider():
  LeadDiscoveryProvider
{

  const provider =
    resolveProviderName();


  switch (provider) {

    case "google": {

      const apiKey = getGoogleApiKey();

      if (!apiKey) {

        throw new Error(
          "GOOGLE_LEAD_PROVIDER_NOT_CONFIGURED",
        );

      }

      return new GoogleLeadProvider();

    }

    case "mock":

    default:

      return new MockLeadDiscoveryProvider();

  }

}

export function isMockProvider(): boolean {

  try {

    return resolveProviderName() === "mock";

  } catch {

    return false;

  }

}

export function isGoogleProvider(): boolean {

  try {

    return resolveProviderName() === "google" &&
      Boolean(getGoogleApiKey());

  } catch {

    return false;

  }

}