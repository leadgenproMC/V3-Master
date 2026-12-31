import {
  describe,
  it,
  expect,
  beforeEach,
  afterEach,
} from "vitest";

import {
  ContactEnrichmentService,
} from "../services/contact-enrichment.service";
import type {
  DnsResolver,
  HttpTransport,
  HttpRequestOptions,
  HttpResponse,
  EnrichmentResult,
} from "../services/contact-enrichment.service";

// ============================================================================
// Mock DNS Resolver
// ============================================================================

class MockDnsResolver implements DnsResolver {
  private records: Map<string, string[]> = new Map();
  public resolveCalls: string[] = [];

  set(hostname: string, ips: string[]): void {
    this.records.set(hostname, ips);
  }

  remove(hostname: string): void {
    this.records.delete(hostname);
  }

  async resolve(hostname: string): Promise<string[]> {
    this.resolveCalls.push(hostname);
    const ips = this.records.get(hostname);
    if (ips === undefined) {
      throw new Error(`DNS_NOT_FOUND: ${hostname}`);
    }
    return [...ips];
  }

  clear(): void {
    this.records.clear();
    this.resolveCalls = [];
  }
}

// ============================================================================
// Mock HTTP Transport
// ============================================================================

class MockHttpTransport implements HttpTransport {
  public requests: HttpRequestOptions[] = [];
  public responses: Map<string, HttpResponse> = new Map();
  public shouldFail: boolean = false;
  public failError: Error = new Error("TRANSPORT_ERROR");
  public timeoutResponse: boolean = false;

  setResponse(url: string, response: HttpResponse): void {
    this.responses.set(url, response);
  }

  clearResponses(): void {
    this.responses.clear();
  }

  async request(options: HttpRequestOptions): Promise<HttpResponse> {
    this.requests.push(options);

    if (this.shouldFail) {
      throw this.failError;
    }

    if (this.timeoutResponse) {
      return new Promise((_resolve, reject) => {
        setTimeout(() => reject(new Error("REQUEST_TIMEOUT")), 50);
      });
    }

    const key = options.hostname + options.path;
    const response = this.responses.get(key);
    if (response) {
      if (response.body.length > options.maxBodySize) {
        throw new Error("RESPONSE_TOO_LARGE");
      }
      return response;
    }

    return {
      statusCode: 404,
      headers: {},
      body: "",
      url: options.path,
    };
  }
}

// ============================================================================
// Helpers
// ============================================================================

function makeDnsResolver(): MockDnsResolver {
  return new MockDnsResolver();
}

function makeHttpTransport(): MockHttpTransport {
  return new MockHttpTransport();
}

function makeService(
  dnsResolver?: MockDnsResolver,
  httpTransport?: MockHttpTransport,
): ContactEnrichmentService {
  return new ContactEnrichmentService(dnsResolver, httpTransport);
}

function httpResponse(
  statusCode: number,
  body: string = "",
  headers: Record<string, string> = {},
  url: string = "/",
): HttpResponse {
  return {
    statusCode,
    headers,
    body,
    url,
  };
}

// ============================================================================
// Tests
// ============================================================================

describe("ContactEnrichmentService", () => {
  let dns: MockDnsResolver;
  let transport: MockHttpTransport;
  let service: ContactEnrichmentService;

  beforeEach(() => {
    dns = makeDnsResolver();
    transport = makeHttpTransport();
    service = makeService(dns, transport);
  });

  afterEach(() => {
    dns.clear();
    transport.clearResponses();
  });

  // ============================================================================
  // 1. Estados found, pending, not_found e invalid
  // ============================================================================

  describe("Estados de respuesta", () => {
    it("1.1. estado found: respuesta 200 exitosa", async () => {
      dns.set("example.com", ["1.1.1.1"]);
      transport.setResponse("1.1.1.1/", httpResponse(200, "<html>ok</html>"));

      const result = await service.enrich("http://example.com/");

      expect(result.status).toBe("found");
      expect(result.statusCode).toBe(200);
      expect(result.body).toBe("<html>ok</html>");
      expect(dns.resolveCalls).toContain("example.com");
    });

    it("1.2. estado pending: timeout de solicitud", async () => {
      dns.set("example.com", ["1.1.1.1"]);
      transport.timeoutResponse = true;

      const result = await service.enrich("http://example.com/");

      expect(result.status).toBe("pending");
      expect(result.statusCode).toBe(0);
    });

    it("1.3. estado not_found: DNS no resuelve", async () => {
      dns.remove("example.com");

      const result = await service.enrich("http://example.com/");

      expect(result.status).toBe("not_found");
      expect(result.statusCode).toBe(0);
    });

    it("1.4. estado invalid: URL malformada", async () => {
      const result = await service.enrich("not-a-valid-url");

      expect(result.status).toBe("invalid");
      expect(result.statusCode).toBe(0);
    });
  });

  // ============================================================================
  // 2. IPv4 privadas y reservadas
  // ============================================================================

  describe("IPv4 privadas y reservadas", () => {
    const privateIpv4Cases = [
      "10.0.0.1",
      "10.255.255.255",
      "172.16.0.1",
      "172.31.255.255",
      "192.168.0.1",
      "192.168.255.255",
      "127.0.0.1",
      "127.255.255.255",
      "169.254.0.1",
      "0.0.0.0",
      "224.0.0.1",
      "255.255.255.255",
    ];

    privateIpv4Cases.forEach((ip) => {
      it(`2. bloquea IPv4 privada/reservada: ${ip}`, async () => {
        dns.set("evil.com", [ip]);

        await expect(service.enrich("http://evil.com/")).rejects.toThrow(
          "IP_NOT_ALLOWED",
        );
      });
    });

    const publicAdjacentCases = [
      "100.63.255.255",
      "172.15.255.255",
      "172.32.0.0",
      "192.167.255.255",
      "192.169.0.0",
      "223.255.255.255",
    ];

    publicAdjacentCases.forEach((ip) => {
      it(`2c. permite IPv4 pública adyacente a rango bloqueado: ${ip}`, async () => {
        dns.set("good.com", [ip]);
        transport.setResponse(`${ip}/`, httpResponse(200, "ok"));

        const result = await service.enrich("http://good.com/");

        expect(result.status).toBe("found");
      });
    });

    it("2b. IPv4 pública permitida", async () => {
      dns.set("good.com", ["1.1.1.1"]);
      transport.setResponse("1.1.1.1/", httpResponse(200, "ok"));

      const result = await service.enrich("http://good.com/");

      expect(result.status).toBe("found");
    });
  });

  // ============================================================================
  // 3. IPv6 loopback, ULA y link-local
  // ============================================================================

  describe("IPv6 privadas y especiales", () => {
    const privateIpv6Cases = [
      "::1",
      "fc00::1",
      "fd00::1",
      "fe80::1",
      "ff00::1",
    ];

    privateIpv6Cases.forEach((ip) => {
      it(`3. bloquea IPv6 privada/especial: ${ip}`, async () => {
        dns.set("evil6.com", [ip]);

        await expect(service.enrich("http://evil6.com/")).rejects.toThrow(
          "IP_NOT_ALLOWED",
        );
      });
    });

    it("3b. IPv6 pública permitida", async () => {
      dns.set("good6.com", ["2001:4860:4860::8888"]);
      transport.setResponse("2001:4860:4860::8888/", httpResponse(200, "ok"));

      const result = await service.enrich("http://good6.com/");

      expect(result.status).toBe("found");
    });
  });

  // ============================================================================
  // 4. IPv4-mapped IPv6
  // ============================================================================

  describe("IPv4-mapped IPv6", () => {
    it("4. bloquea IPv4-mapped IPv6 con IPv4 privada", async () => {
      dns.set("evil-mapped.com", ["::ffff:10.0.0.1"]);

      await expect(service.enrich("http://evil-mapped.com/")).rejects.toThrow(
        "IP_NOT_ALLOWED",
      );
    });

    it("4b. permite IPv4-mapped IPv6 con IPv4 pública", async () => {
      dns.set("good-mapped.com", ["::ffff:1.1.1.1"]);
      transport.setResponse("::ffff:1.1.1.1/", httpResponse(200, "ok"));

      const result = await service.enrich("http://good-mapped.com/");

      expect(result.status).toBe("found");
    });
  });

  // ============================================================================
  // 5. DNS con múltiples direcciones
  // ============================================================================

  describe("DNS con múltiples direcciones", () => {
    it("5. usa la primera IP válida cuando hay múltiples públicas", async () => {
      dns.set("multi.com", ["1.1.1.1", "2.2.2.2"]);
      transport.setResponse("1.1.1.1/", httpResponse(200, "ok"));

      const result = await service.enrich("http://multi.com/");

      expect(result.status).toBe("found");
      expect(transport.requests[0].hostname).toBe("1.1.1.1");
    });

    it("5b. rechaza si la primera IP es privada aunque la segunda sea pública", async () => {
      dns.set("mixed.com", ["10.0.0.1", "1.1.1.1"]);

      await expect(service.enrich("http://mixed.com/")).rejects.toThrow(
        "IP_NOT_ALLOWED",
      );
    });

    it("5c. rechaza cuando DNS devuelve pública primero y privada después", async () => {
      dns.set("mixed.com", ["1.1.1.1", "192.168.1.10"]);

      await expect(service.enrich("http://mixed.com/")).rejects.toThrow(
        "IP_NOT_ALLOWED",
      );
    });

    it("5d. rechaza cuando DNS devuelve privada primero y pública después", async () => {
      dns.set("mixed.com", ["192.168.1.10", "1.1.1.1"]);

      await expect(service.enrich("http://mixed.com/")).rejects.toThrow(
        "IP_NOT_ALLOWED",
      );
    });
  });

  // ============================================================================
  // 6. Rechazo cuando alguna dirección no es segura
  // ============================================================================

  describe("Rechazo cuando alguna dirección no es segura", () => {
    it("6. valida TODAS las IPs resueltas, no solo la primera", async () => {
      dns.set("mixed.com", ["1.1.1.1", "10.0.0.1"]);

      await expect(service.enrich("http://mixed.com/")).rejects.toThrow(
        "IP_NOT_ALLOWED",
      );
    });
  });

  // ============================================================================
  // 7. Conexión a la IP validada
  // ============================================================================

  describe("Conexión a la IP validada", () => {
    it("7. conecta a la IP resuelta, no al hostname", async () => {
      dns.set("example.com", ["93.184.216.34"]);
      transport.setResponse("93.184.216.34/", httpResponse(200, "ok"));

      const result = await service.enrich("http://example.com/");

      expect(result.status).toBe("found");
      expect(transport.requests[0].hostname).toBe("93.184.216.34");
      expect(transport.requests[0].hostname).not.toBe("example.com");
    });
  });

  // ============================================================================
  // 8. Host header y SNI
  // ============================================================================

  describe("Host header y SNI", () => {
    it("8. envía el hostname original como Host header", async () => {
      dns.set("example.com", ["93.184.216.34"]);
      transport.setResponse("93.184.216.34/", httpResponse(200, "ok"));

      const result = await service.enrich("http://example.com/");

      expect(result.status).toBe("found");
      expect(transport.requests[0].headers["Host"]).toBe("example.com");
    });

    it("8b. Host header usa el hostname original después de redirect", async () => {
      dns.set("example.com", ["93.184.216.34"]);
      dns.set("other.com", ["1.1.1.1"]);
      const resp1 = httpResponse(302, "", { location: "http://other.com/" });
      transport.setResponse("93.184.216.34/", resp1);
      const resp2 = httpResponse(200, "ok");
      transport.setResponse("1.1.1.1/", resp2);

      const result = await service.enrich("http://example.com/");

      expect(result.status).toBe("found");
      expect(transport.requests[1].headers["Host"]).toBe("other.com");
    });
  });

  // ============================================================================
  // 9. Validación TLS
  // ============================================================================

  describe("Validación TLS", () => {
    it("9. usa protocolo https para URLs https", async () => {
      dns.set("example.com", ["93.184.216.34"]);
      transport.setResponse("93.184.216.34/", httpResponse(200, "ok"));

      const result = await service.enrich("https://example.com/");

      expect(result.status).toBe("found");
      expect(transport.requests[0].protocol).toBe("https:");
    });
  });

  // ============================================================================
  // 10. Redirecciones
  // ============================================================================

  describe("Redirecciones", () => {
    it("10. sigue redirecciones hasta el destino final", async () => {
      dns.set("example.com", ["93.184.216.34"]);
      dns.set("final.com", ["1.1.1.1"]);
      const resp1 = httpResponse(302, "", { location: "http://final.com/" });
      transport.setResponse("93.184.216.34/", resp1);
      const resp2 = httpResponse(200, "final");
      transport.setResponse("1.1.1.1/", resp2);

      const result = await service.enrich("http://example.com/");

      expect(result.status).toBe("found");
      expect(result.finalUrl).toBe("http://final.com/");
      expect(result.body).toBe("final");
      expect(transport.requests.length).toBe(2);
    });

    it("10b. rechaza demasiadas redirecciones (> 5)", async () => {
      dns.set("a.com", ["1.1.1.1"]);
      dns.set("b.com", ["1.1.1.1"]);
      dns.set("c.com", ["1.1.1.1"]);
      dns.set("d.com", ["1.1.1.1"]);
      dns.set("e.com", ["1.1.1.1"]);
      dns.set("f.com", ["1.1.1.1"]);

      const resp1 = httpResponse(302, "", { location: "http://b.com/1" });
      transport.setResponse("1.1.1.1/", resp1);
      const resp2 = httpResponse(302, "", { location: "http://c.com/2" });
      transport.setResponse("1.1.1.1/1", resp2);
      const resp3 = httpResponse(302, "", { location: "http://d.com/3" });
      transport.setResponse("1.1.1.1/2", resp3);
      const resp4 = httpResponse(302, "", { location: "http://e.com/4" });
      transport.setResponse("1.1.1.1/3", resp4);
      const resp5 = httpResponse(302, "", { location: "http://f.com/5" });
      transport.setResponse("1.1.1.1/4", resp5);
      const resp6 = httpResponse(302, "", { location: "http://g.com/6" });
      transport.setResponse("1.1.1.1/5", resp6);

      await expect(service.enrich("http://a.com/")).rejects.toThrow(
        "MAX_REDIRECTS_EXCEEDED",
      );
    });
  });

  // ============================================================================
  // 11. Cambio de dominio
  // ============================================================================

  describe("Cambio de dominio en redirect", () => {
    it("11. valida la nueva dirección después del redirect", async () => {
      dns.set("example.com", ["10.0.0.1"]);
      dns.set("evil.com", ["1.1.1.1"]);
      const resp1 = httpResponse(302, "", { location: "http://evil.com/" });
      transport.setResponse("10.0.0.1/", resp1);

      await expect(service.enrich("http://example.com/")).rejects.toThrow(
        "IP_NOT_ALLOWED",
      );
    });
  });

  // ============================================================================
  // 12. Revalidación DNS
  // ============================================================================

  describe("Revalidación DNS en redirect", () => {
    it("12. resuelve DNS para cada dominio en la cadena de redirect", async () => {
      dns.set("example.com", ["1.1.1.1"]);
      dns.set("other.com", ["2.2.2.2"]);
      const resp1 = httpResponse(302, "", { location: "http://other.com/" });
      transport.setResponse("1.1.1.1/", resp1);
      const resp2 = httpResponse(200, "ok");
      transport.setResponse("2.2.2.2/", resp2);

      await service.enrich("http://example.com/");

      expect(dns.resolveCalls).toContain("example.com");
      expect(dns.resolveCalls).toContain("other.com");
    });
  });

  // ============================================================================
  // 13. Timeout
  // ============================================================================

  describe("Timeout", () => {
    it("13. retorna estado pending cuando el transporte excede el timeout", async () => {
      dns.set("slow.com", ["1.1.1.1"]);
      transport.timeoutResponse = true;

      const result = await service.enrich("http://slow.com/");

      expect(result.status).toBe("pending");
    });
  });

  // ============================================================================
  // 14. Respuestas superiores a 2 MB
  // ============================================================================

  describe("Respuestas grandes", () => {
    it("14. rechaza respuestas superiores a 2 MB", async () => {
      dns.set("large.com", ["1.1.1.1"]);
      const largeBody = "x".repeat(3 * 1024 * 1024);
      transport.setResponse("1.1.1.1/", httpResponse(200, largeBody));

      await expect(service.enrich("http://large.com/")).rejects.toThrow(
        "RESPONSE_TOO_LARGE",
      );
    });
  });

  // ============================================================================
  // 15. Errores DNS
  // ============================================================================

  describe("Errores DNS", () => {
    it("15. retorna not_found cuando el DNS falla", async () => {
      dns.remove("ghost.com");

      const result = await service.enrich("http://ghost.com/");

      expect(result.status).toBe("not_found");
    });
  });

  // ============================================================================
  // 16. Errores de transporte
  // ============================================================================

  describe("Errores de transporte", () => {
    it("16. propaga errores de transporte", async () => {
      dns.set("example.com", ["1.1.1.1"]);
      transport.shouldFail = true;
      transport.failError = new Error("CONNECTION_REFUSED");

      await expect(service.enrich("http://example.com/")).rejects.toThrow(
        "CONNECTION_REFUSED",
      );
    });
  });
});
