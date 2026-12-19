import assert from "node:assert/strict";
import { describe, it, test } from "node:test";

// ============================================================
// Pruebas UNITARIAS — Ciclo de vida de Idempotency-Key con
// clasificación de errores etapa 5T (UNCERTAIN/RETRYABLE/FAILED/SUCCEEDED)
// Estas pruebas verifican que errores ambiguos (5xx, 429, red, timeout)
// conservan el UUID y los parámetros, y que solo errores 4xx demostrados
// como previos al débito liberan la clave.
// ============================================================

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function esUUIDValido(valor: string | null | undefined): valor is string {
  return typeof valor === "string" && UUID_REGEX.test(valor);
}

// --- Simulación de generateLeads.service.ts ---
function construirErrorDesdeRespuesta(
  status: number,
  mensaje: string,
  opciones?: { isRetryable?: boolean; isUncertain?: boolean }
): Error & {
  isNetworkError?: boolean;
  isRetryable?: boolean;
  isUncertain?: boolean;
  status?: number;
} {
  const error: Error & {
    isNetworkError?: boolean;
    isRetryable?: boolean;
    isUncertain?: boolean;
    status?: number;
  } = new Error(mensaje);
  error.isNetworkError = false;
  error.status = status;
  if (opciones?.isRetryable !== undefined) {
    error.isRetryable = opciones.isRetryable;
  }
  if (opciones?.isUncertain !== undefined) {
    error.isUncertain = opciones.isUncertain;
  }
  return error;
}

function construirErrorDeRed(): Error & { isNetworkError?: boolean } {
  const error: Error & { isNetworkError?: boolean } = new TypeError(
    "Failed to fetch"
  );
  error.isNetworkError = true;
  return error;
}

function construirAbortError(): Error & { name: string } {
  const error: Error & { name: string } = new Error("The operation was aborted");
  error.name = "AbortError";
  return error;
}

function construirErrorOperacionYaCerrada(): Error & {
  code?: string;
  status?: number;
} {
  const error = new Error("OPERATION_ALREADY_SETTLED") as Error & {
    code?: string;
    status?: number;
  };
  error.code = "OPERATION_ALREADY_SETTLED";
  error.status = 409;
  return error;
}

function construirErrorOperacionYaReembolsada(): Error & {
  code?: string;
  status?: number;
} {
  const error = new Error("OPERATION_ALREADY_REFUNDED") as Error & {
    code?: string;
    status?: number;
  };
  error.code = "OPERATION_ALREADY_REFUNDED";
  error.status = 409;
  return error;
}

function esErrorIncertido(error: unknown): boolean {
  const e = error as Error & {
    isNetworkError?: boolean;
    isRetryable?: boolean;
    isUncertain?: boolean;
    status?: number;
  };

  // isRetryable explícito del servicio → no es incierto (es retryable)
  if (e.isRetryable === true) return false;

  // Errores de red, timeout, AbortError → UNCERTAIN
  if (e.isNetworkError === true) return true;
  if (e.name === "AbortError") return true;

  // HTTP 5xx → UNCERTAIN
  if (e.status !== undefined && e.status >= 500 && e.status < 600) return true;

  // isUncertain explícito del servicio → UNCERTAIN
  if (e.isUncertain === true) return true;

  // 4xx sin evidencia de ser previo al débito → UNCERTAIN por seguridad
  if (e.status !== undefined && e.status >= 400 && e.status < 500) return true;

  return false;
}

function esErrorRetryable(error: unknown): boolean {
  const e = error as Error & {
    isRetryable?: boolean;
    status?: number;
  };
  return e.isRetryable === true || e.status === 429;
}

function esErrorFallido(error: unknown): boolean {
  // Solo FAILED si es 4xx y NO es incierto ni retryable
  const e = error as Error & { status?: number };
  return (
    e.status !== undefined &&
    e.status >= 400 &&
    e.status < 500 &&
    !esErrorIncertido(e)
  );
}

// --- Simulación de la lógica de handleGenerate en LeadGeneratorPanel (etapa 5T) ---
type ActionState = "idle" | "pending" | "uncertain" | "retryable" | "succeeded" | "failed";

interface AccionEnCurso {
  idempotencyKey: string | null;
  niche: string | null;
  location: string | null;
  quantity: number | null;
}

class SimuladorPanel {
  state: ActionState = "idle";
  accion: AccionEnCurso = {
    idempotencyKey: null,
    niche: null,
    location: null,
    quantity: null,
  };
  errores: string[] = [];
  exitos: number = 0;
  llamadasFetch: Array<{ key: string; niche: string; location: string; quantity: number }> = [];

  async generar(
    niche: string,
    location: string,
    quantity: number,
    fetchFn: (key: string) => Promise<void>
  ): Promise<void> {
    const esReintento =
      this.state === "pending" ||
      this.state === "uncertain" ||
      this.state === "retryable";

    let currentKey: string;
    let currentNiche: string;
    let currentLocation: string;
    let currentQuantity: number;

    if (esReintento && this.accion.idempotencyKey) {
      // Reutilizar UUID y parámetros originales (resultado incierto, retryable o pendiente)
      currentKey = this.accion.idempotencyKey;
      currentNiche = this.accion.niche ?? niche;
      currentLocation = this.accion.location ?? location;
      currentQuantity = this.accion.quantity ?? quantity;
    } else {
      // Nueva acción deliberada: generar UUID nuevo y usar parámetros actuales
      currentKey = crypto.randomUUID();
      currentNiche = niche;
      currentLocation = location;
      currentQuantity = quantity;

      this.accion = {
        idempotencyKey: currentKey,
        niche: currentNiche,
        location: currentLocation,
        quantity: currentQuantity,
      };
    }

    this.llamadasFetch.push({
      key: currentKey,
      niche: currentNiche,
      location: currentLocation,
      quantity: currentQuantity,
    });

    this.state = "pending";

    try {
      await fetchFn(currentKey);
      this.state = "succeeded";
      this.exitos++;
    } catch (error) {
      const esOperacionYaCerrada =
        (error as Error & { code?: string }).code === "OPERATION_ALREADY_SETTLED" ||
        (error as Error & { code?: string }).code === "OPERATION_ALREADY_REFUNDED";

      if (esOperacionYaCerrada) {
        // OPERATION_ALREADY_SETTLED: operación cerrada terminalmente.
        // Estado "failed" permite liberar UUID y iniciar nueva acción.
        this.state = "failed";
      } else if (esErrorIncertido(error)) {
        this.state = "uncertain";
      } else if (esErrorRetryable(error)) {
        this.state = "retryable";
      } else if (esErrorFallido(error)) {
        this.state = "failed";
      } else {
        // Por seguridad, cualquier error no clasificado → UNCERTAIN
        this.state = "uncertain";
      }
      this.errores.push((error as Error).message);
    }
  }

  reiniciar() {
    // Bloqueado cuando existe una operación incierta o retryable sin resolver
    if (this.state === "uncertain" || this.state === "retryable") {
      return;
    }
    this.state = "idle";
    this.accion = { idempotencyKey: null, niche: null, location: null, quantity: null };
    this.errores = [];
  }
}

describe("Ciclo de vida de Idempotency-Key — clasificación de errores etapa 5T", () => {
  // 1. Primera acción: genera UUID-A
  test("1. Primera acción genera UUID-A válido", async () => {
    const sim = new SimuladorPanel();
    let claveEnviada = "";

    await sim.generar("Dentistas", "Madrid", 7, async (key) => {
      claveEnviada = key;
    });

    assert.ok(esUUIDValido(claveEnviada), "Debe ser UUID v4 válido");
    assert.strictEqual(sim.state, "succeeded");
    assert.ok(esUUIDValido(sim.accion.idempotencyKey));
    assert.strictEqual(sim.accion.idempotencyKey, claveEnviada);
  });

  // 2. Petición inicial: envía UUID-A como Idempotency-Key
  test("2. Petición inicial envía UUID como Idempotency-Key", async () => {
    const sim = new SimuladorPanel();
    let claveEnviada = "";

    await sim.generar("Dentistas", "Madrid", 7, async (key) => {
      claveEnviada = key;
    });

    assert.ok(esUUIDValido(claveEnviada), "El UUID enviado debe ser válido");
    assert.strictEqual(sim.accion.idempotencyKey, claveEnviada);
    assert.strictEqual(sim.state, "succeeded");
  });

  // 3. Timeout después de enviar: conserva UUID-A
  test("3. Timeout conserva UUID-A (estado uncertain)", async () => {
    const sim = new SimuladorPanel();

    await sim.generar("Dentistas", "Madrid", 7, async (key) => {
      throw construirErrorDeRed(); // Simular timeout/error de red
    });

    assert.strictEqual(sim.state, "uncertain");
    assert.ok(esUUIDValido(sim.accion.idempotencyKey), "UUID-A debe conservarse");
  });

  // 4. AbortError conserva UUID-A
  test("4. AbortError conserva UUID-A (estado uncertain)", async () => {
    const sim = new SimuladorPanel();

    await sim.generar("Dentistas", "Madrid", 7, async () => {
      throw construirAbortError();
    });

    assert.strictEqual(sim.state, "uncertain");
    assert.ok(esUUIDValido(sim.accion.idempotencyKey), "UUID-A debe conservarse tras AbortError");
  });

  // 5. Error de red conserva UUID-A
  test("5. Error de red conserva UUID-A (estado uncertain)", async () => {
    const sim = new SimuladorPanel();

    let claveEnviada = "";
    await sim.generar("Dentistas", "Madrid", 7, async (key) => {
      claveEnviada = key;
      throw construirErrorDeRed();
    });

    assert.ok(esUUIDValido(claveEnviada));
    assert.strictEqual(sim.state, "uncertain");
    assert.strictEqual(sim.accion.idempotencyKey, claveEnviada);
  });

  // 6. HTTP 500 conserva UUID-A
  test("6. HTTP 500 conserva UUID-A (estado uncertain)", async () => {
    const sim = new SimuladorPanel();

    await sim.generar("Dentistas", "Madrid", 7, async () => {
      throw construirErrorDesdeRespuesta(500, "Internal Server Error", { isUncertain: true });
    });

    assert.strictEqual(sim.state, "uncertain");
    assert.ok(esUUIDValido(sim.accion.idempotencyKey), "UUID-A debe conservarse tras 500");
  });

  // 7. HTTP 502 conserva UUID-A
  test("7. HTTP 502 conserva UUID-A (estado uncertain)", async () => {
    const sim = new SimuladorPanel();

    await sim.generar("Dentistas", "Madrid", 7, async () => {
      throw construirErrorDesdeRespuesta(502, "Bad Gateway", { isUncertain: true });
    });

    assert.strictEqual(sim.state, "uncertain");
    assert.ok(esUUIDValido(sim.accion.idempotencyKey), "UUID-A debe conservarse tras 502");
  });

  // 8. HTTP 503 conserva UUID-A
  test("8. HTTP 503 conserva UUID-A (estado uncertain)", async () => {
    const sim = new SimuladorPanel();

    await sim.generar("Dentistas", "Madrid", 7, async () => {
      throw construirErrorDesdeRespuesta(503, "Service Unavailable", { isUncertain: true });
    });

    assert.strictEqual(sim.state, "uncertain");
    assert.ok(esUUIDValido(sim.accion.idempotencyKey), "UUID-A debe conservarse tras 503");
  });

  // 9. HTTP 504 conserva UUID-A
  test("9. HTTP 504 conserva UUID-A (estado uncertain)", async () => {
    const sim = new SimuladorPanel();

    await sim.generar("Dentistas", "Madrid", 7, async () => {
      throw construirErrorDesdeRespuesta(504, "Gateway Timeout", { isUncertain: true });
    });

    assert.strictEqual(sim.state, "uncertain");
    assert.ok(esUUIDValido(sim.accion.idempotencyKey), "UUID-A debe conservarse tras 504");
  });

  // 10. HTTP 429 conserva UUID-A
  test("10. HTTP 429 conserva UUID-A (estado retryable)", async () => {
    const sim = new SimuladorPanel();

    await sim.generar("Dentistas", "Madrid", 7, async () => {
      throw construirErrorDesdeRespuesta(429, "Too Many Requests", { isRetryable: true });
    });

    assert.strictEqual(sim.state, "retryable");
    assert.ok(esUUIDValido(sim.accion.idempotencyKey), "UUID-A debe conservarse tras 429");
  });

  // 11. Reintento tras error incierto/temporal reutiliza UUID y parámetros originales
  test("11. Reintento tras error incierto reutiliza UUID y parámetros originales", async () => {
    const sim = new SimuladorPanel();
    const uuidA = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";

    // Primera acción con error incierto
    sim.accion = {
      idempotencyKey: uuidA,
      niche: "Dentistas",
      location: "Madrid",
      quantity: 7,
    };
    sim.state = "uncertain";

    let claveEnviada = "";
    let nichoEnviado = "";
    let ubicacionEnviada = "";
    let cantidadEnviada = 0;

    // Interceptar para capturar parámetros enviados en el reintento
    await sim.generar("Arquitectos", "Barcelona", 20, async (key) => {
      claveEnviada = key;
      nichoEnviado = sim.accion.niche!;
      ubicacionEnviada = sim.accion.location!;
      cantidadEnviada = sim.accion.quantity!;
    });

    assert.strictEqual(claveEnviada, uuidA, "Reintento debe usar el mismo UUID-A");
    assert.strictEqual(nichoEnviado, "Dentistas", "Debe usar nicho original");
    assert.strictEqual(ubicacionEnviada, "Madrid", "Debe usar ubicación original");
    assert.strictEqual(cantidadEnviada, 7, "Debe usar cantidad original");
  });

  // 12. Error 4xx sin evidencia de ser previo al débito conserva UUID (estado uncertain)
  test("12. Error 4xx ambiguo conserva UUID (estado uncertain)", async () => {
    const sim = new SimuladorPanel();

    // 400 sin bandera de "previo al débito" → UNCERTAIN por seguridad
    // El frontend no puede demostrar que el error ocurrió antes del débito
    await sim.generar("Dentistas", "Madrid", 7, async () => {
      const err = new Error("MISSING_IDEMPOTENCY_KEY");
      (err as Error & { status?: number }).status = 400;
      throw err;
    });

    assert.strictEqual(sim.state, "uncertain");
    const claveA = sim.accion.idempotencyKey;
    assert.ok(esUUIDValido(claveA), "UUID-A debe conservarse ante 4xx sin evidencia de ser previo al débito");

    // Tras estado uncertain, un reintento usa el mismo UUID (no se puede iniciar nueva acción)
    let claveReintento = "";
    await sim.generar("Dentistas", "Madrid", 7, async (key) => {
      claveReintento = key;
    });
    assert.strictEqual(claveReintento, claveA, "Reintento tras 4xx ambiguo debe reusar UUID-A");

    // Para iniciar una acción nueva tras uncertain, debe reiniciarse el estado primero
    sim.reiniciar();
    assert.strictEqual(sim.state, "idle");
    assert.strictEqual(sim.accion.idempotencyKey, null);

    // Nueva acción deliberada tras reinicio → UUID nuevo
    await sim.generar("Arquitectos", "Barcelona", 20, async () => {});
    const claveB = sim.accion.idempotencyKey;
    assert.ok(esUUIDValido(claveB));
    assert.notStrictEqual(claveB, claveA, "Nueva acción tras reinicio genera UUID diferente");
    assert.strictEqual(sim.state, "succeeded");
  });

  // 13. Error 4xx ambiguo conserva UUID
  test("13. Error 4xx ambiguo conserva UUID (estado uncertain)", async () => {
    const sim = new SimuladorPanel();

    // 4xx con isUncertain=true → conservar UUID
    await sim.generar("Dentistas", "Madrid", 7, async () => {
      throw construirErrorDesdeRespuesta(400, "Ambiguous error", { isUncertain: true });
    });

    assert.strictEqual(sim.state, "uncertain");
    assert.ok(esUUIDValido(sim.accion.idempotencyKey), "UUID-A debe conservarse ante 4xx ambiguo");
  });

  // 14. Éxito confirmado permite una nueva operación con UUID nuevo
  test("14. Éxito confirmado permite nueva operación con UUID nuevo", async () => {
    const sim = new SimuladorPanel();

    await sim.generar("Dentistas", "Madrid", 7, async () => {});
    const claveA = sim.accion.idempotencyKey;
    assert.ok(esUUIDValido(claveA));
    assert.strictEqual(sim.state, "succeeded");

    await sim.generar("Arquitectos", "Barcelona", 20, async () => {});
    const claveB = sim.accion.idempotencyKey;
    assert.ok(esUUIDValido(claveB));
    assert.notStrictEqual(claveB, claveA, "Nueva acción debe generar UUID diferente");
    assert.strictEqual(sim.state, "succeeded");
  });

  // 15. Doble clic no crea dos operaciones
  test("15. Doble clic no genera dos identidades para misma acción", async () => {
    const sim = new SimuladorPanel();

    let clave1 = "";
    let clave2 = "";
    let resolve1: (() => void) | null = null;
    let resolve2: (() => void) | null = null;

    const promesa1 = new Promise<void>((resolve) => { resolve1 = resolve; });
    const promesa2 = new Promise<void>((resolve) => { resolve2 = resolve; });

    // Primera llamada: se queda esperando en fetchFn (promesa1)
    const p1 = sim.generar("Dentistas", "Madrid", 7, async (key) => {
      clave1 = key;
      await promesa1;
    });

    // Esperar a que la primera llamada haya establecido el estado pending
    await new Promise((r) => setTimeout(r, 10));

    // Segunda llamada mientras la primera está en pending
    const p2 = sim.generar("Dentistas", "Madrid", 7, async (key) => {
      clave2 = key;
      await promesa2;
    });

    // Resolver ambas
    resolve1!();
    resolve2!();

    await p1;
    await p2;

    assert.strictEqual(clave1, clave2, "Ambas llamadas deben usar el mismo UUID");
    assert.strictEqual(sim.state, "succeeded");
    assert.ok(esUUIDValido(clave1));
  });

  // 16. Cambiar parámetros durante estado incierto no crea otra operación ni modifica parámetros del reintento
  test("16. Cambio de parámetros durante incierto no crea otra operación", async () => {
    const sim = new SimuladorPanel();
    const uuidA = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";

    sim.accion = {
      idempotencyKey: uuidA,
      niche: "Dentistas",
      location: "Madrid",
      quantity: 7,
    };
    sim.state = "uncertain";

    let claveEnviada = "";
    await sim.generar("Arquitectos", "Barcelona", 20, async (key) => {
      claveEnviada = key;
    });

    assert.strictEqual(claveEnviada, uuidA, "UUID no debe cambiar aunque los parámetros cambien");
    assert.ok(esUUIDValido(sim.accion.idempotencyKey));
    assert.strictEqual(sim.accion.idempotencyKey, uuidA);
    // Los parámetros internos no se sobrescriben con los nuevos
    assert.strictEqual(sim.accion.niche, "Dentistas");
    assert.strictEqual(sim.accion.location, "Madrid");
    assert.strictEqual(sim.accion.quantity, 7);
  });

  // 17. reiniciarAccion desde uncertain NO resetea el estado ni la UUID
  test("17. reiniciarAccion bloqueado desde uncertain (UUID preservado)", async () => {
    const sim = new SimuladorPanel();
    const uuidA = "cccccccc-cccc-cccc-cccc-cccccccccccc";

    sim.accion = {
      idempotencyKey: uuidA,
      niche: "Dentistas",
      location: "Madrid",
      quantity: 7,
    };
    sim.state = "uncertain";

    // Intentar reiniciar: debe ser bloqueado
    sim.reiniciar();

    assert.strictEqual(sim.state, "uncertain", "Estado no debe cambiar a idle");
    assert.strictEqual(sim.accion.idempotencyKey, uuidA, "UUID no debe liberarse");
    assert.strictEqual(sim.accion.niche, "Dentistas", "Parámetros no deben limpiarse");
  });

  // 18. reiniciarAccion desde retryable NO resetea el estado ni la UUID
  test("18. reiniciarAccion bloqueado desde retryable (UUID preservado)", async () => {
    const sim = new SimuladorPanel();
    const uuidA = "dddddddd-dddd-dddd-dddd-dddddddddddd";

    sim.accion = {
      idempotencyKey: uuidA,
      niche: "Psicólogos",
      location: "Barcelona",
      quantity: 3,
    };
    sim.state = "retryable";

    sim.reiniciar();

    assert.strictEqual(sim.state, "retryable", "Estado no debe cambiar a idle");
    assert.strictEqual(sim.accion.idempotencyKey, uuidA, "UUID no debe liberarse");
    assert.strictEqual(sim.accion.niche, "Psicólogos", "Parámetros no deben limpiarse");
  });

  // 19. reiniciarAccion desde idle SÍ resetea el estado
  test("19. reiniciarAccion permitido desde idle", async () => {
    const sim = new SimuladorPanel();

    sim.state = "idle";
    sim.accion.idempotencyKey = "eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee";

    sim.reiniciar();

    assert.strictEqual(sim.state, "idle");
    assert.strictEqual(sim.accion.idempotencyKey, null);
    assert.strictEqual(sim.accion.niche, null);
    assert.strictEqual(sim.accion.location, null);
    assert.strictEqual(sim.accion.quantity, null);
  });

  // 20. reiniciarAccion desde failed SÍ resetea el estado (error definitivo previo al débito)
  test("20. reiniciarAccion permitido desde failed", async () => {
    const sim = new SimuladorPanel();
    const uuidA = "ffffffff-ffff-ffff-ffff-ffffffffffff";

    sim.accion = {
      idempotencyKey: uuidA,
      niche: "Arquitectos",
      location: "Valencia",
      quantity: 5,
    };
    sim.state = "failed";

    sim.reiniciar();

    assert.strictEqual(sim.state, "idle", "Estado debe cambiar a idle tras fallo definitivo");
    assert.strictEqual(sim.accion.idempotencyKey, null, "UUID debe liberarse tras fallo definitivo");
  });

  // 21. reiniciarAccion desde succeeded SÍ resetea el estado
  test("21. reiniciarAccion permitido desde succeeded", async () => {
    const sim = new SimuladorPanel();
    const uuidA = "11111111-1111-1111-1111-111111111111";

    sim.accion = {
      idempotencyKey: uuidA,
      niche: "Ingenieros",
      location: "Sevilla",
      quantity: 10,
    };
    sim.state = "succeeded";

    sim.reiniciar();

    assert.strictEqual(sim.state, "idle", "Estado debe cambiar a idle tras éxito");
    assert.strictEqual(sim.accion.idempotencyKey, null, "UUID debe liberarse tras éxito");
  });

  // 22. OPERATION_ALREADY_SETTLED se reconoce como terminal (estado "failed", no incierto ni retryable)
  test("22. OPERATION_ALREADY_SETTLED es terminal: estado failed, ni uncertain ni retryable", async () => {
    const sim = new SimuladorPanel();

    await sim.generar("Dentistas", "Madrid", 7, async () => {
      throw construirErrorOperacionYaCerrada();
    });

    assert.strictEqual(sim.state, "failed", "OPERATION_ALREADY_SETTLED debe poner estado failed");
    assert.ok(esUUIDValido(sim.accion.idempotencyKey), "UUID debe conservarse en estado failed");
  });

  // 23. OPERATION_ALREADY_SETTLED no es incierto ni retryable
  test("23. OPERATION_ALREADY_SETTLED no se clasifica como incierto ni retryable", async () => {
    const sim = new SimuladorPanel();

    await sim.generar("Dentistas", "Madrid", 7, async () => {
      throw construirErrorOperacionYaCerrada();
    });

    assert.strictEqual(sim.state, "failed");
    assert.notStrictEqual(sim.state, "uncertain");
    assert.notStrictEqual(sim.state, "retryable");
  });

  // 24. reiniciarAccion desde failed (tras OPERATION_ALREADY_SETTLED) SÍ resetea y libera UUID
  test("24. reiniciarAccion liberado tras OPERATION_ALREADY_SETTLED (estado failed)", async () => {
    const sim = new SimuladorPanel();
    const uuidA = "22222222-2222-2222-2222-222222222222";

    sim.accion = {
      idempotencyKey: uuidA,
      niche: "Dentistas",
      location: "Madrid",
      quantity: 7,
    };
    sim.state = "failed";

    sim.reiniciar();

    assert.strictEqual(sim.state, "idle", "Estado debe cambiar a idle tras reinicio");
    assert.strictEqual(sim.accion.idempotencyKey, null, "UUID debe liberarse tras reinicio");
    assert.strictEqual(sim.accion.niche, null, "Parámetros deben limpiarse tras reinicio");
    assert.strictEqual(sim.accion.location, null);
    assert.strictEqual(sim.accion.quantity, null);
  });

  // 25. Nueva generación tras OPERATION_ALREADY_SETTLED usa UUID distinto (no reutiliza la cerrada)
  test("25. Nueva generación tras OPERATION_ALREADY_SETTLED genera UUID distinto", async () => {
    const sim = new SimuladorPanel();

    // Primera acción termina con OPERATION_ALREADY_SETTLED
    await sim.generar("Dentistas", "Madrid", 7, async () => {
      throw construirErrorOperacionYaCerrada();
    });
    const uuidCerrado = sim.accion.idempotencyKey;
    assert.ok(esUUIDValido(uuidCerrado));

    // reiniciar para liberar la identidad
    sim.reiniciar();

    // Nueva acción deliberada → UUID nuevo
    let claveNueva = "";
    await sim.generar("Arquitectos", "Barcelona", 20, async (key) => {
      claveNueva = key;
    });

    assert.ok(esUUIDValido(claveNueva));
    assert.notStrictEqual(claveNueva, uuidCerrado, "Nueva UUID debe ser diferente de la operación cerrada");
    assert.strictEqual(sim.state, "succeeded");
  });

  // 26. OPERATION_ALREADY_SETTLED no conserva UUID para reintento automático (estado failed no es reintento)
  test("26. Tras OPERATION_ALREADY_SETTLED, siguiente acción no reusa UUID de la operación cerrada", async () => {
    const sim = new SimuladorPanel();

    await sim.generar("Dentistas", "Madrid", 7, async () => {
      throw construirErrorOperacionYaCerrada();
    });
    const uuidCerrado = sim.accion.idempotencyKey;

    // Estado es "failed", por tanto NO es reintento (esReintento es false para failed)
    let claveReintento = "";
    await sim.generar("Arquitectos", "Barcelona", 20, async (key) => {
      claveReintento = key;
    });

    assert.notStrictEqual(claveReintento, uuidCerrado, "No debe reusar UUID de operación cerrada");
    assert.strictEqual(sim.state, "succeeded");
  });

  // 27. OPERATION_ALREADY_REFUNDED se reconoce como terminal (estado "failed", no incierto ni retryable)
  test("27. OPERATION_ALREADY_REFUNDED es terminal: estado failed, ni uncertain ni retryable", async () => {
    const sim = new SimuladorPanel();

    await sim.generar("Dentistas", "Madrid", 7, async () => {
      throw construirErrorOperacionYaReembolsada();
    });

    assert.strictEqual(sim.state, "failed", "OPERATION_ALREADY_REFUNDED debe poner estado failed");
    assert.ok(esUUIDValido(sim.accion.idempotencyKey), "UUID debe conservarse en estado failed");
  });

  // 28. OPERATION_ALREADY_REFUNDED no se clasifica como incierto ni retryable
  test("28. OPERATION_ALREADY_REFUNDED no se clasifica como incierto ni retryable", async () => {
    const sim = new SimuladorPanel();

    await sim.generar("Dentistas", "Madrid", 7, async () => {
      throw construirErrorOperacionYaReembolsada();
    });

    assert.strictEqual(sim.state, "failed");
    assert.notStrictEqual(sim.state, "uncertain");
    assert.notStrictEqual(sim.state, "retryable");
  });

  // 29. reiniciarAccion desde failed (tras OPERATION_ALREADY_REFUNDED) SÍ resetea y libera UUID
  test("29. reiniciarAccion liberado tras OPERATION_ALREADY_REFUNDED (estado failed)", async () => {
    const sim = new SimuladorPanel();
    const uuidA = "33333333-3333-3333-3333-333333333333";

    sim.accion = {
      idempotencyKey: uuidA,
      niche: "Dentistas",
      location: "Madrid",
      quantity: 7,
    };
    sim.state = "failed";

    sim.reiniciar();

    assert.strictEqual(sim.state, "idle", "Estado debe cambiar a idle tras reinicio");
    assert.strictEqual(sim.accion.idempotencyKey, null, "UUID debe liberarse tras reinicio");
    assert.strictEqual(sim.accion.niche, null, "Parámetros deben limpiarse tras reinicio");
    assert.strictEqual(sim.accion.location, null);
    assert.strictEqual(sim.accion.quantity, null);
  });

  // 30. Nueva generación tras OPERATION_ALREADY_REFUNDED usa UUID distinto
  test("30. Nueva generación tras OPERATION_ALREADY_REFUNDED genera UUID distinto", async () => {
    const sim = new SimuladorPanel();

    await sim.generar("Dentistas", "Madrid", 7, async () => {
      throw construirErrorOperacionYaReembolsada();
    });
    const uuidCerrado = sim.accion.idempotencyKey;
    assert.ok(esUUIDValido(uuidCerrado));

    sim.reiniciar();

    let claveNueva = "";
    await sim.generar("Arquitectos", "Barcelona", 20, async (key) => {
      claveNueva = key;
    });

    assert.ok(esUUIDValido(claveNueva));
    assert.notStrictEqual(claveNueva, uuidCerrado, "Nueva UUID debe ser diferente de la operación reembolsada");
    assert.strictEqual(sim.state, "succeeded");
  });

  // 31. Tras OPERATION_ALREADY_REFUNDED, siguiente acción no reusa UUID de la operación reembolsada
  test("31. Tras OPERATION_ALREADY_REFUNDED, siguiente acción no reusa UUID de operación reembolsada", async () => {
    const sim = new SimuladorPanel();

    await sim.generar("Dentistas", "Madrid", 7, async () => {
      throw construirErrorOperacionYaReembolsada();
    });
    const uuidReembolsado = sim.accion.idempotencyKey;

    let claveSiguiente = "";
    await sim.generar("Arquitectos", "Barcelona", 20, async (key) => {
      claveSiguiente = key;
    });

    assert.notStrictEqual(claveSiguiente, uuidReembolsado, "No debe reusar UUID de operación reembolsada");
    assert.strictEqual(sim.state, "succeeded");
  });

  // 32. Error 409 OPERATION_ALREADY_REFUNDED libera la clave de idempotencia
  test("32. Error 409 OPERATION_ALREADY_REFUNDED libera la clave de idempotencia", async () => {
    const sim = new SimuladorPanel();

    await sim.generar("Dentistas", "Madrid", 7, async () => {
      throw construirErrorOperacionYaReembolsada();
    });

    assert.strictEqual(sim.state, "failed");
    const claveLiberada = sim.accion.idempotencyKey;
    assert.ok(esUUIDValido(claveLiberada), "UUID debe conservarse en estado failed");

    // Tras liberar con reiniciarAccion, la clave debe ser null
    sim.reiniciar();
    assert.strictEqual(sim.accion.idempotencyKey, null, "UUID debe liberarse tras reiniciarAccion desde failed");
  });
});
