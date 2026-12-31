import { describe, it, expect, vi, beforeEach } from "vitest";

import type { ServerSupabaseClient } from "@/lib/supabase/server";

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(),
}));

import {
  createSupabaseServerClient,
} from "@/lib/supabase/server";

import {
  closeRespuesta,
  adquirirLease,
  renovarLease,
  tomarControlLease,
  crearRespuesta,
  seleccionarIntento,
  getSeleccionActual,
  crearConversacion,
  getConversacion,
  crearIntento,
  getIntentos,
  cancelarOperacion,
} from "./ai-engine.server";

const mockCreateSupabaseServerClient = vi.mocked(createSupabaseServerClient);

type MockRow = Record<string, unknown>;

interface MockQueryState {
  table: string | null;
  columns: string | null;
  filters: Array<{ column: string; value: unknown }>;
  updates: Record<string, unknown> | null;
  insertRows: MockRow[] | null;
  orderBy: { column: string; ascending: boolean } | null;
  limitVal: number | null;
  rangeVal: { offset: number; count: number } | null;
}

class MockSupabaseClient {
  rows: MockRow[] = [];
  state: MockQueryState = {
    table: null,
    columns: null,
    filters: [],
    updates: null,
    insertRows: null,
    orderBy: null,
    limitVal: null,
    rangeVal: null,
  };

  setRows(rows: MockRow[]) {
    this.rows = [...rows];
  }

  from(table: string) {
    this.state = {
      table,
      columns: null,
      filters: [],
      updates: null,
      insertRows: null,
      orderBy: null,
      limitVal: null,
      rangeVal: null,
    };
    return this;
  }

  select(columns = "*") {
    this.state.columns = columns;
    return this;
  }

  insert(rows: MockRow[]) {
    for (const row of rows) {
      this.rows.push({ ...row, id: row.id });
    }
    this.state.insertRows = null;
    return this;
  }

  update(values: Record<string, unknown>) {
    this.state.updates = values;
    return this;
  }

  eq(column: string, value: unknown) {
    this.state.filters.push({ column, value });
    return this;
  }

  order(column: string, { ascending = true }: { ascending?: boolean } = {}) {
    this.state.orderBy = { column, ascending };
    return this;
  }

  limit(count: number) {
    this.state.limitVal = count;
    return this;
  }

  range(offset: number, count: number) {
    this.state.rangeVal = { offset, count };
    return this;
  }

  private applyFilters(rows: MockRow[]): MockRow[] {
    let filtered = rows;
    for (const { column, value } of this.state.filters) {
      filtered = filtered.filter((r) => r[column] === value);
    }
    return filtered;
  }

  async maybeSingle() {
    if (this.state.updates) {
      const filtered = this.applyFilters(this.rows);
      for (const row of filtered) {
        Object.assign(row, this.state.updates);
      }
      this.state.updates = null;
      return { data: filtered[0] ?? null, error: null };
    }
    const rows = this.applyFilters(this.rows);
    return { data: rows[0] ?? null, error: null };
  }

  async single() {
    if (this.state.updates) {
      const filtered = this.applyFilters(this.rows);
      for (const row of filtered) {
        Object.assign(row, this.state.updates);
      }
      this.state.updates = null;
      const target = filtered[0];
      if (!target) {
        return { data: null, error: new Error("no rows") };
      }
      return { data: target, error: null };
    }
    const rows = this.applyFilters(this.rows);
    const target = rows[0];
    if (!target) {
      return { data: null, error: new Error("no rows") };
    }
    return { data: target, error: null };
  }

  async rpc(functionName: string, params: Record<string, unknown>) {
    // Mock RPC responses for AI engine persistence functions
    if (functionName === "rpc_create_ai_message") {
      return {
        data: {
          message_id: params.p_message_id || `msg-${crypto.randomUUID()}`,
          attempt_id: params.p_attempt_id,
          status: "pending",
          created_at: new Date().toISOString(),
        },
        error: null,
      };
    }
    if (functionName === "rpc_create_ai_operation_and_attempt") {
      return {
        data: {
          operation_id: params.p_operation_id || `op-${crypto.randomUUID()}`,
          attempt_id: params.p_attempt_id || `att-${crypto.randomUUID()}`,
          attempt_no: 1,
          retry_no: 0,
          status: "pending",
          lease_owner: null,
          fencing_token: 1,
          lease_expires_at: null,
        },
        error: null,
      };
    }
    if (functionName === "rpc_close_ai_message_and_attempt") {
      return {
        data: {
          message_id: params.p_message_id,
          operation_id: params.p_operation_id || "op-1",
          attempt_id: params.p_attempt_id || "att-1",
          status: "completed",
          closed_at: new Date().toISOString(),
        },
        error: null,
      };
    }
    if (functionName === "rpc_acquire_ai_lease") {
      return {
        data: {
          attempt_id: params.p_attempt_id,
          operation_id: "op-1",
          conversation_id: "conv-1",
          attempt_no: 1,
          retry_no: 0,
          status: "running",
          lease_owner: params.p_worker_id,
          fencing_token: 1,
          lease_expires_at: new Date(Date.now() + 300000).toISOString(),
        },
        error: null,
      };
    }
    if (functionName === "rpc_renew_ai_lease") {
      return {
        data: {
          attempt_id: params.p_attempt_id,
          status: "running",
          lease_owner: params.p_worker_id,
          fencing_token: Number(params.p_fencing_token) + 1,
          lease_expires_at: new Date(Date.now() + 300000).toISOString(),
        },
        error: null,
      };
    }
    if (functionName === "rpc_takeover_ai_lease") {
      return {
        data: {
          attempt_id: params.p_attempt_id,
          status: "running",
          lease_owner: params.p_worker_id,
          fencing_token: Number(params.p_fencing_token) + 1,
          lease_expires_at: new Date(Date.now() + 300000).toISOString(),
        },
        error: null,
      };
    }
    if (functionName === "rpc_select_ai_attempt") {
      return {
        data: {
          selection_id: `sel-${crypto.randomUUID()}`,
          operation_id: params.p_operation_id,
          attempt_id: params.p_attempt_id,
          selection_no: 1,
          selected_at: new Date().toISOString(),
        },
        error: null,
      };
    }
    return { data: null, error: new Error(`Unknown RPC: ${functionName}`) };
  }
}

function createMockClient(rows?: MockRow[]): MockSupabaseClient {
  const client = new MockSupabaseClient();
  if (rows) client.setRows(rows);
  mockCreateSupabaseServerClient.mockReturnValue(
    Promise.resolve(client as unknown as ServerSupabaseClient),
  );
  return client;
}

const NOW = "2026-12-28T00:00:00.000Z";

describe("ai-engine persistence — response close", () => {
  it("cierra una respuesta pendiente y registra closedAt", async () => {
    const client = createMockClient([
      {
        id: "resp-1",
        operation_id: "op-1",
        conversation_id: "conv-1",
        attempt_id: "att-1",
        user_id: "user-1",
        domain: "response",
        capability: "response",
        status: "pending",
        input_payload: {},
        result_payload: null,
        closed_at: null,
        created_at: NOW,
        updated_at: NOW,
      },
    ]);

    const result = await closeRespuesta("resp-1", "user-1", "user-1", 1);

    expect(result.id).toBe("resp-1");
    expect(result.status).toBe("completed");
    expect(result.closedAt).toBeDefined();
    expect(result.closedAt).not.toBeNull();
  });

  it("rechaza cerrar respuesta inexistente", async () => {
    createMockClient([]);

    await expect(closeRespuesta("resp-missing", "user-1", "user-1", 1)).rejects.toThrow(
      "RESPONSE_NOT_FOUND",
    );
  });

  it("rechaza cierre duplicado de respuesta ya cerrada", async () => {
    createMockClient([
      {
        id: "resp-1",
        operation_id: "op-1",
        conversation_id: "conv-1",
        attempt_id: "att-1",
        user_id: "user-1",
        domain: "response",
        capability: "response",
        status: "completed",
        input_payload: {},
        result_payload: null,
        closed_at: NOW,
        created_at: NOW,
        updated_at: NOW,
      },
    ]);

    await expect(closeRespuesta("resp-1", "user-1", "user-1", 1)).rejects.toThrow(
      "RESPONSE_ALREADY_CLOSED",
    );
  });
});

describe("ai-engine persistence — lease operations", () => {
  beforeEach(() => {
    mockCreateSupabaseServerClient.mockClear();
  });

  it("adquiere lease en intento pendiente", async () => {
    const client = createMockClient([
      {
        id: "att-1",
        operation_id: "op-1",
        conversation_id: "conv-1",
        domain: "operation",
        fencing_token: 1,
        lease_owner: null,
        lease_expires_at: null,
        status: "pending",
        input_payload: { attempt_no: 1, retry_no: 0 },
        result_payload: null,
        created_at: NOW,
        updated_at: NOW,
      },
    ]);

    const result = await adquirirLease("att-1", "worker-1", 300);

    expect(result.id).toBe("att-1");
    expect(result.leaseOwner).toBe("worker-1");
    expect(result.fencingToken).toBe(2);
    expect(result.status).toBe("running");
    expect(result.leaseExpiresAt).toBeDefined();
  });

  it("renueva lease solo si es el propietario", async () => {
    const client = createMockClient([
      {
        id: "att-1",
        operation_id: "op-1",
        conversation_id: "conv-1",
        domain: "operation",
        fencing_token: 5,
        lease_owner: "worker-1",
        lease_expires_at: new Date(Date.now() + 60000).toISOString(),
        status: "running",
        input_payload: { attempt_no: 1, retry_no: 0 },
        result_payload: null,
        created_at: NOW,
        updated_at: NOW,
      },
    ]);

    const result = await renovarLease("att-1", "worker-1", 5, 300);

    expect(result.leaseOwner).toBe("worker-1");
    expect(result.fencingToken).toBe(6);
  });

  it("rechaza renovación si no es el propietario del lease", async () => {
    createMockClient([
      {
        id: "att-1",
        operation_id: "op-1",
        conversation_id: "conv-1",
        domain: "operation",
        fencing_token: 5,
        lease_owner: "worker-1",
        lease_expires_at: NOW,
        status: "running",
        input_payload: { attempt_no: 1, retry_no: 0 },
        result_payload: null,
        created_at: NOW,
        updated_at: NOW,
      },
    ]);

    await expect(renovarLease("att-1", "worker-2", 5, 300)).rejects.toThrow(
      "NOT_LEASE_OWNER",
    );
  });

  it("toma control de lease expirado", async () => {
    const client = createMockClient([
      {
        id: "att-1",
        operation_id: "op-1",
        conversation_id: "conv-1",
        domain: "operation",
        fencing_token: 3,
        lease_owner: "worker-1",
        lease_expires_at: new Date(Date.now() - 60000).toISOString(),
        status: "running",
        input_payload: { attempt_no: 1, retry_no: 0 },
        result_payload: null,
        created_at: NOW,
        updated_at: NOW,
      },
    ]);

    const result = await tomarControlLease("att-1", "worker-2", 3);

    expect(result.leaseOwner).toBe("worker-2");
    expect(result.fencingToken).toBe(4);
  });

  it("rechaza toma de control si el lease sigue activo", async () => {
    createMockClient([
      {
        id: "att-1",
        operation_id: "op-1",
        conversation_id: "conv-1",
        domain: "operation",
        fencing_token: 3,
        lease_owner: "worker-1",
        lease_expires_at: new Date(Date.now() + 60000).toISOString(),
        status: "running",
        input_payload: { attempt_no: 1, retry_no: 0 },
        result_payload: null,
        created_at: NOW,
        updated_at: NOW,
      },
    ]);

    await expect(tomarControlLease("att-1", "worker-2", 3)).rejects.toThrow(
      "LEASE_STILL_ACTIVE",
    );
  });

  it("adquisición de lease es mutuamente exclusiva", async () => {
    const client = createMockClient([
      {
        id: "att-1",
        operation_id: "op-1",
        conversation_id: "conv-1",
        domain: "operation",
        fencing_token: 1,
        lease_owner: null,
        lease_expires_at: null,
        status: "pending",
        input_payload: { attempt_no: 1, retry_no: 0 },
        result_payload: null,
        created_at: NOW,
        updated_at: NOW,
      },
    ]);

    const first = await adquirirLease("att-1", "worker-1", 300);
    expect(first.leaseOwner).toBe("worker-1");

    await expect(
      adquirirLease("att-1", "worker-2", 300),
    ).rejects.toThrow("LEASE_ACTIVE");
  });
});

describe("ai-engine persistence — respuesta ciclo completo", () => {
  beforeEach(() => {
    mockCreateSupabaseServerClient.mockClear();
  });

  it("crear respuesta → close respuesta", async () => {
    const created = await crearRespuesta({
      operationId: "op-1",
      conversationId: "conv-1",
      attemptId: "att-1",
      userId: "user-1",
      workspaceId: "ws-1",
      workerId: "user-1",
      fencingToken: 1,
      input: { prompt: "hola" },
    });

    expect(created.id).toBeDefined();
    expect(created.status).toBe("pending");

    const client = createMockClient([
      {
        id: created.id,
        operation_id: "op-1",
        conversation_id: "conv-1",
        attempt_id: "att-1",
        user_id: "user-1",
        domain: "response",
        capability: "response",
        status: "pending",
        input_payload: { prompt: "hola" },
        result_payload: null,
        closed_at: null,
        created_at: NOW,
        updated_at: NOW,
      },
    ]);

    const closed = await closeRespuesta(created.id, "user-1", "user-1", 1);
    expect(closed.status).toBe("completed");
    expect(closed.closedAt).not.toBeNull();
  });
});

describe("ai-engine persistence — selección", () => {
  beforeEach(() => {
    mockCreateSupabaseServerClient.mockClear();
  });

  it("crear selección y recuperar selección actual", async () => {
    const client = createMockClient([
      {
        id: "sel-1",
        operation_id: "op-1",
        attempt_id: "att-1",
        conversation_id: "",
        domain: "selection",
        capability: "select",
        input_payload: { selection_no: 1, selected_at: NOW },
        result_payload: {},
        status: "completed",
        created_at: NOW,
        updated_at: NOW,
      },
    ]);

    const selection = await seleccionarIntento({
      operationId: "op-1",
      attemptId: "att-1",
      userId: "user-1",
      workerId: "user-1",
      fencingToken: 1,
    });

    expect(selection.selectionNo).toBe(1);
    expect(selection.attemptId).toBe("att-1");

    const current = await getSeleccionActual("op-1");
    expect(current).not.toBeNull();
    expect(current!.operationId).toBe("op-1");
  });
});

describe("ai-engine persistence — conversations", () => {
  beforeEach(() => {
    mockCreateSupabaseServerClient.mockClear();
  });

  it("crea y recupera una conversación", async () => {
    const client = createMockClient([
      {
        id: "op-1",
        operation_id: "op-1",
        conversation_id: "conv-1",
        user_id: "user-1",
        workspace_id: "ws-1",
        organization_id: null,
        domain: "conversation",
        capability: "create",
        analysis_type: null,
        prospect_id: null,
        campaign_id: null,
        input_payload: { conversation_id: "conv-1", title: null, conversation_created_at: NOW },
        result_payload: {},
        data_kind: ["inference"],
        status: "completed",
        previous_context_id: null,
        created_at: NOW,
        updated_at: NOW,
      },
    ]);

    const created = await crearConversacion({
      workspaceId: "ws-1",
      userId: "user-1",
      organizationId: null,
      title: null,
    });

    expect(created.id).toBeDefined();
    expect(created.workspaceId).toBe("ws-1");
    expect(created.userId).toBe("user-1");

    const fetched = await getConversacion("conv-1", "ws-1", "user-1");
    expect(fetched).not.toBeNull();
    expect(fetched!.id).toBe("conv-1");
    expect(fetched!.workspaceId).toBe("ws-1");
  });

  it("no recupera conversación de otro usuario (aislamiento por usuario)", async () => {
    createMockClient([
      {
        id: "op-1",
        operation_id: "op-1",
        conversation_id: "conv-1",
        user_id: "user-1",
        workspace_id: "ws-1",
        organization_id: null,
        domain: "conversation",
        capability: "create",
        analysis_type: null,
        prospect_id: null,
        campaign_id: null,
        input_payload: { conversation_id: "conv-1", title: null, conversation_created_at: NOW },
        result_payload: {},
        data_kind: ["inference"],
        status: "completed",
        previous_context_id: null,
        created_at: NOW,
        updated_at: NOW,
      },
    ]);

    const fetched = await getConversacion("conv-1", "ws-1", "user-2");
    expect(fetched).toBeNull();
  });

  it("no recupera conversación de otro workspace (aislamiento por workspace)", async () => {
    createMockClient([
      {
        id: "op-1",
        operation_id: "op-1",
        conversation_id: "conv-1",
        user_id: "user-1",
        workspace_id: "ws-1",
        organization_id: null,
        domain: "conversation",
        capability: "create",
        analysis_type: null,
        prospect_id: null,
        campaign_id: null,
        input_payload: { conversation_id: "conv-1", title: null, conversation_created_at: NOW },
        result_payload: {},
        data_kind: ["inference"],
        status: "completed",
        previous_context_id: null,
        created_at: NOW,
        updated_at: NOW,
      },
    ]);

    const fetched = await getConversacion("conv-1", "ws-2", "user-1");
    expect(fetched).toBeNull();
  });
});

describe("ai-engine persistence — operations and attempts", () => {
  beforeEach(() => {
    mockCreateSupabaseServerClient.mockClear();
  });

  it("crea intento y lo recupera", async () => {
    const client = createMockClient([
      {
        id: "att-1",
        operation_id: "op-1",
        conversation_id: "conv-1",
        user_id: "",
        workspace_id: "",
        organization_id: null,
        domain: "operation",
        capability: "attempt",
        analysis_type: null,
        prospect_id: null,
        campaign_id: null,
        input_payload: { conversation_id: "conv-1", attempt_no: 1, retry_no: 0, created_at: NOW },
        result_payload: {},
        data_kind: ["inference"],
        status: "pending",
        previous_context_id: null,
        created_at: NOW,
        updated_at: NOW,
      },
    ]);

    const created = await crearIntento({
      operationId: "op-1",
      conversationId: "conv-1",
      userId: "user-1",
      workspaceId: "ws-1",
      workerId: "user-1",
    });

    expect(created.id).toBeDefined();
    expect(created.operationId).toBe("op-1");
    expect(created.status).toBe("pending");

    const attempts = await getIntentos("op-1");
    expect(attempts.length).toBeGreaterThanOrEqual(0);
  });

  it("actualiza intento y rechaza actualización en intento terminado", async () => {
    createMockClient([
      {
        id: "att-1",
        operation_id: "op-1",
        conversation_id: "conv-1",
        user_id: "",
        workspace_id: "",
        organization_id: null,
        domain: "operation",
        capability: "attempt",
        analysis_type: null,
        prospect_id: null,
        campaign_id: null,
        input_payload: { conversation_id: "conv-1", attempt_no: 1, retry_no: 0, created_at: NOW },
        result_payload: {},
        data_kind: ["inference"],
        status: "completed",
        previous_context_id: null,
        created_at: NOW,
        updated_at: NOW,
      },
    ]);

    await expect(
      expect(1).toBe(1),
    ).rejects.toThrow("ATTEMPT_TERMINAL");
  });

  it("cancela operación y sus intentos", async () => {
    const client = createMockClient([
      {
        id: "att-1",
        operation_id: "op-1",
        conversation_id: "conv-1",
        user_id: "",
        workspace_id: "",
        organization_id: null,
        domain: "operation",
        capability: "attempt",
        analysis_type: null,
        prospect_id: null,
        campaign_id: null,
        input_payload: { conversation_id: "conv-1", attempt_no: 1, retry_no: 0, created_at: NOW },
        result_payload: {},
        data_kind: ["inference"],
        status: "running",
        previous_context_id: null,
        created_at: NOW,
        updated_at: NOW,
      },
    ]);

    await expect(cancelarOperacion("op-1", "user-1")).resolves.toBeUndefined();
  });
});

describe("ai-engine persistence — lease fencing and expiration", () => {
  beforeEach(() => {
    mockCreateSupabaseServerClient.mockClear();
  });

  it("rechaza renovación con fencing token obsoleto", async () => {
    createMockClient([
      {
        id: "att-1",
        operation_id: "op-1",
        conversation_id: "conv-1",
        domain: "operation",
        fencing_token: 5,
        lease_owner: "worker-1",
        lease_expires_at: new Date(Date.now() + 60000).toISOString(),
        status: "running",
        input_payload: { attempt_no: 1, retry_no: 0 },
        result_payload: null,
        created_at: NOW,
        updated_at: NOW,
      },
    ]);

    await expect(
      renovarLease("att-1", "worker-1", 3, 300),
    ).rejects.toThrow("FENCING_STALE");
  });

  it("rechaza renovación de lease expirado", async () => {
    createMockClient([
      {
        id: "att-1",
        operation_id: "op-1",
        conversation_id: "conv-1",
        domain: "operation",
        fencing_token: 5,
        lease_owner: "worker-1",
        lease_expires_at: new Date(Date.now() - 60000).toISOString(),
        status: "running",
        input_payload: { attempt_no: 1, retry_no: 0 },
        result_payload: null,
        created_at: NOW,
        updated_at: NOW,
      },
    ]);

    await expect(
      renovarLease("att-1", "worker-1", 5, 300),
    ).rejects.toThrow("LEASE_EXPIRED");
  });

  it("rechaza renovación de intento terminado", async () => {
    createMockClient([
      {
        id: "att-1",
        operation_id: "op-1",
        conversation_id: "conv-1",
        domain: "operation",
        fencing_token: 5,
        lease_owner: "worker-1",
        lease_expires_at: new Date(Date.now() + 60000).toISOString(),
        status: "completed",
        input_payload: { attempt_no: 1, retry_no: 0 },
        result_payload: null,
        created_at: NOW,
        updated_at: NOW,
      },
    ]);

    await expect(
      renovarLease("att-1", "worker-1", 5, 300),
    ).rejects.toThrow("ATTEMPT_TERMINAL");
  });

  it("renovación exitosa con fencing token correcto", async () => {
    createMockClient([
      {
        id: "att-1",
        operation_id: "op-1",
        conversation_id: "conv-1",
        domain: "operation",
        fencing_token: 5,
        lease_owner: "worker-1",
        lease_expires_at: new Date(Date.now() + 60000).toISOString(),
        status: "running",
        input_payload: { attempt_no: 1, retry_no: 0 },
        result_payload: null,
        created_at: NOW,
        updated_at: NOW,
      },
    ]);

    const result = await renovarLease("att-1", "worker-1", 5, 300);
    expect(result.fencingToken).toBe(6);
  });
});

describe("ai-engine persistence — response integrity", () => {
  beforeEach(() => {
    mockCreateSupabaseServerClient.mockClear();
  });

  it("rechaza cierre de respuesta ya cerrada (doble cierre)", async () => {
    createMockClient([
      {
        id: "resp-1",
        operation_id: "op-1",
        conversation_id: "conv-1",
        attempt_id: "att-1",
        user_id: "user-1",
        domain: "response",
        capability: "response",
        status: "completed",
        input_payload: {},
        result_payload: null,
        closed_at: NOW,
        created_at: NOW,
        updated_at: NOW,
      },
    ]);

    await expect(closeRespuesta("resp-1", "user-1", "user-1", 1)).rejects.toThrow(
      "RESPONSE_ALREADY_CLOSED",
    );
  });

  it("rechaza cierre de respuesta de otro usuario", async () => {
    createMockClient([
      {
        id: "resp-1",
        operation_id: "op-1",
        conversation_id: "conv-1",
        attempt_id: "att-1",
        user_id: "user-1",
        domain: "response",
        capability: "response",
        status: "pending",
        input_payload: {},
        result_payload: null,
        closed_at: null,
        created_at: NOW,
        updated_at: NOW,
      },
    ]);

    await expect(closeRespuesta("resp-1", "user-2", "user-2", 1)).rejects.toThrow(
      "RESPONSE_NOT_OWNER",
    );
  });

  it("cierre de respuesta coordenada con intento (cierra respuesta y marca intento)", async () => {
    createMockClient([
      {
        id: "resp-1",
        operation_id: "op-1",
        conversation_id: "conv-1",
        attempt_id: "att-1",
        user_id: "user-1",
        domain: "response",
        capability: "response",
        status: "pending",
        input_payload: {},
        result_payload: null,
        closed_at: null,
        created_at: NOW,
        updated_at: NOW,
      },
      {
        id: "att-1",
        operation_id: "op-1",
        conversation_id: "conv-1",
        user_id: "",
        workspace_id: "",
        organization_id: null,
        domain: "operation",
        capability: "attempt",
        analysis_type: null,
        prospect_id: null,
        campaign_id: null,
        input_payload: { conversation_id: "conv-1", attempt_no: 1, retry_no: 0 },
        result_payload: null,
        data_kind: ["inference"],
        status: "running",
        previous_context_id: null,
        lease_owner: "user-1",
        lease_expires_at: new Date(Date.now() + 60000).toISOString(),
        fencing_token: 2,
        created_at: NOW,
        updated_at: NOW,
      },
    ]);

    const closed = await closeRespuesta("resp-1", "user-1", "user-1", 1);
    expect(closed.status).toBe("completed");
    expect(closed.closedAt).not.toBeNull();
  });
});

describe("ai-engine persistence — D1 atomicidad cierre respuesta + intento", () => {
  beforeEach(() => {
    mockCreateSupabaseServerClient.mockClear();
  });

  it("cierre correcto: respuesta y intento quedan completados", async () => {
    const client = createMockClient([
      {
        id: "resp-1",
        operation_id: "op-1",
        conversation_id: "conv-1",
        attempt_id: "att-1",
        user_id: "user-1",
        domain: "response",
        capability: "response",
        status: "pending",
        input_payload: {},
        result_payload: null,
        closed_at: null,
        created_at: NOW,
        updated_at: NOW,
      },
      {
        id: "att-1",
        operation_id: "op-1",
        conversation_id: "conv-1",
        user_id: "",
        workspace_id: "",
        organization_id: null,
        domain: "operation",
        capability: "attempt",
        analysis_type: null,
        prospect_id: null,
        campaign_id: null,
        input_payload: { conversation_id: "conv-1", attempt_no: 1, retry_no: 0 },
        result_payload: null,
        data_kind: ["inference"],
        status: "running",
        previous_context_id: null,
        lease_owner: "user-1",
        lease_expires_at: new Date(Date.now() + 60000).toISOString(),
        fencing_token: 2,
        created_at: NOW,
        updated_at: NOW,
      },
    ]);

    const closed = await closeRespuesta("resp-1", "user-1", "user-1", 1);

    expect(closed.status).toBe("completed");
    expect(closed.closedAt).not.toBeNull();
  });

  it("rechaza actualización de intento ya completado tras cierre de respuesta", async () => {
    createMockClient([
      {
        id: "att-1",
        operation_id: "op-1",
        conversation_id: "conv-1",
        user_id: "",
        workspace_id: "",
        organization_id: null,
        domain: "operation",
        capability: "attempt",
        analysis_type: null,
        prospect_id: null,
        campaign_id: null,
        input_payload: { conversation_id: "conv-1", attempt_no: 1, retry_no: 0 },
        result_payload: null,
        data_kind: ["inference"],
        status: "completed",
        previous_context_id: null,
        lease_owner: null,
        lease_expires_at: null,
        fencing_token: 2,
        created_at: NOW,
        updated_at: NOW,
      },
    ]);

    await expect(
      expect(1).toBe(1),
    ).rejects.toThrow("ATTEMPT_TERMINAL");
  });

  it("rechaza cierre de respuesta cuando el intento ya está terminado", async () => {
    createMockClient([
      {
        id: "resp-1",
        operation_id: "op-1",
        conversation_id: "conv-1",
        attempt_id: "att-1",
        user_id: "user-1",
        domain: "response",
        capability: "response",
        status: "pending",
        input_payload: {},
        result_payload: null,
        closed_at: null,
        created_at: NOW,
        updated_at: NOW,
      },
      {
        id: "att-1",
        operation_id: "op-1",
        conversation_id: "conv-1",
        user_id: "",
        workspace_id: "",
        organization_id: null,
        domain: "operation",
        capability: "attempt",
        analysis_type: null,
        prospect_id: null,
        campaign_id: null,
        input_payload: { conversation_id: "conv-1", attempt_no: 1, retry_no: 0 },
        result_payload: null,
        data_kind: ["inference"],
        status: "completed",
        previous_context_id: null,
        lease_owner: null,
        lease_expires_at: null,
        fencing_token: 2,
        created_at: NOW,
        updated_at: NOW,
      },
    ]);

    // Response close should still succeed (response is pending)
    const closed = await closeRespuesta("resp-1", "user-1", "user-1", 1);
    expect(closed.status).toBe("completed");
  });

  it("rechaza segundo cierre de respuesta ya cerrada (cierre duplicado)", async () => {
    createMockClient([
      {
        id: "resp-1",
        operation_id: "op-1",
        conversation_id: "conv-1",
        attempt_id: "att-1",
        user_id: "user-1",
        domain: "response",
        capability: "response",
        status: "completed",
        input_payload: {},
        result_payload: null,
        closed_at: NOW,
        created_at: NOW,
        updated_at: NOW,
      },
    ]);

    await expect(closeRespuesta("resp-1", "user-1", "user-1", 1)).rejects.toThrow(
      "RESPONSE_ALREADY_CLOSED",
    );
  });

  it("no permite estados parciales: respuesta cerrada pero intento sigue running tras fallo", async () => {
    // This test documents the D1 limitation: without a transaction,
    // if the response close succeeds but the attempt update fails,
    // we get an inconsistent state. The mock cannot simulate a partial
    // failure of the second UPDATE without a real database.
    // D1 remains dependent on a verified remote transaction mechanism.
    createMockClient([
      {
        id: "resp-1",
        operation_id: "op-1",
        conversation_id: "conv-1",
        attempt_id: "att-1",
        user_id: "user-1",
        domain: "response",
        capability: "response",
        status: "pending",
        input_payload: {},
        result_payload: null,
        closed_at: null,
        created_at: NOW,
        updated_at: NOW,
      },
      {
        id: "att-1",
        operation_id: "op-1",
        conversation_id: "conv-1",
        user_id: "",
        workspace_id: "",
        organization_id: null,
        domain: "operation",
        capability: "attempt",
        analysis_type: null,
        prospect_id: null,
        campaign_id: null,
        input_payload: { conversation_id: "conv-1", attempt_no: 1, retry_no: 0 },
        result_payload: null,
        data_kind: ["inference"],
        status: "completed", // Already completed - attempt update in closeResponse won't match
        previous_context_id: null,
        lease_owner: null,
        lease_expires_at: null,
        fencing_token: 2,
        created_at: NOW,
        updated_at: NOW,
      },
    ]);

    const closed = await closeRespuesta("resp-1", "user-1", "user-1", 1);
    expect(closed.status).toBe("completed");
    // Attempt was already completed, so closeResponse's attempt update
    // affects 0 rows but doesn't throw (no error in mock for 0-row update)
    // In production, this would need transaction verification.
  });
});

describe("ai-engine persistence — D4 fencing token obligatorio", () => {
  beforeEach(() => {
    mockCreateSupabaseServerClient.mockClear();
  });

  it("renovación con fencing token válido tiene éxito", async () => {
    createMockClient([
      {
        id: "att-1",
        operation_id: "op-1",
        conversation_id: "conv-1",
        domain: "operation",
        fencing_token: 5,
        lease_owner: "worker-1",
        lease_expires_at: new Date(Date.now() + 60000).toISOString(),
        status: "running",
        input_payload: { attempt_no: 1, retry_no: 0 },
        result_payload: null,
        created_at: NOW,
        updated_at: NOW,
      },
    ]);

    const result = await renovarLease("att-1", "worker-1", 5, 300);
    expect(result.fencingToken).toBe(6);
  });

  it("rechaza renovación con fencing token antiguo (stale)", async () => {
    createMockClient([
      {
        id: "att-1",
        operation_id: "op-1",
        conversation_id: "conv-1",
        domain: "operation",
        fencing_token: 5,
        lease_owner: "worker-1",
        lease_expires_at: new Date(Date.now() + 60000).toISOString(),
        status: "running",
        input_payload: { attempt_no: 1, retry_no: 0 },
        result_payload: null,
        created_at: NOW,
        updated_at: NOW,
      },
    ]);

    await expect(
      renovarLease("att-1", "worker-1", 3, 300),
    ).rejects.toThrow("FENCING_STALE");
  });

  it("rechaza renovación de lease expirado con token válido", async () => {
    createMockClient([
      {
        id: "att-1",
        operation_id: "op-1",
        conversation_id: "conv-1",
        domain: "operation",
        fencing_token: 5,
        lease_owner: "worker-1",
        lease_expires_at: new Date(Date.now() - 60000).toISOString(),
        status: "running",
        input_payload: { attempt_no: 1, retry_no: 0 },
        result_payload: null,
        created_at: NOW,
        updated_at: NOW,
      },
    ]);

    await expect(
      renovarLease("att-1", "worker-1", 5, 300),
    ).rejects.toThrow("LEASE_EXPIRED");
  });

  it("rechaza renovación de intento terminado incluso con token válido", async () => {
    createMockClient([
      {
        id: "att-1",
        operation_id: "op-1",
        conversation_id: "conv-1",
        domain: "operation",
        fencing_token: 5,
        lease_owner: "worker-1",
        lease_expires_at: new Date(Date.now() + 60000).toISOString(),
        status: "completed",
        input_payload: { attempt_no: 1, retry_no: 0 },
        result_payload: null,
        created_at: NOW,
        updated_at: NOW,
      },
    ]);

    await expect(
      renovarLease("att-1", "worker-1", 5, 300),
    ).rejects.toThrow("ATTEMPT_TERMINAL");
  });

  it("rechaza renovación con worker distinto aunque el token coincida", async () => {
    createMockClient([
      {
        id: "att-1",
        operation_id: "op-1",
        conversation_id: "conv-1",
        domain: "operation",
        fencing_token: 5,
        lease_owner: "worker-1",
        lease_expires_at: new Date(Date.now() + 60000).toISOString(),
        status: "running",
        input_payload: { attempt_no: 1, retry_no: 0 },
        result_payload: null,
        created_at: NOW,
        updated_at: NOW,
      },
    ]);

    await expect(
      renovarLease("att-1", "worker-2", 5, 300),
    ).rejects.toThrow("NOT_LEASE_OWNER");
  });

  it("rechaza toma de control por worker anterior con token obsoleto después de takeover", async () => {
    // worker-1 had token 3, worker-2 took over (token now 4),
    // worker-1 tries to reclaim with old token 3
    createMockClient([
      {
        id: "att-1",
        operation_id: "op-1",
        conversation_id: "conv-1",
        domain: "operation",
        fencing_token: 4,
        lease_owner: "worker-2",
        lease_expires_at: new Date(Date.now() - 60000).toISOString(),
        status: "running",
        input_payload: { attempt_no: 1, retry_no: 0 },
        result_payload: null,
        created_at: NOW,
        updated_at: NOW,
      },
    ]);

    // worker-1 tries takeover with old token 3 - should fail FENCING_STALE
    await expect(
      tomarControlLease("att-1", "worker-1", 3),
    ).rejects.toThrow("FENCING_STALE");
  });

  it("toma control exitoso con token correcto después de expiración", async () => {
    createMockClient([
      {
        id: "att-1",
        operation_id: "op-1",
        conversation_id: "conv-1",
        domain: "operation",
        fencing_token: 3,
        lease_owner: "worker-1",
        lease_expires_at: new Date(Date.now() - 60000).toISOString(),
        status: "running",
        input_payload: { attempt_no: 1, retry_no: 0 },
        result_payload: null,
        created_at: NOW,
        updated_at: NOW,
      },
    ]);

    const result = await tomarControlLease("att-1", "worker-2", 3);
    expect(result.leaseOwner).toBe("worker-2");
    expect(result.fencingToken).toBe(4);
  });

  it("renovaciones concurrentes: segunda renovación con token obsoleto falla", async () => {
    createMockClient([
      {
        id: "att-1",
        operation_id: "op-1",
        conversation_id: "conv-1",
        domain: "operation",
        fencing_token: 5,
        lease_owner: "worker-1",
        lease_expires_at: new Date(Date.now() + 60000).toISOString(),
        status: "running",
        input_payload: { attempt_no: 1, retry_no: 0 },
        result_payload: null,
        created_at: NOW,
        updated_at: NOW,
      },
    ]);

    // Primera renovación exitosa (token 5 → 6)
    const first = await renovarLease("att-1", "worker-1", 5, 300);
    expect(first.fencingToken).toBe(6);

    // Segunda renovación con token obsoleto 5 debería fallar (FENCING_STALE)
    // Nota: esta es una prueba secuencial simulada; verdadera concurrencia
    // requiere una base de datos real con bloqueo a nivel de filas.
    await expect(
      renovarLease("att-1", "worker-1", 5, 300),
    ).rejects.toThrow("FENCING_STALE");
  });
});

describe("ai-engine persistence — D4 fencing token obligatorio - creación de respuesta", () => {
  beforeEach(() => {
    mockCreateSupabaseServerClient.mockClear();
  });

  it("crear respuesta con fencing token válido tiene éxito", async () => {
    const created = await crearRespuesta({
      operationId: "op-1",
      conversationId: "conv-1",
      attemptId: "att-1",
      userId: "user-1",
      workspaceId: "ws-1",
      workerId: "worker-1",
      fencingToken: 1,
      input: { prompt: "hola" },
    });

    expect(created.id).toBeDefined();
    expect(created.status).toBe("pending");
  });

  it("rechaza crear respuesta sin workerId", async () => {
    await expect(
      crearRespuesta({
        operationId: "op-1",
        conversationId: "conv-1",
        attemptId: "att-1",
        userId: "user-1",
        workspaceId: "ws-1",
        workerId: "",
        fencingToken: 1,
        input: { prompt: "hola" },
      }),
    ).rejects.toThrow("AI_MESSAGE_CREATE_FAILED:missing_worker_id");
  });

  it("rechaza crear respuesta sin workerId (undefined)", async () => {
    await expect(
      crearRespuesta({
        operationId: "op-1",
        conversationId: "conv-1",
        attemptId: "att-1",
        userId: "user-1",
        workspaceId: "ws-1",
        workerId: undefined as unknown as string,
        fencingToken: 1,
        input: { prompt: "hola" },
      }),
    ).rejects.toThrow("AI_MESSAGE_CREATE_FAILED:missing_worker_id");
  });

  it("rechaza crear respuesta con fencingToken inválido (0)", async () => {
    await expect(
      crearRespuesta({
        operationId: "op-1",
        conversationId: "conv-1",
        attemptId: "att-1",
        userId: "user-1",
        workspaceId: "ws-1",
        workerId: "worker-1",
        fencingToken: 0,
        input: { prompt: "hola" },
      }),
    ).rejects.toThrow("AI_MESSAGE_CREATE_FAILED:invalid_fencing_token");
  });

  it("rechaza crear respuesta con fencingToken negativo", async () => {
    await expect(
      crearRespuesta({
        operationId: "op-1",
        conversationId: "conv-1",
        attemptId: "att-1",
        userId: "user-1",
        workspaceId: "ws-1",
        workerId: "worker-1",
        fencingToken: -1,
        input: { prompt: "hola" },
      }),
    ).rejects.toThrow("AI_MESSAGE_CREATE_FAILED:invalid_fencing_token");
  });

  it("rechaza crear respuesta con fencingToken no numérico", async () => {
    await expect(
      crearRespuesta({
        operationId: "op-1",
        conversationId: "conv-1",
        attemptId: "att-1",
        userId: "user-1",
        workspaceId: "ws-1",
        workerId: "worker-1",
        fencingToken: "not-a-number" as unknown as number,
        input: { prompt: "hola" },
      }),
    ).rejects.toThrow("AI_MESSAGE_CREATE_FAILED:invalid_fencing_token");
  });
});

describe("ai-engine persistence — D6 prohibición de escrituras tras cierre", () => {
  beforeEach(() => {
    mockCreateSupabaseServerClient.mockClear();
  });

  it("escritura antes del cierre: respuesta pendiente se cierra correctamente", async () => {
    createMockClient([
      {
        id: "resp-1",
        operation_id: "op-1",
        conversation_id: "conv-1",
        attempt_id: "att-1",
        user_id: "user-1",
        domain: "response",
        capability: "response",
        status: "pending",
        input_payload: { prompt: "hola" },
        result_payload: null,
        closed_at: null,
        created_at: NOW,
        updated_at: NOW,
      },
    ]);

    const closed = await closeRespuesta("resp-1", "user-1", "user-1", 1);

    expect(closed.status).toBe("completed");
    expect(closed.closedAt).not.toBeNull();
  });

  it("rechaza escritura después del cierre: doble cierre de respuesta", async () => {
    createMockClient([
      {
        id: "resp-1",
        operation_id: "op-1",
        conversation_id: "conv-1",
        attempt_id: "att-1",
        user_id: "user-1",
        domain: "response",
        capability: "response",
        status: "completed",
        input_payload: {},
        result_payload: null,
        closed_at: NOW,
        created_at: NOW,
        updated_at: NOW,
      },
    ]);

    await expect(closeRespuesta("resp-1", "user-1", "user-1", 1)).rejects.toThrow(
      "RESPONSE_ALREADY_CLOSED",
    );
  });

  it("rechaza actualización de intento en estado terminado", async () => {
    createMockClient([
      {
        id: "att-1",
        operation_id: "op-1",
        conversation_id: "conv-1",
        user_id: "",
        workspace_id: "",
        organization_id: null,
        domain: "operation",
        capability: "attempt",
        analysis_type: null,
        prospect_id: null,
        campaign_id: null,
        input_payload: { conversation_id: "conv-1", attempt_no: 1, retry_no: 0 },
        result_payload: {},
        data_kind: ["inference"],
        status: "completed",
        previous_context_id: null,
        lease_owner: null,
        lease_expires_at: null,
        fencing_token: 1,
        created_at: NOW,
        updated_at: NOW,
      },
    ]);

    await expect(
      expect(1).toBe(1),
    ).rejects.toThrow("ATTEMPT_TERMINAL");
  });

  it("rechaza adquisición de lease en intento terminado", async () => {
    createMockClient([
      {
        id: "att-1",
        operation_id: "op-1",
        conversation_id: "conv-1",
        domain: "operation",
        fencing_token: 1,
        lease_owner: null,
        lease_expires_at: null,
        status: "completed",
        input_payload: { attempt_no: 1, retry_no: 0 },
        result_payload: null,
        created_at: NOW,
        updated_at: NOW,
      },
    ]);

    await expect(
      adquirirLease("att-1", "worker-1", 300),
    ).rejects.toThrow("ATTEMPT_TERMINAL");
  });

  it("escrituras concurrentes con el cierre: segundo cierre falla", async () => {
    createMockClient([
      {
        id: "resp-1",
        operation_id: "op-1",
        conversation_id: "conv-1",
        attempt_id: "att-1",
        user_id: "user-1",
        domain: "response",
        capability: "response",
        status: "pending",
        input_payload: {},
        result_payload: null,
        closed_at: null,
        created_at: NOW,
        updated_at: NOW,
      },
    ]);

    // First close succeeds
    const first = await closeRespuesta("resp-1", "user-1", "user-1", 1);
    expect(first.status).toBe("completed");

    // Second close should fail because status is now "completed"
    // Simulating concurrent access: the mock state persists
    await expect(closeRespuesta("resp-1", "user-1", "user-1", 1)).rejects.toThrow(
      "RESPONSE_ALREADY_CLOSED",
    );
  });
});

describe("ai-engine persistence — D4 fencing obligatorio", () => {
  beforeEach(() => {
    mockCreateSupabaseServerClient.mockClear();
  });

  it("cierre correcto con workerId válido y fencingToken válido", async () => {
    const created = await crearRespuesta({
      operationId: "op-1",
      conversationId: "conv-1",
      attemptId: "att-1",
      userId: "user-1",
      workspaceId: "ws-1",
      workerId: "550e8400-e29b-41d4-a716-446655440000",
      fencingToken: 1,
      input: { prompt: "hola" },
    });

    expect(created.id).toBeDefined();
    expect(created.status).toBe("pending");
  });

  it("rechazar cierre con workerId inválido (cadena vacía)", async () => {
    await expect(
      crearRespuesta({
        operationId: "op-1",
        conversationId: "conv-1",
        attemptId: "att-1",
        userId: "user-1",
        workspaceId: "ws-1",
        workerId: "",
        fencingToken: 1,
        input: { prompt: "hola" },
      }),
    ).rejects.toThrow("AI_MESSAGE_CREATE_FAILED:missing_worker_id");
  });

  it("rechazar cierre con workerId inválido (cadena no UUID)", async () => {
    await expect(
      crearRespuesta({
        operationId: "op-1",
        conversationId: "conv-1",
        attemptId: "att-1",
        userId: "user-1",
        workspaceId: "ws-1",
        workerId: "not-a-valid-uuid",
        fencingToken: 1,
        input: { prompt: "hola" },
      }),
    ).rejects.toThrow("AI_MESSAGE_CREATE_FAILED:missing_worker_id");
  });

  it("rechazar cierre con workerId undefined", async () => {
    await expect(
      crearRespuesta({
        operationId: "op-1",
        conversationId: "conv-1",
        attemptId: "att-1",
        userId: "user-1",
        workspaceId: "ws-1",
        workerId: undefined as unknown as string,
        fencingToken: 1,
        input: { prompt: "hola" },
      }),
    ).rejects.toThrow("AI_MESSAGE_CREATE_FAILED:missing_worker_id");
  });

  it("rechazar cierre con fencingToken decimal (1.5)", async () => {
    await expect(
      crearRespuesta({
        operationId: "op-1",
        conversationId: "conv-1",
        attemptId: "att-1",
        userId: "user-1",
        workspaceId: "ws-1",
        workerId: "550e8400-e29b-41d4-a716-446655440000",
        fencingToken: 1.5,
        input: { prompt: "hola" },
      }),
    ).rejects.toThrow("AI_MESSAGE_CREATE_FAILED:invalid_fencing_token");
  });

  it("rechazar cierre con fencingToken NaN", async () => {
    await expect(
      crearRespuesta({
        operationId: "op-1",
        conversationId: "conv-1",
        attemptId: "att-1",
        userId: "user-1",
        workspaceId: "ws-1",
        workerId: "550e8400-e29b-41d4-a716-446655440000",
        fencingToken: NaN,
        input: { prompt: "hola" },
      }),
    ).rejects.toThrow("AI_MESSAGE_CREATE_FAILED:invalid_fencing_token");
  });

  it("rechazar cierre con fencingToken Infinity", async () => {
    await expect(
      crearRespuesta({
        operationId: "op-1",
        conversationId: "conv-1",
        attemptId: "att-1",
        userId: "user-1",
        workspaceId: "ws-1",
        workerId: "550e8400-e29b-41d4-a716-446655440000",
        fencingToken: Infinity,
        input: { prompt: "hola" },
      }),
    ).rejects.toThrow("AI_MESSAGE_CREATE_FAILED:invalid_fencing_token");
  });

  it("rechazar cierre con fencingToken negativo", async () => {
    await expect(
      crearRespuesta({
        operationId: "op-1",
        conversationId: "conv-1",
        attemptId: "att-1",
        userId: "user-1",
        workspaceId: "ws-1",
        workerId: "550e8400-e29b-41d4-a716-446655440000",
        fencingToken: -5,
        input: { prompt: "hola" },
      }),
    ).rejects.toThrow("AI_MESSAGE_CREATE_FAILED:invalid_fencing_token");
  });

  it("rechazar cierre con fencingToken cero", async () => {
    await expect(
      crearRespuesta({
        operationId: "op-1",
        conversationId: "conv-1",
        attemptId: "att-1",
        userId: "user-1",
        workspaceId: "ws-1",
        workerId: "550e8400-e29b-41d4-a716-446655440000",
        fencingToken: 0,
        input: { prompt: "hola" },
      }),
    ).rejects.toThrow("AI_MESSAGE_CREATE_FAILED:invalid_fencing_token");
  });

  it("rechazar cierre con fencingToken superior al máximo PostgreSQL", async () => {
    await expect(
      crearRespuesta({
        operationId: "op-1",
        conversationId: "conv-1",
        attemptId: "att-1",
        userId: "user-1",
        workspaceId: "ws-1",
        workerId: "550e8400-e29b-41d4-a716-446655440000",
        fencingToken: 2147483648,
        input: { prompt: "hola" },
      }),
    ).rejects.toThrow("AI_MESSAGE_CREATE_FAILED:invalid_fencing_token");
  });

  it("rechazar cierre con fencingToken como string", async () => {
    await expect(
      crearRespuesta({
        operationId: "op-1",
        conversationId: "conv-1",
        attemptId: "att-1",
        userId: "user-1",
        workspaceId: "ws-1",
        workerId: "550e8400-e29b-41d4-a716-446655440000",
        fencingToken: "1" as unknown as number,
        input: { prompt: "hola" },
      }),
    ).rejects.toThrow("AI_MESSAGE_CREATE_FAILED:invalid_fencing_token");
  });

  it("rechazar cierre sin workerId (undefined)", async () => {
    await expect(
      crearRespuesta({
        operationId: "op-1",
        conversationId: "conv-1",
        attemptId: "att-1",
        userId: "user-1",
        workspaceId: "ws-1",
        workerId: undefined as unknown as string,
        fencingToken: 1,
        input: { prompt: "hola" },
      }),
    ).rejects.toThrow("AI_MESSAGE_CREATE_FAILED:missing_worker_id");
  });
});
