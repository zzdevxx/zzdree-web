export interface Env {
  ASSETS: {
    fetch(request: Request | string): Promise<Response>;
  };
}

export interface WorkerDependencies {
  fetchImpl?: typeof fetch;
  now?: () => number;
}

type AppKey = "banklycs" | "zzluxora";

interface ProxyTarget {
  prefix: string;
  upstreamBase: string;
}

interface ReleaseAsset {
  name: string;
  size: number;
  browserDownloadUrl: string;
  sha256: string | null;
}

interface ReleaseRecord {
  tag: string;
  assets: ReleaseAsset[];
}

interface ChecksumEntry {
  name: string;
  size: number;
  sha256: string;
}

interface ChecksumManifest {
  app: AppKey;
  tag: string;
  source: "github-release-api";
  default: ChecksumEntry;
  assets: ChecksumEntry[];
}

interface AppConfig {
  repo: string;
  installer: RegExp;
  isAssetName: (name: string) => boolean;
  isDefaultAsset: (name: string) => boolean;
}

const PROXY_TARGETS: ProxyTarget[] = [
  {
    prefix: "/banklycs/",
    upstreamBase: "https://zzdevxx.github.io/banklycs-download",
  },
  {
    prefix: "/zzluxora/",
    upstreamBase: "https://zzdevxx.github.io/zzluxora-download",
  },
];

const PROBLEM_BASE = "https://zzdree.my.id/problems/";
const DIGEST_PATTERN = /^sha256:([0-9a-f]{64})$/;
const TAG_PATTERN = /^v?\d+\.\d+$/;
const BANK_INSTALLER = /^Banklycs-Setup-\d+\.\d+\.\d+\.exe$/;
const ZZLUXORA_INSTALLER = /^ZZLUXORA-Setup-\d+\.\d+\.\d+\.exe$/;
const BANK_DATABASE = /^database_(\d{4})-(\d{2})-(\d{2})_(\d{2})-(\d{2})-(\d{2})\.db$/;
const MUTABLE_PORTAL_CACHE_CONTROL = "no-cache,max-age=0,must-revalidate";
const MUTABLE_PORTAL_MEDIA_TYPES = new Set([
  "text/html",
  "text/css",
  "application/javascript",
  "text/javascript",
  "application/json",
]);

function isMutablePortalContent(contentType: string): boolean {
  const mediaType = contentType.split(";", 1)[0].trim().toLowerCase();
  return MUTABLE_PORTAL_MEDIA_TYPES.has(mediaType) || mediaType.endsWith("+json");
}

function isBankDatabaseName(name: string): boolean {
  const match = BANK_DATABASE.exec(name);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);

  if (year < 2000 || year > 2100 || month < 1 || month > 12 || hour > 23 || minute > 59 || second > 59) {
    return false;
  }

  const date = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day
    && date.getUTCHours() === hour
    && date.getUTCMinutes() === minute
    && date.getUTCSeconds() === second;
}

const APPS: Record<AppKey, AppConfig> = {
  banklycs: {
    repo: "banklycs",
    installer: BANK_INSTALLER,
    isAssetName: (name) => BANK_INSTALLER.test(name) || isBankDatabaseName(name),
    isDefaultAsset: (name) => isBankDatabaseName(name),
  },
  zzluxora: {
    repo: "zzluxora",
    installer: ZZLUXORA_INSTALLER,
    isAssetName: (name) => ZZLUXORA_INSTALLER.test(name),
    isDefaultAsset: (name) => ZZLUXORA_INSTALLER.test(name),
  },
};

function isAppKey(value: string): value is AppKey {
  return value === "banklycs" || value === "zzluxora";
}

function normalizeTag(value: string): string | null | undefined {
  if (!TAG_PATTERN.test(value)) return undefined;
  return `v${value.replace(/^v/, "")}`;
}

function sha256FromDigest(value: unknown): string | null | undefined {
  if (value === null) return null;
  if (typeof value !== "string") return undefined;
  const match = DIGEST_PATTERN.exec(value);
  return match ? match[1] : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseRelease(payload: unknown, requestedTag: string | null, app: AppKey): ReleaseRecord | null {
  if (!isRecord(payload)) return null;
  if (payload.draft === true || payload.prerelease === true) return null;
  if (typeof payload.tag_name !== "string") return null;

  const tag = normalizeTag(payload.tag_name);
  if (!tag) return null;
  if (requestedTag !== null && tag !== requestedTag) return null;
  if (!Array.isArray(payload.assets)) return null;

  const assets: ReleaseAsset[] = [];
  const seenNames = new Set<string>();

  for (const item of payload.assets) {
    if (!isRecord(item)) return null;
    if (typeof item.name !== "string" || item.name.length === 0 || item.name.includes("/") || item.name.includes("\\")) {
      return null;
    }
    if (typeof item.size !== "number" || !Number.isSafeInteger(item.size) || item.size < 0) return null;
    if (typeof item.browser_download_url !== "string") return null;
    if (item.browser_download_url !== expectedAssetUrl(app, tag, item.name)) return null;

    const sha256 = sha256FromDigest(item.digest);
    if (sha256 === undefined) return null;
    if (seenNames.has(item.name)) return null;
    seenNames.add(item.name);

    assets.push({
      name: item.name,
      size: item.size,
      browserDownloadUrl: item.browser_download_url,
      sha256,
    });
  }

  return { tag, assets };
}

function expectedAssetUrl(app: AppKey, tag: string, name: string): string {
  return `https://github.com/zzdevxx/${APPS[app].repo}/releases/download/${tag}/${name}`;
}

interface RangeSpec {
  start: number;
  end: number;
}

function parseByteRange(header: string | null, size: number): { range: RangeSpec | null; invalid: boolean } {
  if (!header) return { range: null, invalid: false };
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!match || (!match[1] && !match[2])) return { range: null, invalid: true };

  if (!match[1]) {
    const suffix = Number(match[2]);
    if (!Number.isSafeInteger(suffix) || suffix < 1 || size === 0) return { range: null, invalid: true };
    return { range: { start: Math.max(0, size - suffix), end: size - 1 }, invalid: false };
  }

  const start = Number(match[1]);
  const end = match[2] ? Number(match[2]) : size - 1;
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start > end || start >= size || end >= size) {
    return { range: null, invalid: true };
  }
  return { range: { start, end }, invalid: false };
}

function corsHeaders(): Record<string, string> {
  return {
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "GET, HEAD, OPTIONS",
    "access-control-allow-headers": "content-type",
    "access-control-max-age": "600",
  };
}

export function createWorker(dependencies: WorkerDependencies = {}) {
  const fetchImpl = dependencies.fetchImpl ?? fetch;
  const now = dependencies.now ?? (() => Date.now());

  function log(level: "info" | "warn" | "error", event: string, fields: Record<string, string | number>): void {
    const record = JSON.stringify({
      ts: new Date(now()).toISOString(),
      level,
      event,
      ...fields,
    });
    console[level](record);
  }

  function problem(
    status: number,
    type: string,
    title: string,
    detail: string,
    instance: string,
    options: { method?: string; headers?: HeadersInit } = {},
  ): Response {
    const headers = new Headers(options.headers);
    headers.set("content-type", "application/problem+json; charset=utf-8");
    headers.set("cache-control", "no-store");
    const body = options.method === "HEAD"
      ? null
      : JSON.stringify({ type: `${PROBLEM_BASE}${type}`, title, status, detail, instance });
    return new Response(body, { status, headers });
  }

  async function loadRelease(
    app: AppKey,
    requestedTag: string | null,
    url: URL,
    method: string,
  ): Promise<{ release: ReleaseRecord } | { response: Response }> {
    const config = APPS[app];
    const apiUrl = requestedTag === null
      ? `https://api.github.com/repos/zzdevxx/${config.repo}/releases/latest`
      : `https://api.github.com/repos/zzdevxx/${config.repo}/releases/tags/${requestedTag}`;

    let apiResponse: Response;
    try {
      apiResponse = await fetchImpl(apiUrl, {
        method: "GET",
        headers: {
          accept: "application/vnd.github+json",
          "user-agent": "zzdree-edge-download/1.0 (+https://zzdree.my.id)",
          "x-github-api-version": "2022-11-28",
        },
        redirect: "follow",
      });
    } catch (error) {
      log("error", "release_api_transport_failed", {
        app,
        tag: requestedTag ?? "latest",
        reason: error instanceof Error ? error.name : "UnknownError",
      });
      return {
        response: problem(
          502,
          "upstream-unavailable",
          "Release API unavailable",
          "GitHub Releases could not be reached.",
          url.pathname,
          { method, headers: corsHeaders() },
        ),
      };
    }

    if (apiResponse.status === 404) {
      return {
        response: problem(
          404,
          "release-not-found",
          "Release not found",
          requestedTag === null
            ? "No published release is available for this app."
            : `The requested release ${requestedTag} is not published.`,
          url.pathname,
          { method, headers: corsHeaders() },
        ),
      };
    }

    if (!apiResponse.ok) {
      log("warn", "release_api_status", {
        app,
        tag: requestedTag ?? "latest",
        status: apiResponse.status,
      });
      return {
        response: problem(
          502,
          "upstream-error",
          "Release API error",
          "GitHub Releases returned an unexpected response.",
          url.pathname,
          { method, headers: corsHeaders() },
        ),
      };
    }

    let payload: unknown;
    try {
      payload = await apiResponse.json();
    } catch (error) {
      log("warn", "release_api_decode_failed", {
        app,
        tag: requestedTag ?? "latest",
        reason: error instanceof Error ? error.name : "UnknownError",
      });
      return {
        response: problem(
          502,
          "invalid-release",
          "Invalid release metadata",
          "GitHub Releases returned data that does not match the release contract.",
          url.pathname,
          { method, headers: corsHeaders() },
        ),
      };
    }

    const release = parseRelease(payload, requestedTag, app);
    if (!release) {
      log("warn", "release_schema_rejected", {
        app,
        tag: requestedTag ?? "latest",
      });
      return {
        response: problem(
          502,
          "invalid-release",
          "Invalid release metadata",
          "The release is a draft, a prerelease, or has an invalid asset schema.",
          url.pathname,
          { method, headers: corsHeaders() },
        ),
      };
    }

    return { release };
  }

  async function handleDownload(
    request: Request,
    url: URL,
    app: AppKey,
    assetName: string,
    requestedTag: string | null,
  ): Promise<Response> {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return problem(405, "method-not-allowed", "Method not allowed", "Use GET or HEAD.", url.pathname, {
        method: request.method,
        headers: { allow: "GET, HEAD" },
      });
    }

    if (!APPS[app].isAssetName(assetName)) {
      log("warn", "asset_name_rejected", { app, path: "download" });
      return problem(400, "invalid-asset", "Invalid asset", "That asset name is not published through this route.", url.pathname, {
        method: request.method,
      });
    }

    const loaded = await loadRelease(app, requestedTag, url, request.method);
    if ("response" in loaded) return loaded.response;
    const { release } = loaded;

    const asset = release.assets.find((candidate) => candidate.name === assetName);
    if (!asset || asset.browserDownloadUrl !== expectedAssetUrl(app, release.tag, asset.name)) {
      log("warn", "asset_not_in_release", { app, tag: release.tag });
      return problem(
        404,
        "asset-not-found",
        "Asset not found",
        "The asset is not part of the selected release.",
        url.pathname,
        { method: request.method },
      );
    }

    const rangeParse = parseByteRange(request.headers.get("range"), asset.size);
    if (rangeParse.invalid || (rangeParse.range && asset.size === 0)) {
      const headers = new Headers({ "content-range": `bytes */${asset.size}` });
      return problem(
        416,
        "range-not-satisfiable",
        "Range not satisfiable",
        "The requested byte range cannot be served for this asset.",
        url.pathname,
        { method: request.method, headers },
      );
    }

    const downloadHeaders = new Headers({
      accept: "application/octet-stream",
      "user-agent": "zzdree-edge-download/1.0 (+https://zzdree.my.id)",
    });
    if (rangeParse.range) {
      const { start, end } = rangeParse.range;
      downloadHeaders.set("range", `bytes=${start}-${end}`);
      const ifRange = request.headers.get("if-range");
      if (ifRange) downloadHeaders.set("if-range", ifRange);
    }

    let upstream: Response;
    try {
      upstream = await fetchImpl(asset.browserDownloadUrl, {
        method: request.method,
        headers: downloadHeaders,
        redirect: "follow",
      });
    } catch (error) {
      log("error", "asset_transport_failed", {
        app,
        tag: release.tag,
        reason: error instanceof Error ? error.name : "UnknownError",
      });
      return problem(
        502,
        "upstream-unavailable",
        "Download unavailable",
        "The release asset could not be reached.",
        url.pathname,
        { method: request.method },
      );
    }

    const assetResponse = new Response(request.method === "HEAD" ? null : upstream.body, upstream);
    const responseHeaders = assetResponse.headers;
    responseHeaders.delete("set-cookie");
    responseHeaders.set("content-disposition", `attachment; filename="${asset.name}"`);
    responseHeaders.set("x-release-tag", release.tag);
    responseHeaders.set(
      "cache-control",
      requestedTag === null ? "public, max-age=60, must-revalidate" : "public, max-age=300, must-revalidate",
    );
    if (asset.sha256) responseHeaders.set("x-checksum-sha256", asset.sha256);

    if (upstream.status === 416) {
      log("warn", "asset_range_rejected", { app, tag: release.tag, status: upstream.status });
      return assetResponse;
    }

    if (upstream.status < 200 || upstream.status >= 300) {
      log("warn", "asset_status", { app, tag: release.tag, status: upstream.status });
      return problem(
        502,
        "upstream-error",
        "Download error",
        "GitHub Releases returned an unexpected asset response.",
        url.pathname,
        { method: request.method },
      );
    }

    return assetResponse;
  }

  async function handleChecksum(
    request: Request,
    url: URL,
    app: AppKey,
    requestedTag: string | null,
  ): Promise<Response> {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders() });
    }

    if (request.method !== "GET" && request.method !== "HEAD") {
      return problem(405, "method-not-allowed", "Method not allowed", "Use GET or HEAD.", url.pathname, {
        method: request.method,
        headers: { ...corsHeaders(), allow: "GET, HEAD, OPTIONS" },
      });
    }

    const loaded = await loadRelease(app, requestedTag, url, request.method);
    if ("response" in loaded) return loaded.response;
    const { release } = loaded;

    const entries: ChecksumEntry[] = release.assets
      .filter((asset) => APPS[app].isAssetName(asset.name))
      .filter((asset): asset is ReleaseAsset & { sha256: string } => asset.sha256 !== null)
      .map((asset) => ({ name: asset.name, size: asset.size, sha256: asset.sha256 }));

    const preferred = entries.filter((entry) => APPS[app].isDefaultAsset(entry.name));
    const defaultEntry = (preferred.length > 0 ? preferred : entries).find((entry) => APPS[app].installer.test(entry.name))
      ?? (preferred.length > 0 ? preferred[0] : entries[0]);

    if (!defaultEntry) {
      log("warn", "checksum_unavailable", { app, tag: release.tag });
      return problem(
        502,
        "checksum-unavailable",
        "Checksum unavailable",
        "The selected release does not publish a valid SHA-256 digest for its installable assets.",
        url.pathname,
        { method: request.method, headers: corsHeaders() },
      );
    }

    const manifest: ChecksumManifest = {
      app,
      tag: release.tag,
      source: "github-release-api",
      default: defaultEntry,
      assets: entries,
    };

    const headers = new Headers(corsHeaders());
    headers.set("content-type", "application/json; charset=utf-8");
    headers.set(
      "cache-control",
      requestedTag === null ? "public, max-age=60, must-revalidate" : "public, max-age=300, must-revalidate",
    );
    headers.set("x-release-tag", release.tag);

    return new Response(request.method === "HEAD" ? null : JSON.stringify(manifest), {
      status: 200,
      headers,
    });
  }

  async function proxyPortal(request: Request, url: URL, target: ProxyTarget): Promise<Response> {
    if (request.method !== "GET" && request.method !== "HEAD" && request.method !== "OPTIONS") {
      return problem(405, "method-not-allowed", "Method not allowed", "Use GET, HEAD, or OPTIONS.", url.pathname, {
        method: request.method,
        headers: { allow: "GET, HEAD, OPTIONS" },
      });
    }

    const relativePath = url.pathname.slice(target.prefix.length).replace(/^\/+/, "");
    const upstreamUrl = `${target.upstreamBase}/${relativePath}${url.search}`;
    const headers = new Headers();
    const accept = request.headers.get("accept");
    if (accept) headers.set("accept", accept);
    const acceptLang = request.headers.get("accept-language");
    if (acceptLang) headers.set("accept-language", acceptLang);
    headers.set("user-agent", "zzdree-edge-proxy/1.0 (+https://zzdree.my.id)");

    let upstreamResponse: Response;
    try {
      upstreamResponse = await fetchImpl(upstreamUrl, {
        method: request.method,
        headers,
        redirect: "follow",
      });
    } catch (error) {
      log("error", "portal_transport_failed", {
        app: target.prefix,
        path: url.pathname,
        reason: error instanceof Error ? error.name : "UnknownError",
      });
      return problem(
        502,
        "upstream-unavailable",
        "Portal unavailable",
        "The portal could not be reached.",
        url.pathname,
        { method: request.method },
      );
    }

    const outHeaders = new Headers();
    for (const headerName of ["content-type", "cache-control", "etag", "last-modified"]) {
      const value = upstreamResponse.headers.get(headerName);
      if (value) outHeaders.set(headerName, value);
    }
    const contentType = outHeaders.get("content-type") || "";
    if (isMutablePortalContent(contentType)) {
      outHeaders.set("cache-control", MUTABLE_PORTAL_CACHE_CONTROL);
      outHeaders.set("cdn-cache-control", "no-cache");
    }
    outHeaders.set("x-proxied-via", "zzdree.my.id");

    return new Response(request.method === "HEAD" ? null : upstreamResponse.body, {
      status: upstreamResponse.status,
      statusText: upstreamResponse.statusText,
      headers: outHeaders,
    });
  }

  return {
    async fetch(request: Request, env: Env): Promise<Response> {
      const url = new URL(request.url);
      const pathname = url.pathname;

      if (pathname === "/banklycs" || pathname === "/zzluxora") {
        return Response.redirect(`${url.origin}${pathname}/${url.search}`, 308);
      }

      const routeMatch = /^\/(banklycs|zzluxora)\/(download|sha256)(?:\/(.*))?$/.exec(pathname);
      if (routeMatch) {
        const appKey = routeMatch[1];
        const route = routeMatch[2];
        const remainder = routeMatch[3];

        if (!isAppKey(appKey)) return env.ASSETS.fetch(request);

        const queryKeys = [...url.searchParams.keys()];
        const tags = url.searchParams.getAll("tag");
        const queryInvalid = queryKeys.some((key) => key !== "tag") || tags.length > 1;
        const tagInput = tags.length === 1 ? tags[0] : null;
        const requestedTag = tagInput === null ? null : normalizeTag(tagInput);

        if (queryInvalid || requestedTag === undefined) {
          log("warn", "query_rejected", { app: appKey, route });
          return problem(400, "invalid-query", "Invalid query", "Only a single tag in the form v2.7 is accepted.", pathname, {
            method: request.method,
            headers: route === "sha256" ? corsHeaders() : undefined,
          });
        }

        if (route === "download") {
          if (remainder === undefined || remainder.includes("/") || remainder.includes("\\") || remainder.includes("%")) {
            log("warn", "path_rejected", { app: appKey, route });
            return problem(400, "invalid-path", "Invalid path", "Exactly one published asset name is accepted.", pathname, {
              method: request.method,
            });
          }
          return handleDownload(request, url, appKey, remainder, requestedTag);
        }

        if (remainder !== undefined) {
          log("warn", "path_rejected", { app: appKey, route });
          return problem(404, "not-found", "Not found", "This route does not accept a path suffix.", pathname, {
            method: request.method,
            headers: corsHeaders(),
          });
        }
        return handleChecksum(request, url, appKey, requestedTag);
      }

      for (const target of PROXY_TARGETS) {
        if (pathname.startsWith(target.prefix)) {
          return proxyPortal(request, url, target);
        }
      }

      return env.ASSETS.fetch(request);
    },
  };
}

const worker = createWorker();

export default worker;
