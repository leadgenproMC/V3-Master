"use server";

import * as dnsPromises from "node:dns/promises";
import * as http from "node:http";
import * as https from "node:https";

// ============================================================================
// Types
// ============================================================================

export type EnrichmentStatus = "found" | "pending" | "not_found" | "invalid";

export interface EnrichmentResult {
  status: EnrichmentStatus;
  url: string;
  finalUrl: string;
  statusCode: number;
  body: string;
  headers: Record<string, string>;
}

// ============================================================================
// DNS Resolver Contract
// ============================================================================

export interface DnsResolver {
  resolve(hostname: string): Promise<string[]>;
}

// ============================================================================
// HTTP Transport Contract
// ============================================================================

export interface HttpRequestOptions {
  method: string;
  protocol: "http:" | "https:";
  hostname: string;
  port: number;
  path: string;
  headers: Record<string, string>;
  timeout: number;
  maxBodySize: number;
}

export interface HttpResponse {
  statusCode: number;
  headers: Record<string, string>;
  body: string;
  url: string;
}

export interface HttpTransport {
  request(options: HttpRequestOptions): Promise<HttpResponse>;
}

// ============================================================================
// IP Validation
// ============================================================================

function ipv4ToInteger(ip: string): number | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  const nums: number[] = [];
  for (const p of parts) {
    const n = Number(p);
    if (!Number.isInteger(n) || n < 0 || n > 255 || String(n) !== p) return null;
    nums.push(n);
  }
  return (nums[0] << 24) | (nums[1] << 16) | (nums[2] << 8) | nums[3];
}

function isIpV4PrivateOrReserved(ip: string): boolean {
  const num = ipv4ToInteger(ip);
  if (num === null) return true;
  const unsigned = num >>> 0;

  // 0.0.0.0/8
  if (((unsigned & 0xff000000) >>> 0) === 0x00000000) return true;
  // 10.0.0.0/8 (private)
  if (((unsigned & 0xff000000) >>> 0) === 0x0a000000) return true;
  // 100.64.0.0/10 (CGNAT)
  if (((unsigned & 0xffc00000) >>> 0) === 0x64400000) return true;
  // 127.0.0.0/8 (loopback)
  if (((unsigned & 0xff000000) >>> 0) === 0x7f000000) return true;
  // 169.254.0.0/16 (link-local)
  if (((unsigned & 0xffff0000) >>> 0) === 0xa9fe0000) return true;
  // 172.16.0.0/12 (private)
  if (((unsigned & 0xfff00000) >>> 0) === 0xac100000) return true;
  // 192.0.0.0/24 (reserved)
  if (((unsigned & 0xffffff00) >>> 0) === 0xc0000000) return true;
  // 192.0.2.0/24 (TEST-NET-1)
  if (((unsigned & 0xffffff00) >>> 0) === 0xc0000200) return true;
  // 192.88.99.0/24 (6to4 relay)
  if (((unsigned & 0xffffff00) >>> 0) === 0xc0586300) return true;
  // 192.168.0.0/16 (private)
  if (((unsigned & 0xffff0000) >>> 0) === 0xc0a80000) return true;
  // 198.18.0.0/15 (benchmarking)
  if (((unsigned & 0xfffe0000) >>> 0) === 0xc6120000) return true;
  // 198.51.100.0/24 (TEST-NET-2)
  if (((unsigned & 0xffffff00) >>> 0) === 0xc6336400) return true;
  // 203.0.113.0/24 (TEST-NET-3)
  if (((unsigned & 0xffffff00) >>> 0) === 0xcb007100) return true;
  // 224.0.0.0/4 (multicast)
  if (((unsigned & 0xf0000000) >>> 0) === 0xe0000000) return true;
  // 240.0.0.0/4 (reserved)
  if (((unsigned & 0xf0000000) >>> 0) === 0xf0000000) return true;
  // 255.255.255.255/32 (broadcast)
  if (unsigned === 0xffffffff) return true;

  return false;
}

function ipv6ToSegments(ip: string): string[] | null {
  const parts = ip.split(":");
  if (parts.length < 2 || parts.length > 8) return null;

  const hasDoubleColon = ip.includes("::");

  if (hasDoubleColon) {
    const doubleColonIndex = parts.indexOf("");
    const before = parts.slice(0, doubleColonIndex).filter((p) => p !== "");
    const after = parts
      .slice(doubleColonIndex + 1)
      .filter((p) => p !== "");
    const missing = 8 - before.length - after.length;
    if (missing < 0) return null;
    const expanded = [
      ...before,
      ...Array(missing).fill("0000"),
      ...after,
    ];
    return expanded.map((p) => p.padStart(4, "0").toLowerCase());
  } else {
    if (parts.length !== 8) return null;
    return parts.map((p) => p.padStart(4, "0").toLowerCase());
  }
}

function isIpV6PrivateOrSpecial(ip: string): boolean {
  const segments = ipv6ToSegments(ip);
  if (segments === null) return true;

  const first = parseInt(segments[0], 16);

  // ::1/128 (loopback)
  if (ip === "::1") return true;
  // fc00::/7 (unique local)
  if ((first & 0xfe00) === 0xfc00) return true;
  // fe80::/10 (link-local)
  if ((first & 0xffc0) === 0xfe80) return true;
  // ff00::/8 (multicast)
  if ((first & 0xff00) === 0xff00) return true;

  return false;
}

function isIpV4MappedIpv6(ip: string): boolean {
  return ip.startsWith("::ffff:");
}

function extractIpV4FromMappedIpv6(ip: string): string | null {
  const match = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (!match) return null;
  return match[1];
}

function isIpAddressValid(ip: string): boolean {
  if (ip.includes(":")) {
    if (isIpV4MappedIpv6(ip)) {
      const ipv4 = extractIpV4FromMappedIpv6(ip);
      if (!ipv4) return true;
      return !isIpV4PrivateOrReserved(ipv4);
    }
    return !isIpV6PrivateOrSpecial(ip);
  }
  return !isIpV4PrivateOrReserved(ip);
}

function validateAllIps(ips: string[]): void {
  for (const ip of ips) {
    if (!isIpAddressValid(ip)) {
      throw new Error(`IP_NOT_ALLOWED: ${ip}`);
    }
  }
}

// ============================================================================
// Real Implementations (Node.js native)
// ============================================================================

function createNodeDnsResolver(): DnsResolver {
  return {
    async resolve(hostname: string): Promise<string[]> {
      const results: string[] = [];
      try {
        const v4 = await dnsPromises.resolve4(hostname);
        results.push(...v4);
      } catch {
        // IPv4 may not exist
      }
      try {
        const v6 = await dnsPromises.resolve6(hostname);
        results.push(...v6);
      } catch {
        // IPv6 may not exist
      }
      return results;
    },
  };
}

function createNodeHttpTransport(): HttpTransport {
  return {
    async request(options: HttpRequestOptions): Promise<HttpResponse> {
      const isHttps = options.protocol === "https:";
      const mod = isHttps ? https : http;

      return new Promise<HttpResponse>((resolve, reject) => {
        const req = mod.request(
          {
            hostname: options.hostname,
            port: options.port,
            path: options.path,
            method: options.method,
            headers: options.headers,
            rejectUnauthorized: true,
          },
          (res: http.IncomingMessage) => {
            let body = "";
            res.on("data", (chunk: Buffer) => {
              body += chunk.toString();
              if (body.length > options.maxBodySize) {
                res.destroy();
                reject(new Error("RESPONSE_TOO_LARGE"));
              }
            });
            res.on("end", () => {
              resolve({
                statusCode: res.statusCode ?? 0,
                headers: res.headers as Record<string, string>,
                body,
                url: options.path,
              });
            });
          }
        );

        req.on("error", (err: Error) => {
          reject(err);
        });

        req.setTimeout(options.timeout, () => {
          req.destroy(new Error("REQUEST_TIMEOUT"));
        });
      });
    },
  };
}

// ============================================================================
// ContactEnrichmentService
// ============================================================================

const DEFAULT_TIMEOUT_MS = 8000;
const MAX_BODY_SIZE = 2 * 1024 * 1024; // 2 MB
const MAX_REDIRECTS = 5;
const MAX_PAGES_PER_DOMAIN = 3;

export class ContactEnrichmentService {
  private dnsResolver: DnsResolver;
  private httpTransport: HttpTransport;

  constructor(
    dnsResolver: DnsResolver = createNodeDnsResolver(),
    httpTransport: HttpTransport = createNodeHttpTransport()
  ) {
    this.dnsResolver = dnsResolver;
    this.httpTransport = httpTransport;
  }

  async enrich(url: string): Promise<EnrichmentResult> {
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      return {
        status: "invalid",
        url,
        finalUrl: url,
        statusCode: 0,
        body: "",
        headers: {},
      };
    }

    const protocol = parsed.protocol as "http:" | "https:";
    if (protocol !== "http:" && protocol !== "https:") {
      return {
        status: "invalid",
        url,
        finalUrl: url,
        statusCode: 0,
        body: "",
        headers: {},
      };
    }

    let currentUrl = url;
    let currentHostname = parsed.hostname;
    let currentProtocol = protocol;
    let currentPort =
      parsed.port || (currentProtocol === "https:" ? 443 : 80);
    let currentPath = parsed.pathname + parsed.search;
    let redirects = 0;
    const pageCounts = new Map<string, number>();

    while (true) {
      const currentCount = pageCounts.get(currentHostname) ?? 0;
      if (currentCount >= MAX_PAGES_PER_DOMAIN) {
        throw new Error("MAX_PAGES_PER_DOMAIN_EXCEEDED");
      }
      pageCounts.set(currentHostname, currentCount + 1);

      let ips: string[];
      try {
        ips = await this.dnsResolver.resolve(currentHostname);
      } catch {
        return {
          status: "not_found",
          url,
          finalUrl: currentUrl,
          statusCode: 0,
          body: "",
          headers: {},
        };
      }

      if (ips.length === 0) {
        return {
          status: "not_found",
          url,
          finalUrl: currentUrl,
          statusCode: 0,
          body: "",
          headers: {},
        };
      }

      validateAllIps(ips);

      const targetIp = ips[0];

      let response: HttpResponse;
      try {
        response = await this.httpTransport.request({
          method: "GET",
          protocol: currentProtocol,
          hostname: targetIp,
          port: Number(currentPort),
          path: currentPath,
          headers: {
            "Host": currentHostname,
            "Connection": "close",
          },
          timeout: DEFAULT_TIMEOUT_MS,
          maxBodySize: MAX_BODY_SIZE,
        });
      } catch (err) {
        if (err instanceof Error && err.message === "REQUEST_TIMEOUT") {
          return {
            status: "pending",
            url,
            finalUrl: currentUrl,
            statusCode: 0,
            body: "",
            headers: {},
          };
        }
        throw err;
      }

      if (response.statusCode >= 300 && response.statusCode < 400) {
        const location =
          response.headers["location"] ||
          response.headers["Location"];
        if (!location) {
          return {
            status: "found",
            url,
            finalUrl: currentUrl,
            statusCode: response.statusCode,
            body: response.body,
            headers: response.headers,
          };
        }

        redirects++;
        if (redirects > MAX_REDIRECTS) {
          throw new Error("MAX_REDIRECTS_EXCEEDED");
        }

        const redirectUrl = new URL(location, currentUrl);
        currentHostname = redirectUrl.hostname;
        currentUrl = redirectUrl.toString();
        currentProtocol = redirectUrl.protocol as "http:" | "https:";
        currentPort =
          redirectUrl.port ||
          (currentProtocol === "https:" ? 443 : 80);
        currentPath = redirectUrl.pathname + redirectUrl.search;

        continue;
      }

      return {
        status:
          response.statusCode >= 200 && response.statusCode < 300
            ? "found"
            : "not_found",
        url,
        finalUrl: currentUrl,
        statusCode: response.statusCode,
        body: response.body,
        headers: response.headers,
      };
    }
  }
}
