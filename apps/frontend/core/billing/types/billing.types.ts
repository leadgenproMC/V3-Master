export type Plan =
  | "free"
  | "pro"
  | "premium";

export type BillingInterval = "month" | "quarter" | "year";


export type Feature =
  | "dashboard.read"
  | "leads.read"
  | "leads.write"
  | "leads.export"
  | "companies.read"
  | "billing.read"
  | "billing.write"
  | "ai.generate"
  | "markets.research"
  | "automation.write";
