# Stadistics

## Responsibility

Stadistics provides descriptive, historical reporting of quantifiable workspace data. It does not interpret causes, patterns, or recommend actions; interpretation and insights belong to Analytics.

## Reporting period

`ReportingPeriod` represents a half-open interval: `from` is included and `to` is excluded (`[from, to)`).

Both endpoints must be ISO 8601 timestamps carrying an explicit timezone, either `Z` or a numeric offset such as `+02:00`. Endpoints without an explicit timezone, mixed explicit/unspecified endpoints, and invalid calendar dates or times are rejected. The Application validates ordering and rejects `from >= to`.

Validation never assigns a timezone implicitly and never converts or rewrites the supplied strings: the period is forwarded to the repository exactly as provided.

## Metrics

Temporal metrics are `leadsCreated`, `generationRuns`, `leadsGenerated`, and `campaignsCreated`.

Current-state snapshots are `leadsByStatus`, `leadsByQualification`, `campaignsByStatus`, and `campaignsByChannel`. Distribution keys distinguish known, unexpected, and missing values.

## Application and repository port

The Stadistics Application validates the reporting period and delegates `getOverview` to the injected `StadisticsRepository` port, unchanged. The repository has a Supabase implementation that queries `created_at` with `from` inclusive and `to` exclusive.