# Mercados

Mercados owns its request validation, idempotency normalization, research
history, source records, and API. Its UI keeps “Preparar investigación” as a
local preparation step; “Iniciar investigación” is the persisted queue action.
The server derives user and workspace from `getServerContext`.

Mercados is available on Free, Pro, and Premium plans through the `markets.research` entitlement.
The workspace page, research APIs, and Dashboard's recent-research projection
check that entitlement on the server. This application code does not prove that
the corresponding plan configuration is deployed remotely.

The backend worker retrieves web sources and extracted content through its
Tavily adapter, then calls the dedicated `market_research` capability in the
LeadGenPro AI Engine. Factual findings must cite source URLs and verbatim
excerpts from retrieved evidence. Unsourced ideas remain hypotheses and cannot
qualify for completion.

Insufficient evidence persists as `partial` and consumes no credit. Completion
requires three distinct source hosts and at least three findings whose cited
quotes match persisted source excerpts. The SQL RPC repeats the source and
citation checks, then uses the existing `consume_workspace_credits` function
and persists sources, result, and completion in one transaction.

The local execution migration depends on both the local Market Research and
Calendar migrations. No migration is applied by this code change, and local SQL
does not establish the remote Supabase state. Worker activation also requires
the private `TAVILY_API_KEY` runtime variable.
