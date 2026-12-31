export type {
  ProspectWorkspace,
} from "./mappers/prospect-workspace.mapper";

export {
  mapProspectWorkspace,
} from "./mappers/prospect-workspace.mapper";

export {
  createProspectWorkspaceService,
} from "./services/create-prospect-workspace.service";

export type {
  CreateProspectWorkspaceInput,
} from "./dto/create-prospect-workspace.dto";

export {
  createProspectWorkspaceSchema,
  validateCreateProspectWorkspaceInput,
} from "./dto/create-prospect-workspace.dto";

export {
  getProspectWorkspaceService,
} from "./services/get-prospect-workspace.service";

export {
  getActiveProspectWorkspaceService,
} from "./services/get-active-prospect-workspace.service";

export {
  createProspectWorkspaceApplication,
} from "./application/create-prospect-workspace.application";

export {
  getProspectWorkspaceApplication,
} from "./application/get-prospect-workspace.application";

export {
  getActiveProspectWorkspaceApplication,
} from "./application/get-active-prospect-workspace.application";

export {
  getProspectWorkspacesApplication,
} from "./application/get-prospect-workspaces.application";

export {
  getProspectWorkspacesService,
} from "./services/get-prospect-workspaces.service";

import CreateProspectWorkspaceButton from "./components/CreateProspectWorkspaceButton";
import ProspectWorkspaceClient from "./components/ProspectWorkspaceClient";
import ProspectStrategyPanel from "./components/ProspectStrategyPanel";
import ProspectAIInteraction from "./components/ProspectAIInteraction";

export { CreateProspectWorkspaceButton };
export { ProspectWorkspaceClient };
export { ProspectStrategyPanel };
export { ProspectAIInteraction };
