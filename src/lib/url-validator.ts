import net from "node:net";

export interface NormalizedVicidialUrl {
  baseUrl: string;
  apiPath: string;
  fullEndpoint: string;
}

const DEFAULT_API_PATH = "/vicidial/non_agent_api.php";

function isPrivateOrBlockedIpv4(ip: string, allowPrivate: boolean): boolean {
  const parts = ip.split(".").map((p) => Number(p));
  if (parts.length !== 4 || parts.some((p) => Number.isNaN(p) || p < 0 || p > 255)) {
    return true;
  }
  const [a, b] = parts;
  // Always block 0.0.0.0/8, loopback 127.0.0.0/8, link-local / cloud metadata 169.254.0.0/16, CGNAT metadata 100.64.0.0/10
  if (a === 0 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224) return true;

  if (!allowPrivate) {
    // RFC1918 private ranges
    if (a === 10) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
  }
  return false;
}

function isPrivateOrBlockedIpv6(ip: string, allowPrivate: boolean): boolean {
  const lower = ip.toLowerCase();
  if (lower === "::1" || lower === "::" || lower.startsWith("fe80:") || lower.startsWith("ff")) {
    return true;
  }
  if (lower.startsWith("::ffff:")) {
    const mapped = lower.slice(7);
    if (net.isIPv4(mapped)) return isPrivateOrBlockedIpv4(mapped, allowPrivate);
  }
  if (!allowPrivate && (lower.startsWith("fc") || lower.startsWith("fd"))) {
    return true;
  }
  return false;
}

export function normalizeAndValidateVicidialUrl(
  rawInput: string,
  options?: { isSandbox?: boolean }
): NormalizedVicidialUrl {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    throw new Error("ViciDial server URL is required.");
  }

  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(withProtocol);
  } catch {
    throw new Error("Invalid URL format. Enter a valid ViciDial URL (e.g. https://dialer.company.com).");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only http:// and https:// ViciDial URLs are supported.");
  }

  if (!parsed.hostname) {
    throw new Error("URL must include a valid hostname or IP address.");
  }

  const hostname = parsed.hostname.toLowerCase();
  const bareHost = hostname.startsWith("[") && hostname.endsWith("]")
    ? hostname.slice(1, -1)
    : hostname;

  if (!options?.isSandbox) {
    const blockedHosts = new Set([
      "localhost",
      "localhost.localdomain",
      "metadata.google.internal",
      "metadata",
      "instance-data",
      "169.254.169.254",
      "100.100.100.200",
    ]);
    if (blockedHosts.has(bareHost) || bareHost.endsWith(".localhost")) {
      throw new Error("Loopback and cloud metadata addresses are blocked for security.");
    }

    const allowPrivate = process.env.ALLOW_PRIVATE_VICIDIAL_IPS === "true";
    const ipVersion = net.isIP(bareHost);
    if (ipVersion === 4 && isPrivateOrBlockedIpv4(bareHost, allowPrivate)) {
      throw new Error(
        "Private/internal IP addresses (10.x, 172.16-31.x, 192.168.x, 127.x, 169.254.x) are blocked by default. Use a public ViciDial URL or set ALLOW_PRIVATE_VICIDIAL_IPS=true for on-prem LAN deployments."
      );
    }
    if (ipVersion === 6 && isPrivateOrBlockedIpv6(bareHost, allowPrivate)) {
      throw new Error("Loopback, link-local, or private IPv6 addresses are blocked.");
    }
  }

  let apiPath = DEFAULT_API_PATH;
  const pathname = parsed.pathname.replace(/\/+$/, "");

  if (pathname && pathname !== "") {
    if (pathname.endsWith("non_agent_api.php")) {
      apiPath = pathname;
    } else if (/\/vicidial\/.+\.php$/i.test(pathname)) {
      // User pasted admin.php or api.php or vicidial.php — replace with non_agent_api.php
      apiPath = pathname.replace(/\/[^/]+\.php$/i, "/non_agent_api.php");
    } else if (pathname.endsWith("/vicidial")) {
      apiPath = `${pathname}/non_agent_api.php`;
    } else if (pathname.endsWith(".php")) {
      apiPath = pathname.replace(/\/[^/]+\.php$/i, "/vicidial/non_agent_api.php");
    } else {
      apiPath = `${pathname}/vicidial/non_agent_api.php`;
    }
  }

  // Strip trailing slash from baseUrl origin
  const baseUrl = parsed.origin;
  const fullEndpoint = `${baseUrl}${apiPath}`;

  return { baseUrl, apiPath, fullEndpoint };
}
