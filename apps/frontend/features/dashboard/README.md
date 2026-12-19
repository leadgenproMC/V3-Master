# Dashboard

Dashboard provides a workspace-scoped operational summary and user-triggered strategic guidance.

## Data scope

- The page and strategy endpoint resolve the requested workspace through `getServerContext`; client input is only a workspace selector and never the authorization authority.
- The summary currently reads lead metrics, campaign status counts, the workspace credit balance, the five latest market research requests for Premium workspaces, and planned Calendar actions visible to the user in the next seven days.
- Dashboard-specific campaign and Markets summaries request only campaign statuses and the fields needed to render recent research. The agenda projection reads only upcoming planned actions through the authenticated Calendar client, so Calendar's workspace and sharing RLS policies remain in force.
- Each source is represented independently as available or unavailable. Market research is shown as recent activity, not as evidence or conclusions produced by the Markets domain.
- The strategy capability receives aggregate numeric indicators and source availability only. Its Markets indicators count the up to five recent requests shown, grouped by functional status; it does not receive event titles, prospect records, market research results, or external research.
- AI summaries and priorities must cite supplied metric keys. The AI Engine filters unsupported evidence keys, and the Dashboard application checks them again before persisting or returning recommendations.
- Dashboard recommendations are stored under the Dashboard domain. Accepting one records an immutable Calendar activity at the server acceptance timestamp; generating or refreshing guidance alone does not create a Calendar item.
- The recommendation language is persisted with the recommendation so the resulting Calendar activity title follows the language used for that guidance.
- The acceptance flow depends on the local migration `20261022140000_dashboard_strategy_calendar_acceptance.sql`, which adds the `dashboard_strategy` Calendar source and its atomic acceptance RPC. This repository state does not prove that the migration is applied remotely.

## AI Engine authentication

The Dashboard strategy API requires `AI_ENGINE_DASHBOARD_STRATEGY_TOKEN` in both the frontend server environment and AI Engine environment. Configure the same secret value in both places through the deployment secret manager. Do not commit the value. The AI Engine rejects Dashboard strategy calls if the setting is absent or the supplied token does not match. Empty-value templates are provided in `apps/frontend/.env.example` and `services/ai-engine/.env.example` for local setup.

No deployment manifests were found in the inspected repository paths, so the deployment-specific secret configuration still needs to be added to the actual hosting environment.

## Operational limits

Generation happens only after an authenticated user requests it. The Dashboard strategy route checks the workspace's existing `ai.generate` entitlement. The current feature maps include it for `premium`; `free` and `pro` are not entitled through those maps. The repository also contains a static plan-limit helper (`assertUsageLimit`) and a `feature_usage_logs` tracking helper, but Dashboard does not call them. The helper requires a caller-supplied usage count and does not retrieve or atomically reserve usage itself. The `free` and `pro` limits in that helper therefore do not override their entitlement and are not enforced by Dashboard. A shared consumption period or authoritative counter is not wired to Dashboard; decide whether generation needs an additional quota before broad production use.

The AI Engine currently defaults to its Ollama provider using `AI_ENGINE_OLLAMA_BASE_URL`, `AI_ENGINE_OLLAMA_MODEL`, and `AI_ENGINE_OLLAMA_TIMEOUT` settings. The configured provider endpoint, model availability, deployment token wiring, and runtime behavior have not been verified against a deployed environment.

The Dashboard recommendation acceptance flow and its migration have not been verified against a deployed Supabase project. The migration must be reviewed and the remote schema and grants verified before the flow is enabled in a deployed environment.
