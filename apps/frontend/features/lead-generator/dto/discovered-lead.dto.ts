export interface DiscoveredLeadDTO {

  source:
    | "google"
    | "mock"
    | "csv"
    | "linkedin"
    | "osm";


  externalId?: string;


  companyName: string;


  category?: string;


  location?: string;


  website?: string;


  phone?: string;


  email?: string;


  name?: string;


  qualification?: string;


  simulated?: boolean;

}