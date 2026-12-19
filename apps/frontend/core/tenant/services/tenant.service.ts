"use server";

import {
  createSupabaseServerClient,
} from "@/lib/supabase/server";

import type {
  UserWorkspaces,
  OrganizationWithRole,
  PersonalAccount,
  WorkspaceWithTenant,
  TenantType,
  OwnerType,
  WorkspaceRole,
  OrganizationRole,
} from "@/types/tenant.types";

export async function getUserWorkspaces(
  userId: string,
): Promise<UserWorkspaces> {
  const supabase =
    await createSupabaseServerClient();

  // Identidad de sesión: no confiar en el userId recibido por sí solo.
  const {
    data: authData,
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !authData?.user) {
    throw new Error("AUTHENTICATION_REQUIRED");
  }

  if (authData.user.id !== userId) {
    throw new Error("USER_IDENTITY_MISMATCH");
  }

  const effectiveUserId = authData.user.id;

  // 1. Todas las membresías de workspace del usuario (no solo una).
  const {
    data: members,
    error: membersError,
  } = await supabase
    .from("workspace_members")
    .select("workspace_id, role")
    .eq("user_id", effectiveUserId);

  if (membersError) {
    throw membersError;
  }

  const memberRoles = new Map<string, WorkspaceRole>();
  const workspaceIds: string[] = [];

  for (const member of (members ?? [])) {
    memberRoles.set(
      member.workspace_id,
      (member.role ?? "member") as WorkspaceRole,
    );
    workspaceIds.push(member.workspace_id);
  }

  let workspaces: WorkspaceWithTenant[] = [];

  if (workspaceIds.length > 0) {
    const {
      data: wsData,
      error: wsError,
    } = await supabase
      .from("workspaces")
      .select(
        "id, name, slug, tenant_type, organization_id, owner_id, plan, organizations (name)",
      )
      .in("id", workspaceIds);

    if (wsError) {
      throw wsError;
    }

    // 2. Cuentas personales de los dueños de workspaces B2C
    //    (resuelve ownerName y personalAccountId sin columnas inexistentes).
    const b2cOwnerIds = (wsData ?? [])
      .filter((w) => w.tenant_type === "b2c")
      .map((w) => w.owner_id)
      .filter((id): id is string => Boolean(id));

    const personalAccountsByOwner = new Map<
      string,
      { id: string; display_name: string | null }
    >();

    if (b2cOwnerIds.length > 0) {
      const {
        data: paData,
        error: paError,
      } = await supabase
        .from("personal_accounts")
        .select("id, user_id, display_name")
        .in("user_id", b2cOwnerIds);

      if (paError) {
        throw paError;
      }

      for (const pa of (paData ?? [])) {
        personalAccountsByOwner.set(pa.user_id, {
          id: pa.id,
          display_name: pa.display_name,
        });
      }
    }

    workspaces = (wsData ?? []).map((w) => {
      const tenantType = (w.tenant_type ?? "b2c") as TenantType;
      const isB2B = tenantType === "b2b";
      const pa = personalAccountsByOwner.get(w.owner_id ?? "");
      // Supabase tipa la relación anidada de forma impredecible (objeto o array);
      // se lee mediante any para no depender de esa forma.
      const org = (w as { organizations?: unknown }).organizations;
      const ownerName = isB2B
        ? (org && !Array.isArray(org)
            ? (org as { name?: string }).name
            : undefined) ?? ""
        : pa?.display_name ?? "";

      return {
        id: w.id,
        name: w.name,
        slug: w.slug ?? null,
        tenantType,
        ownerType: isB2B
          ? ("organization" as OwnerType)
          : ("personal" as OwnerType),
        ownerId: isB2B ? (w.organization_id ?? "") : (w.owner_id ?? ""),
        ownerName,
        role: memberRoles.get(w.id) ?? "member",
        plan: w.plan ?? "free",
        organizationId: isB2B ? (w.organization_id ?? null) : null,
        personalAccountId: isB2B ? null : (pa?.id ?? null),
      };
    });
  }

  // 3. Todas las organizaciones del usuario y sus roles.
  let organizations: OrganizationWithRole[] = [];

  const {
    data: orgMembers,
    error: orgMembersError,
  } = await supabase
    .from("organization_members")
    .select("organization_id, role")
    .eq("user_id", effectiveUserId);

  if (orgMembersError) {
    throw orgMembersError;
  }

  const orgIds = (orgMembers ?? []).map((m) => m.organization_id);

  if (orgIds.length > 0) {
    const {
      data: orgsData,
      error: orgsError,
    } = await supabase
      .from("organizations")
      .select("id, name, slug, plan")
      .in("id", orgIds);

    if (orgsError) {
      throw orgsError;
    }

    const orgRoleById = new Map<string, OrganizationRole>();

    for (const m of (orgMembers ?? [])) {
      orgRoleById.set(
        m.organization_id,
        (m.role ?? "member") as OrganizationRole,
      );
    }

    organizations = (orgsData ?? []).map((o) => ({
      id: o.id,
      name: o.name,
      slug: o.slug ?? null,
      role: orgRoleById.get(o.id) ?? "member",
      plan: o.plan ?? "free",
    }));
  }

  // 4. Cuenta personal del usuario (resuelve campos adicionales sin inventar valores
  //    ni consultar columnas inexistentes: stripeCustomerId, stripeSubscriptionId, metadata).
  let personalAccount: PersonalAccount | null = null;

  const {
    data: paData,
    error: paError,
  } = await supabase
    .from("personal_accounts")
    .select(
      "id, user_id, display_name, timezone, plan, subscription_status, created_at, updated_at",
    )
    .eq("user_id", effectiveUserId)
    .maybeSingle();

  if (paError) {
    throw paError;
  }

  if (paData) {
    personalAccount = {
      id: paData.id,
      userId: paData.user_id,
      displayName: paData.display_name ?? null,
      plan: paData.plan ?? "free",
      subscriptionStatus: paData.subscription_status ?? "",
      stripeCustomerId: null,
      stripeSubscriptionId: null,
      metadata: {},
      createdAt: paData.created_at,
      updatedAt: paData.updated_at,
    };
  }

  return {
    workspaces,
    organizations,
    personalAccount,
  };
}

export async function createOrganization({
  name,
  slug,
  ownerUserId,
}: {
  name: string;
  slug?: string;
  ownerUserId: string;
}) {
  const supabase =
    await createSupabaseServerClient();

  const {
    data,
    error,
  } = await supabase
    .from("organizations")
    .insert({
      name,
      slug,
      owner_user_id: ownerUserId,
    })
    .select()
    .single();

  if (error) {
    throw error;
  }

  // El creador se añade automáticamente como organization-owner
  const {
    error: memberError,
  } = await supabase
    .from("organization_members")
    .insert({
      organization_id: data.id,
      user_id: ownerUserId,
      role: "organization-owner",
    });

  if (memberError) {
    throw memberError;
  }

  return data;
}

export async function createPersonalAccount({
  userId,
  displayName,
}: {
  userId: string;
  displayName?: string;
}) {
  const supabase =
    await createSupabaseServerClient();

  const {
    data,
    error,
  } = await supabase
    .from("personal_accounts")
    .insert({
      user_id: userId,
      display_name: displayName ?? null,
    })
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data;
}

export async function createWorkspace({
  name,
  slug,
  tenantType,
  organizationId,
  ownerUserId,
}: {
  name: string;
  slug?: string;
  tenantType: "b2b" | "b2c";
  organizationId?: string;
  ownerUserId: string;
}) {
  const supabase =
    await createSupabaseServerClient();

  // Llamada atómica a PostgreSQL: crea workspace y membresía owner en
  // una única transacción. Si cualquier operación falla, se revierte todo.
  const {
    data: workspaceId,
    error: rpcError,
  } = await supabase.rpc("create_workspace_atomic", {
    p_name: name,
    p_slug: slug ?? null,
    p_tenant_type: tenantType,
    p_organization_id: organizationId ?? null,
    p_owner_user_id: ownerUserId,
  });

  if (rpcError) {
    throw rpcError;
  }

  // Recuperar el registro completo del workspace creado (o existente)
  const {
    data,
    error,
  } = await supabase
    .from("workspaces")
    .select("*")
    .eq("id", workspaceId)
    .single();

  if (error) {
    throw error;
  }

  return data;
}

export async function addOrganizationMember({
  organizationId,
  userId,
  role,
  invitedBy,
}: {
  organizationId: string;
  userId: string;
  role: "organization-owner" | "organization-admin" | "workspace-manager" | "team-manager" | "sales-manager" | "marketing-manager" | "member" | "viewer";
  invitedBy?: string;
}) {
  const supabase =
    await createSupabaseServerClient();

  const {
    data,
    error,
  } = await supabase
    .from("organization_members")
    .insert({
      organization_id: organizationId,
      user_id: userId,
      role,
      invited_by: invitedBy ?? null,
    })
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data;
}

export async function createTeam({
  organizationId,
  name,
  description,
  createdBy,
}: {
  organizationId: string;
  name: string;
  description?: string;
  createdBy: string;
}) {
  const supabase =
    await createSupabaseServerClient();

  const {
    data,
    error,
  } = await supabase
    .from("teams")
    .insert({
      organization_id: organizationId,
      name,
      description: description ?? null,
      created_by: createdBy,
    })
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data;
}

export async function getWorkspaceTenantInfo(
  workspaceId: string,
): Promise<{
  tenantType: "b2b" | "b2c";
  ownerType: "organization" | "personal";
  ownerId: string;
  ownerName: string;
  creditPoolType: "organization" | "personal";
}> {
  const supabase =
    await createSupabaseServerClient();

  const {
    data,
    error,
  } = await supabase
    .from("workspaces")
    .select(`
      tenant_type,
      organization_id,
      owner_id,
      organizations (
        name
      )
    `)
    .eq("id", workspaceId)
    .single();

  if (error) {
    throw error;
  }

  const tenantType = data.tenant_type as "b2b" | "b2c";

  if (tenantType === "b2b") {
    return {
      tenantType: "b2b",
      ownerType: "organization",
      ownerId: data.organization_id,
      ownerName:
        (data.organizations as { name: string }[])?.at(0)?.name ?? "",
      creditPoolType: "organization",
    };
  }

  /*
   * Para workspaces B2C no existe columna personal_account_id en workspaces.
   * La relación es indirecta: workspaces.owner_id → auth.users.id
   * y personal_accounts.user_id → auth.users.id.
   * Se consulta personal_accounts por user_id = owner_id.
   */
  const {
    data: personalAccount,
    error: personalAccountError,
  } = await supabase
    .from("personal_accounts")
    .select("id, display_name")
    .eq("user_id", data.owner_id)
    .maybeSingle();

  if (personalAccountError) {
    throw personalAccountError;
  }

  return {
    tenantType: "b2c",
    ownerType: "personal",
    ownerId: data.owner_id,
    ownerName: personalAccount?.display_name ?? "",
    creditPoolType: "personal",
  };
}
