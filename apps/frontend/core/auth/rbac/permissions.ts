import type { WorkspaceRole } from "@/types/workspace.types";


type Resource =
  | "leads"
  | "companies"
  | "contacts"
  | "automation";


type Action =
  | "create"
  | "read"
  | "update"
  | "delete";


const permissions: Record<
  Resource,
  Record<Action, WorkspaceRole[]>
> = {

  leads: {
    create: [
      "owner",
      "admin",
      "member",
    ],

    read: [
      "owner",
      "admin",
      "member",
    ],

    update: [
      "owner",
      "admin",
      "member",
    ],

    delete: [
      "owner",
      "admin",
    ],
  },


  companies: {
    create: [
      "owner",
      "admin",
      "member",
    ],

    read: [
      "owner",
      "admin",
      "member",
    ],

    update: [
      "owner",
      "admin",
    ],

    delete: [
      "owner",
    ],
  },


  contacts: {
    create: [
      "owner",
      "admin",
      "member",
    ],

    read: [
      "owner",
      "admin",
      "member",
    ],

    update: [
      "owner",
      "admin",
      "member",
    ],

    delete: [
      "owner",
      "admin",
    ],
  },


  automation: {
    create: [
      "owner",
      "admin",
    ],

    read: [
      "owner",
      "admin",
      "member",
    ],

    update: [
      "owner",
      "admin",
    ],

    delete: [
      "owner",
    ],
  },

};


export function can(
  role: WorkspaceRole,
  resource: Resource,
  action: Action
) {

  return permissions[resource][action]
    .includes(role);

}


