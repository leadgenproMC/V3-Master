import { describe, it, expect } from "vitest";
import { getWorkspaceContext } from "../getWorkspaceOrFail";
type Membership = {
  user_id: string;
  workspace_id: string;
  role: string;
};
function fakeSupabase(rows: Membership[]) {
  const filters: Array<{ column: string; value: string }> = [];
  const chain = {
    eq: (column: string, value: unknown) => {
      filters.push({ column, value: String(value) });
      return chain;
    },
    limit: async (count: number) => {
      const result = rows.filter((row) =>
        filters.every(
          (filter) =>
            String(row[filter.column as keyof Membership]) === filter.value,
        ),
      );
      return { data: result.slice(0, count), error: null };
    },
  };
  return {
    client: {
      from: () => ({
        select: () => chain,
      }),
    },
    filters,
  };
}
describe("getWorkspaceContext — resolución de workspace", () => {
  it("resuelve automáticamente cuando hay un único workspace autorizado", async () => {
    const { client } = fakeSupabase([
      { user_id: "user-1", workspace_id: "w-1", role: "owner" },
    ]);
    const ctx = await getWorkspaceContext("user-1", undefined, client as any);
    expect(ctx.workspaceId).toBe("w-1");
    expect(ctx.role).toBe("owner");
  });
  it("rechaza la resolución automática cuando existen varios workspaces", async () => {
    const { client } = fakeSupabase([
      { user_id: "user-1", workspace_id: "w-1", role: "owner" },
      { user_id: "user-1", workspace_id: "w-2", role: "member" },
    ]);
    await expect(
      getWorkspaceContext("user-1", undefined, client as any),
    ).rejects.toThrow("WORKSPACE_AMBIGUOUS");
  });
  it("resuelve un workspace explícito autorizado", async () => {
    const { client, filters } = fakeSupabase([
      { user_id: "user-1", workspace_id: "w-1", role: "admin" },
    ]);
    const ctx = await getWorkspaceContext("user-1", "w-1", client as any);
    expect(ctx.workspaceId).toBe("w-1");
    expect(ctx.role).toBe("admin");
    expect(filters).toContainEqual({ column: "user_id", value: "user-1" });
    expect(filters).toContainEqual({ column: "workspace_id", value: "w-1" });
  });
  it("rechaza un workspace explícito sin membresía autorizada", async () => {
    const { client } = fakeSupabase([]);
    await expect(
      getWorkspaceContext("user-1", "w-no-existe", client as any),
    ).rejects.toThrow("WORKSPACE_NOT_FOUND");
  });
  it("rechaza la resolución cuando el usuario no tiene workspaces", async () => {
    const { client } = fakeSupabase([]);
    await expect(
      getWorkspaceContext("user-1", undefined, client as any),
    ).rejects.toThrow("WORKSPACE_NOT_FOUND");
  });
  it("resuelve un workspace explícito aunque el usuario tenga varios", async () => {
    const { client } = fakeSupabase([
      { user_id: "user-1", workspace_id: "w-1", role: "owner" },
      { user_id: "user-1", workspace_id: "w-2", role: "member" },
    ]);
    const ctx = await getWorkspaceContext("user-1", "w-2", client as any);
    expect(ctx.workspaceId).toBe("w-2");
    expect(ctx.role).toBe("member");
  });
  it("no permite resolver el workspace de otro usuario", async () => {
    const { client } = fakeSupabase([
      { user_id: "user-2", workspace_id: "w-1", role: "owner" },
    ]);
    await expect(
      getWorkspaceContext("user-1", "w-1", client as any),
    ).rejects.toThrow("WORKSPACE_NOT_FOUND");
  });
});
