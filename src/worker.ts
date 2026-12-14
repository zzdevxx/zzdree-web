export interface Env {
  ASSETS: {
    fetch(request: Request | string): Promise<Response>;
  };
  GITHUB_TOKEN?: string;
}

export interface ReleaseCache {
  match(key: Request): Promise<Response | undefined>;
  put(key: Request, value: Response): Promise<void>;
  delete?(key: Request): Promise<boolean>;
}

export interface WorkerDependencies {
  fetchImpl?: typeof fetch;
  now?: () => number;
  releaseCache?: ReleaseCache;
}

type AppKey = "banklycs" | "zzluxora" | "kinglight";
type DownloadVariant = "installer" | "portable" | "database";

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
  source?: "github-release-api" | "github-release-web";
}

interface ChecksumEntry {
  name: string;
  size: number;
  sha256: string;
}

interface ChecksumManifest {
  app: AppKey;
  tag: string;
  source: "github-release-api" | "github-release-web";
  default: ChecksumEntry;
  assets: ChecksumEntry[];
}

interface CachedRelease {
  v: number;
  app: AppKey;
  tag: string;
  cachedAt: number;
  assets: ReleaseAsset[];
  source?: "github-release-api" | "github-release-web";
}

type ReleaseLoadResult = { release: ReleaseRecord } | { response: Response };

interface AppConfig {
  repo: string;
  tagPattern: RegExp;
  tagExample: string;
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
  {
    prefix: "/kinglight/",
    upstreamBase: "https://zzdevxx.github.io/kinglight-download",
  },
];

const PROBLEM_BASE = "https://zzdree.my.id/problems/";
const DIGEST_PATTERN = /^sha256:([0-9a-f]{64})$/;
const PLAIN_DIGEST_PATTERN = /^[0-9a-f]{64}$/;
const TAG_PATTERN = /^v?\d+\.\d+(?:\.\d+)?$/;
const SEMVER_TAG_PATTERN = /^v?\d+\.\d+\.\d+$/;
const BANK_INSTALLER = /^Banklycs-Setup-\d+\.\d+\.\d+\.exe$/;
const ZZLUXORA_INSTALLER = /^ZZLUXORA-Setup-\d+\.\d+\.\d+\.exe$/;
const KINGLIGHT_INSTALLER = /^Kinglight_\d+\.\d+\.\d+_x64-setup\.exe$/;
const KINGLIGHT_PORTABLE = /^Kinglight_\d+\.\d+\.\d+_x64-portable\.zip$/;
const BANK_DATABASE = /^database_(\d{4})-(\d{2})-(\d{2})_(\d{2})-(\d{2})-(\d{2})\.db$/;
const RELEASE_CACHE_BASE = "https://zzdree.my.id/_internal/release-metadata/v1";
const RELEASE_CACHE_VERSION = 1;
const EXACT_RELEASE_TTL_MS = 300_000;
const LATEST_RELEASE_TTL_MS = 60_000;
const RELEASE_CACHE_APP_HEADER = "x-zzdree-release-app";
const RELEASE_CACHE_TAG_HEADER = "x-zzdree-release-tag";
const RELEASE_CACHE_CACHED_AT_HEADER = "x-zzdree-release-cached-at";
const RELEASE_CACHE_TTL_HEADER = "x-zzdree-release-ttl";
const MUTABLE_PORTAL_CACHE_CONTROL = "no-cache,max-age=0,must-revalidate";
const MENFESS_UPSTREAM_ORIGIN = "https://in26-menfess.zzdree.workers.dev";
const MENFESS_ALLOWED_METHODS = new Set(["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]);
const MENFESS_SAFE_REQUEST_HEADERS = [
  "accept",
  "accept-language",
  "content-type",
  "cookie",
  "origin",
  "referer",
  "x-requested-with",
] as const;
const IN26_UPSTREAM_ORIGIN = "https://in26-master.zzdree.workers.dev";
const IN26_ALLOWED_METHODS = new Set(["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]);
const IN26_SAFE_REQUEST_HEADERS = [
  "accept",
  "accept-language",
  "content-type",
  "cookie",
  "origin",
  "referer",
  "x-requested-with",
] as const;
const MUTABLE_PORTAL_MEDIA_TYPES = new Set([
  "text/html",
  "text/css",
  "application/javascript",
  "text/javascript",
  "application/json",
]);

function rewriteIn26SetCookie(cookie: string): string {
  return cookie.replace(/;\s*path=\/(?=[;\s]|$)/gi, "; Path=/in26");
}

function rewriteMenfessSetCookie(cookie: string): string {
  return cookie.replace(/;\s*path=\/(?=[;\s]|$)/gi, "; Path=/menfess");
}

function getSetCookieHeaders(headers: Headers): string[] {
  const withGetSetCookie = headers as Headers & { getSetCookie?: () => string[] };
  if (typeof withGetSetCookie.getSetCookie === "function") {
    return withGetSetCookie.getSetCookie();
  }
  const single = headers.get("set-cookie");
  return single ? [single] : [];
}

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
    tagPattern: TAG_PATTERN,
    tagExample: "v3.9.0",
    installer: BANK_INSTALLER,
    isAssetName: (name) => BANK_INSTALLER.test(name) || isBankDatabaseName(name),
    isDefaultAsset: (name) => isBankDatabaseName(name),
  },
  zzluxora: {
    repo: "zzluxora",
    tagPattern: TAG_PATTERN,
    tagExample: "v10.1",
    installer: ZZLUXORA_INSTALLER,
    isAssetName: (name) => ZZLUXORA_INSTALLER.test(name),
    isDefaultAsset: (name) => ZZLUXORA_INSTALLER.test(name),
  },
  kinglight: {
    repo: "kinglight",
    tagPattern: SEMVER_TAG_PATTERN,
    tagExample: "v0.2.0",
    installer: KINGLIGHT_INSTALLER,
    isAssetName: (name) => KINGLIGHT_INSTALLER.test(name) || KINGLIGHT_PORTABLE.test(name),
    isDefaultAsset: (name) => KINGLIGHT_INSTALLER.test(name),
  },
};

function isAppKey(value: string): value is AppKey {
  return value === "banklycs" || value === "zzluxora" || value === "kinglight";
}

function parseDownloadVariant(
  url: URL,
  app: AppKey,
  allowVariant: boolean,
): { variant: DownloadVariant | null; invalid: boolean } {
  const variants = url.searchParams.getAll("variant");
  if (!allowVariant) {
    return { variant: null, invalid: variants.length > 0 };
  }
  if (variants.length > 1) return { variant: null, invalid: true };
  if (variants.length === 0) return { variant: null, invalid: false };

  const raw = variants[0];
  if (raw === "installer") return { variant: "installer", invalid: false };
  if (raw === "portable" && app === "kinglight") return { variant: "portable", invalid: false };
  if (raw === "database" && app === "banklycs") return { variant: "database", invalid: false };
  return { variant: null, invalid: true };
}

function selectLatestAsset(
  app: AppKey,
  assets: ReleaseAsset[],
  variant: DownloadVariant | null,
): ReleaseAsset | undefined {
  if (app === "banklycs") {
    if (variant === "database") {
      return assets.find((candidate) => isBankDatabaseName(candidate.name));
    }
    return assets.find((candidate) => BANK_INSTALLER.test(candidate.name));
  }
  if (app === "zzluxora") {
    return assets.find((candidate) => ZZLUXORA_INSTALLER.test(candidate.name));
  }
  if (variant === "portable") {
    return assets.find((candidate) => KINGLIGHT_PORTABLE.test(candidate.name));
  }
  return assets.find((candidate) => KINGLIGHT_INSTALLER.test(candidate.name));
}

function normalizeTag(value: string, app: AppKey): string | null | undefined {
  if (!APPS[app].tagPattern.test(value)) return undefined;
  return `v${value.replace(/^v/, "")}`;
}

function sha256FromDigest(value: unknown): string | null | undefined {
  if (value === null) return null;
  if (typeof value !== "string") return undefined;
  const match = DIGEST_PATTERN.exec(value);
  return match ? match[1] : undefined;
}

function plainSha256(value: unknown): string | null | undefined {
  if (value === null) return null;
  if (typeof value !== "string" || !PLAIN_DIGEST_PATTERN.test(value)) return undefined;
  return value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseReleaseAssets(value: unknown, app: AppKey, tag: string): ReleaseAsset[] | null {
  if (!Array.isArray(value)) return null;

  const assets: ReleaseAsset[] = [];
  const seenNames = new Set<string>();

  for (const item of value) {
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

  return assets;
}

function parseCachedReleaseAssets(value: unknown, app: AppKey, tag: string): ReleaseAsset[] | null {
  if (!Array.isArray(value)) return null;

  const assets: ReleaseAsset[] = [];
  const seenNames = new Set<string>();

  for (const item of value) {
    if (!isRecord(item)) return null;
    if (typeof item.name !== "string" || item.name.length === 0 || item.name.includes("/") || item.name.includes("\\")) {
      return null;
    }
    if (typeof item.size !== "number" || !Number.isSafeInteger(item.size) || item.size < 0) return null;
    if (typeof item.browserDownloadUrl !== "string") return null;
    if (item.browserDownloadUrl !== expectedAssetUrl(app, tag, item.name)) return null;

    const sha256 = plainSha256(item.sha256);
    if (sha256 === undefined) return null;
    if (seenNames.has(item.name)) return null;
    seenNames.add(item.name);

    assets.push({
      name: item.name,
      size: item.size,
      browserDownloadUrl: item.browserDownloadUrl,
      sha256,
    });
  }

  return assets;
}

function parseRelease(payload: unknown, requestedTag: string | null, app: AppKey): ReleaseRecord | null {
  if (!isRecord(payload)) return null;
  if (payload.draft === true || payload.prerelease === true) return null;
  if (typeof payload.tag_name !== "string") return null;

  const tag = normalizeTag(payload.tag_name, app);
  if (!tag) return null;
  if (requestedTag !== null && tag !== requestedTag) return null;

  const assets = parseReleaseAssets(payload.assets, app, tag);
  if (!assets) return null;

  return { tag, assets };
}

function parseCachedRelease(
  payload: unknown,
  requestedTag: string | null,
  app: AppKey,
  now: number,
): ReleaseRecord | null {
  if (!isRecord(payload)) return null;
  if (payload.v !== RELEASE_CACHE_VERSION) return null;
  if (payload.app !== app) return null;
  if (typeof payload.tag !== "string") return null;

  const tag = normalizeTag(payload.tag, app);
  if (!tag || tag !== payload.tag) return null;
  if (requestedTag !== null && tag !== requestedTag) return null;

  if (typeof payload.cachedAt !== "number" || !Number.isSafeInteger(payload.cachedAt) || payload.cachedAt < 0) {
    return null;
  }
  const age = now - payload.cachedAt;
  if (!Number.isSafeInteger(age) || age < 0 || age >= releaseCacheTtlMs(requestedTag)) return null;

  const assets = parseCachedReleaseAssets(payload.assets, app, tag);
  if (!assets) return null;

  const source = payload.source === "github-release-web" ? "github-release-web" : "github-release-api";
  return { tag, assets, source };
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

function releaseCacheTtlMs(requestedTag: string | null): number {
  return requestedTag === null ? LATEST_RELEASE_TTL_MS : EXACT_RELEASE_TTL_MS;
}

function releaseCacheControl(requestedTag: string | null): string {
  return `public, max-age=${releaseCacheTtlMs(requestedTag) / 1000}, must-revalidate`;
}

function releaseCacheKey(app: AppKey, requestedTag: string | null): Request {
  const label = requestedTag ?? "latest";
  return new Request(`${RELEASE_CACHE_BASE}/${app}/${label}`, { method: "GET" });
}

function releaseCacheKeyId(key: Request | string): string {
  return typeof key === "string" ? key : key.url;
}

function createMemoryReleaseCache(): ReleaseCache {
  const entries = new Map<string, Response>();

  return {
    async match(key: Request): Promise<Response | undefined> {
      const response = entries.get(releaseCacheKeyId(key));
      return response ? response.clone() : undefined;
    },
    async put(key: Request, value: Response): Promise<void> {
      entries.set(releaseCacheKeyId(key), value.clone());
    },
    async delete(key: Request): Promise<boolean> {
      return entries.delete(releaseCacheKeyId(key));
    },
  };
}

function resolveGlobalReleaseCache(): ReleaseCache | undefined {
  const candidate = (globalThis as { caches?: { default?: ReleaseCache } }).caches?.default;
  return candidate;
}

function retryAfterValue(value: string | null): string | null {
  if (value === null) return null;
  const trimmed = value.trim();
  if (/^\d+$/.test(trimmed)) return trimmed;
  if (Number.isNaN(Date.parse(trimmed))) return null;
  return trimmed;
}

function numericHeader(headers: Headers, name: string): number | undefined {
  const raw = headers.get(name);
  if (raw === null) return undefined;
  const value = Number(raw);
  return Number.isSafeInteger(value) ? value : undefined;
}

function rateLimitFields(headers: Headers): Record<string, string | number> {
  const fields: Record<string, string | number> = {};
  const retryAfter = retryAfterValue(headers.get("retry-after"));
  if (retryAfter !== null) fields.retry_after = retryAfter;

  for (const name of [
    "x-ratelimit-limit",
    "x-ratelimit-remaining",
    "x-ratelimit-reset",
    "x-ratelimit-used",
  ]) {
    const value = numericHeader(headers, name);
    if (value !== undefined) fields[name.replaceAll("-", "_")] = value;
  }

  const resource = headers.get("x-ratelimit-resource");
  if (resource !== null) fields.x_ratelimit_resource = resource;
  return fields;
}

function cloneReleaseLoadResult(result: ReleaseLoadResult, method: string): ReleaseLoadResult {
  if (!("response" in result)) return { release: result.release };

  const { response } = result;
  if (method !== "HEAD") return { response: response.clone() };
  return {
    response: new Response(null, {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
    }),
  };
}

function cacheFailureReason(
  payload: unknown,
  requestedTag: string | null,
  now: number,
): "expired" | "invalid" {
  if (!isRecord(payload)) return "invalid";
  if (typeof payload.cachedAt !== "number" || !Number.isSafeInteger(payload.cachedAt)) return "invalid";
  return now - payload.cachedAt >= releaseCacheTtlMs(requestedTag) ? "expired" : "invalid";
}

export function createWorker(dependencies: WorkerDependencies = {}) {
  const fetchImpl = dependencies.fetchImpl ?? fetch;
  const now = dependencies.now ?? (() => Date.now());
  const releaseCache = dependencies.releaseCache ?? resolveGlobalReleaseCache() ?? createMemoryReleaseCache();
  const releaseInflight = new Map<string, Promise<ReleaseLoadResult>>();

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

  async function deleteCachedRelease(
    key: Request,
    app: AppKey,
    requestedTag: string | null,
    reason: string,
  ): Promise<void> {
    if (!releaseCache.delete) return;
    try {
      await releaseCache.delete(key);
    } catch (error) {
      log("warn", "release_cache_delete_failed", {
        app,
        tag: requestedTag ?? "latest",
        reason,
        failure: error instanceof Error ? error.name : "UnknownError",
      });
    }
  }

  async function readCachedRelease(
    app: AppKey,
    requestedTag: string | null,
    key: Request,
  ): Promise<ReleaseRecord | null> {
    let cachedResponse: Response | undefined;
    try {
      cachedResponse = await releaseCache.match(key);
    } catch (error) {
      log("warn", "release_cache_read_failed", {
        app,
        tag: requestedTag ?? "latest",
        failure: error instanceof Error ? error.name : "UnknownError",
      });
      return null;
    }

    if (!cachedResponse) return null;

    if (cachedResponse.status !== 200) {
      log("warn", "release_cache_invalid", {
        app,
        tag: requestedTag ?? "latest",
        reason: "status",
        status: cachedResponse.status,
      });
      await deleteCachedRelease(key, app, requestedTag, "status");
      return null;
    }

    let payload: unknown;
    try {
      payload = await cachedResponse.json();
    } catch (error) {
      log("warn", "release_cache_invalid", {
        app,
        tag: requestedTag ?? "latest",
        reason: "decode",
        failure: error instanceof Error ? error.name : "UnknownError",
      });
      await deleteCachedRelease(key, app, requestedTag, "decode");
      return null;
    }

    const release = parseCachedRelease(payload, requestedTag, app, now());
    const payloadCachedAt = isRecord(payload) ? payload.cachedAt : undefined;
    const headersValid = release !== null
      && cachedResponse.headers.get(RELEASE_CACHE_APP_HEADER) === app
      && cachedResponse.headers.get(RELEASE_CACHE_TAG_HEADER) === release.tag
      && cachedResponse.headers.get(RELEASE_CACHE_CACHED_AT_HEADER) === String(payloadCachedAt)
      && cachedResponse.headers.get(RELEASE_CACHE_TTL_HEADER) === String(releaseCacheTtlMs(requestedTag));

    if (!release || !headersValid) {
      const reason = cacheFailureReason(payload, requestedTag, now());
      log("warn", "release_cache_invalid", {
        app,
        tag: requestedTag ?? "latest",
        reason,
      });
      await deleteCachedRelease(key, app, requestedTag, reason);
      return null;
    }

    log("info", "release_cache_hit", { app, tag: release.tag });
    return release;
  }

  async function writeCachedRelease(
    app: AppKey,
    requestedTag: string | null,
    key: Request,
    release: ReleaseRecord,
  ): Promise<void> {
    const cachedAt = now();
    const payload: CachedRelease = {
      v: RELEASE_CACHE_VERSION,
      app,
      tag: release.tag,
      cachedAt,
      assets: release.assets,
      ...(release.source === "github-release-web" ? { source: "github-release-web" } : {}),
    };
    const headers = new Headers({
      "content-type": "application/json; charset=utf-8",
      "cache-control": releaseCacheControl(requestedTag),
      [RELEASE_CACHE_APP_HEADER]: app,
      [RELEASE_CACHE_TAG_HEADER]: release.tag,
      [RELEASE_CACHE_CACHED_AT_HEADER]: String(cachedAt),
      [RELEASE_CACHE_TTL_HEADER]: String(releaseCacheTtlMs(requestedTag)),
    });

    try {
      await releaseCache.put(
        key,
        new Response(JSON.stringify(payload), { status: 200, headers }),
      );
    } catch (error) {
      log("warn", "release_cache_put_failed", {
        app,
        tag: release.tag,
        failure: error instanceof Error ? error.name : "UnknownError",
      });
    }
  }

  function parseExpandedAssetsHtml(html: string, app: AppKey, tag: string): { name: string; sha256: string }[] {
    const config = APPS[app];
    const escapedRepo = config.repo.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const escapedTag = tag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const hrefPattern = new RegExp(`href="/zzdevxx/${escapedRepo}/releases/download/${escapedTag}/([^"?#<>\\s]+)"`);
    const digestPattern = /sha256:([0-9a-f]{64})/;
    const items = html.match(/<li\b[^>]*>[\s\S]*?<\/li>/gi) ?? [];
    const parsed: { name: string; sha256: string }[] = [];
    const seen = new Set<string>();

    for (const block of items) {
      const hrefMatch = hrefPattern.exec(block);
      if (!hrefMatch) continue;
      let decodedName: string;
      try {
        decodedName = decodeURIComponent(hrefMatch[1]);
      } catch {
        continue;
      }
      if (!decodedName || decodedName.includes("/") || decodedName.includes("\\")) continue;
      if (!config.isAssetName(decodedName) || seen.has(decodedName)) continue;

      const digestMatch = digestPattern.exec(block);
      if (!digestMatch) continue;

      seen.add(decodedName);
      parsed.push({ name: decodedName, sha256: digestMatch[1] });
    }

    return parsed;
  }

  async function resolveLatestTagFromWeb(app: AppKey): Promise<string | null> {
    const config = APPS[app];
    const latestUrl = `https://github.com/zzdevxx/${config.repo}/releases/latest`;
    let response: Response;
    try {
      response = await fetchImpl(latestUrl, {
        method: "GET",
        headers: {
          accept: "text/html",
          "user-agent": "zzdree-edge-download/1.0 (+https://zzdree.my.id)",
        },
        redirect: "manual",
      });
    } catch {
      return null;
    }

    const location = response.headers.get("location");
    const candidate = location ?? response.url;
    const match = /\/releases\/tag\/([^/?#]+)$/.exec(candidate);
    if (!match) return null;
    let rawTag: string;
    try {
      rawTag = decodeURIComponent(match[1]);
    } catch {
      return null;
    }
    return normalizeTag(rawTag, app) ?? null;
  }

  async function loadReleaseFromGitHubWeb(
    app: AppKey,
    requestedTag: string | null,
    url: URL,
  ): Promise<ReleaseLoadResult | null> {
    const config = APPS[app];
    const resolvedTag = requestedTag ?? await resolveLatestTagFromWeb(app);
    if (!resolvedTag) return null;

    const expandedUrl = `https://github.com/zzdevxx/${config.repo}/releases/expanded_assets/${resolvedTag}`;
    let expandedResponse: Response;
    try {
      expandedResponse = await fetchImpl(expandedUrl, {
        method: "GET",
        headers: {
          accept: "text/html",
          "user-agent": "zzdree-edge-download/1.0 (+https://zzdree.my.id)",
        },
        redirect: "follow",
      });
    } catch {
      return null;
    }

    if (expandedResponse.status === 404) {
      return {
        response: problem(
          404,
          "release-not-found",
          "Release not found",
          requestedTag === null
            ? "No published release is available for this app."
            : `The requested release ${requestedTag} is not published.`,
          url.pathname,
          { headers: corsHeaders() },
        ),
      };
    }

    if (!expandedResponse.ok) return null;

    let html: string;
    try {
      html = await expandedResponse.text();
    } catch {
      return null;
    }

    const candidates = parseExpandedAssetsHtml(html, app, resolvedTag);
    if (candidates.length === 0) return null;

    const resolvedAssets: ReleaseAsset[] = [];
    for (const candidate of candidates) {
      const downloadUrl = expectedAssetUrl(app, resolvedTag, candidate.name);
      let headResponse: Response;
      try {
        headResponse = await fetchImpl(downloadUrl, {
          method: "HEAD",
          headers: {
            accept: "application/octet-stream",
            "user-agent": "zzdree-edge-download/1.0 (+https://zzdree.my.id)",
          },
          redirect: "follow",
        });
      } catch {
        return null;
      }

      if (!headResponse.ok) return null;
      const rawLength = headResponse.headers.get("content-length");
      const size = rawLength === null ? Number.NaN : Number(rawLength);
      if (!Number.isSafeInteger(size) || size <= 0) return null;

      resolvedAssets.push({
        name: candidate.name,
        size,
        browserDownloadUrl: downloadUrl,
        sha256: candidate.sha256,
      });
    }

    return {
      release: {
        tag: resolvedTag,
        assets: resolvedAssets,
        source: "github-release-web",
      },
    };
  }

  async function loadReleaseFromUpstream(
    app: AppKey,
    requestedTag: string | null,
    url: URL,
    key: Request,
    githubToken?: string,
  ): Promise<ReleaseLoadResult> {
    const cached = await readCachedRelease(app, requestedTag, key);
    if (cached) return { release: cached };

    log("info", "release_cache_miss", { app, tag: requestedTag ?? "latest" });
    const config = APPS[app];
    const apiUrl = requestedTag === null
      ? `https://api.github.com/repos/zzdevxx/${config.repo}/releases/latest`
      : `https://api.github.com/repos/zzdevxx/${config.repo}/releases/tags/${requestedTag}`;

    const apiHeaders: Record<string, string> = {
      accept: "application/vnd.github+json",
      "user-agent": "zzdree-edge-download/1.0 (+https://zzdree.my.id)",
      "x-github-api-version": "2022-11-28",
    };
    if (githubToken) {
      apiHeaders.authorization = `Bearer ${githubToken}`;
    }

    let apiResponse: Response;
    try {
      apiResponse = await fetchImpl(apiUrl, {
        method: "GET",
        headers: apiHeaders,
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
          { headers: corsHeaders() },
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
          { headers: corsHeaders() },
        ),
      };
    }

    if (!apiResponse.ok) {
      const tag = requestedTag ?? "latest";
      const problemHeaders = new Headers(corsHeaders());
      const retryAfter = retryAfterValue(apiResponse.headers.get("retry-after"));
      if (retryAfter !== null) problemHeaders.set("retry-after", retryAfter);

      if (apiResponse.status === 403 || apiResponse.status === 429) {
        log("warn", "release_api_rate_limited", {
          app,
          tag,
          status: apiResponse.status,
          ...rateLimitFields(apiResponse.headers),
        });
      }
      log("warn", "release_api_status", { app, tag, status: apiResponse.status });

      if (apiResponse.status === 403 || apiResponse.status === 429) {
        const webFallback = await loadReleaseFromGitHubWeb(app, requestedTag, url);
        if (webFallback) {
          if ("release" in webFallback) {
            await writeCachedRelease(app, requestedTag, key, webFallback.release);
            log("info", "release_web_fallback_hit", { app, tag: webFallback.release.tag });
          }
          return webFallback;
        }
      }

      return {
        response: problem(
          502,
          "upstream-error",
          "Release API error",
          "GitHub Releases returned an unexpected response.",
          url.pathname,
          { headers: problemHeaders },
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
          { headers: corsHeaders() },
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
          { headers: corsHeaders() },
        ),
      };
    }

    await writeCachedRelease(app, requestedTag, key, release);
    return { release };
  }

  async function loadRelease(
    app: AppKey,
    requestedTag: string | null,
    url: URL,
    method: string,
    githubToken?: string,
  ): Promise<ReleaseLoadResult> {
    const key = releaseCacheKey(app, requestedTag);
    const inflightKey = `${app}:${requestedTag ?? "latest"}`;

    try {
      const pending = releaseInflight.get(inflightKey);
      let result: ReleaseLoadResult;

      if (pending) {
        result = await pending;
      } else {
        let promise: Promise<ReleaseLoadResult>;
        promise = Promise.resolve()
          .then(() => loadReleaseFromUpstream(app, requestedTag, url, key, githubToken))
          .finally(() => {
            if (releaseInflight.get(inflightKey) === promise) releaseInflight.delete(inflightKey);
          });
        releaseInflight.set(inflightKey, promise);
        result = await promise;
      }

      return cloneReleaseLoadResult(result, method);
    } catch (error) {
      log("error", "release_load_failed", {
        app,
        tag: requestedTag ?? "latest",
        reason: error instanceof Error ? error.name : "UnknownError",
      });
      return {
        response: problem(
          502,
          "upstream-error",
          "Release API error",
          "Release metadata could not be resolved.",
          url.pathname,
          { method, headers: corsHeaders() },
        ),
      };
    }
  }

  async function handleDownload(
    request: Request,
    url: URL,
    app: AppKey,
    assetName: string,
    requestedTag: string | null,
    githubToken?: string,
    variant: DownloadVariant | null = null,
  ): Promise<Response> {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return problem(405, "method-not-allowed", "Method not allowed", "Use GET or HEAD.", url.pathname, {
        method: request.method,
        headers: { allow: "GET, HEAD" },
      });
    }

    const isLatestAlias = assetName === "latest";
    if (!isLatestAlias && !APPS[app].isAssetName(assetName)) {
      log("warn", "asset_name_rejected", { app, path: "download" });
      return problem(400, "invalid-asset", "Invalid asset", "That asset name is not published through this route.", url.pathname, {
        method: request.method,
      });
    }

    const loaded = await loadRelease(app, requestedTag, url, request.method, githubToken);
    if ("response" in loaded) return loaded.response;
    const { release } = loaded;

    const asset = isLatestAlias
      ? selectLatestAsset(app, release.assets, variant)
      : release.assets.find((candidate) => candidate.name === assetName);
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
    githubToken?: string,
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

    const loaded = await loadRelease(app, requestedTag, url, request.method, githubToken);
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
      source: release.source ?? "github-release-api",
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

  async function proxyIn26(request: Request, url: URL): Promise<Response> {
    if (!IN26_ALLOWED_METHODS.has(request.method)) {
      return problem(405, "method-not-allowed", "Method not allowed", "Use GET, HEAD, POST, PUT, PATCH, DELETE, or OPTIONS.", url.pathname, {
        method: request.method,
        headers: { allow: "GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS" },
      });
    }

    const strippedPath = url.pathname.slice("/in26/".length).replace(/^\/+/, "");
    const isAssetRoute = strippedPath.startsWith("assets/");
    const upstreamUrl = `${IN26_UPSTREAM_ORIGIN}/${strippedPath}${url.search}`;

    const headers = new Headers();
    for (const name of IN26_SAFE_REQUEST_HEADERS) {
      const value = request.headers.get(name);
      if (value !== null) headers.set(name, value);
    }
    if (isAssetRoute) {
      const ifNoneMatch = request.headers.get("if-none-match");
      if (ifNoneMatch !== null) headers.set("if-none-match", ifNoneMatch);
      const ifModifiedSince = request.headers.get("if-modified-since");
      if (ifModifiedSince !== null) headers.set("if-modified-since", ifModifiedSince);
    }
    headers.delete("accept-encoding");
    if (!isAssetRoute) {
      headers.delete("if-none-match");
      headers.delete("if-modified-since");
    }
    headers.set("user-agent", "zzdree-edge-proxy/1.0 (+https://zzdree.my.id)");

    const hasBody = request.method !== "GET" && request.method !== "HEAD" && request.body !== null;
    let upstreamResponse: Response;
    try {
      upstreamResponse = await fetchImpl(upstreamUrl, {
        method: request.method,
        headers,
        body: hasBody ? request.body : undefined,
        redirect: "manual",
      });
    } catch (error) {
      log("error", "in26_transport_failed", {
        app: "/in26/",
        path: url.pathname,
        reason: error instanceof Error ? error.name : "UnknownError",
      });
      return problem(
        502,
        "upstream-unavailable",
        "IN26 portal unavailable",
        "The IN26 Master portal could not be reached.",
        url.pathname,
        { method: request.method },
      );
    }

    const outHeaders = new Headers();
    for (const headerName of ["content-type", "cache-control", "etag", "last-modified", "vary", "allow"]) {
      const value = upstreamResponse.headers.get(headerName);
      if (value !== null) outHeaders.set(headerName, value);
    }

    if (upstreamResponse.status >= 300 && upstreamResponse.status < 400) {
      const location = upstreamResponse.headers.get("location");
      if (location !== null) {
        const rewrittenLocation = location.startsWith("/") && !location.startsWith("//") && location !== "/in26" && !location.startsWith("/in26/")
          ? `/in26${location}`
          : location;
        outHeaders.set("location", rewrittenLocation);
      }
    }

    for (const cookie of getSetCookieHeaders(upstreamResponse.headers)) {
      outHeaders.append("set-cookie", rewriteIn26SetCookie(cookie));
    }

    const contentType = outHeaders.get("content-type") ?? "";
    const isHtmlResponse = contentType.toLowerCase().includes("text/html");
    const isApiRoute = strippedPath === "api" || strippedPath.startsWith("api/");

    if (isHtmlResponse || isApiRoute) {
      outHeaders.set("cache-control", MUTABLE_PORTAL_CACHE_CONTROL);
      outHeaders.set("cdn-cache-control", "no-cache");
    }
    outHeaders.set("x-proxied-via", "zzdree.my.id");

    if (upstreamResponse.status === 200 && isHtmlResponse) {
      outHeaders.delete("content-length");
      outHeaders.delete("content-encoding");
      if (request.method === "HEAD") {
        return new Response(null, {
          status: upstreamResponse.status,
          statusText: upstreamResponse.statusText,
          headers: outHeaders,
        });
      }
      const html = await upstreamResponse.text();
      const rewrittenHtml = html
        .replaceAll('src="/assets/', 'src="/in26/assets/')
        .replaceAll('href="/assets/', 'href="/in26/assets/');
      return new Response(rewrittenHtml, {
        status: upstreamResponse.status,
        statusText: upstreamResponse.statusText,
        headers: outHeaders,
      });
    }

    return new Response(request.method === "HEAD" ? null : upstreamResponse.body, {
      status: upstreamResponse.status,
      statusText: upstreamResponse.statusText,
      headers: outHeaders,
    });
  }

  async function proxyMenfess(request: Request, url: URL): Promise<Response> {
    if (!MENFESS_ALLOWED_METHODS.has(request.method)) {
      return problem(405, "method-not-allowed", "Method not allowed", "Use GET, HEAD, POST, PUT, PATCH, DELETE, or OPTIONS.", url.pathname, {
        method: request.method,
        headers: { allow: "GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS" },
      });
    }

    // The menfess worker is built with basePath=/menfess, so the full
    // /menfess-prefixed path is forwarded upstream unchanged.
    const strippedPath = url.pathname.slice("/menfess".length);
    const isAssetRoute = strippedPath.startsWith("/_next/");
    const upstreamUrl = `${MENFESS_UPSTREAM_ORIGIN}${url.pathname}${url.search}`;

    const headers = new Headers();
    for (const name of MENFESS_SAFE_REQUEST_HEADERS) {
      const value = request.headers.get(name);
      if (value !== null) headers.set(name, value);
    }
    if (isAssetRoute) {
      const ifNoneMatch = request.headers.get("if-none-match");
      if (ifNoneMatch !== null) headers.set("if-none-match", ifNoneMatch);
      const ifModifiedSince = request.headers.get("if-modified-since");
      if (ifModifiedSince !== null) headers.set("if-modified-since", ifModifiedSince);
    }
    headers.delete("accept-encoding");
    if (!isAssetRoute) {
      headers.delete("if-none-match");
      headers.delete("if-modified-since");
    }
    headers.set("user-agent", "zzdree-edge-proxy/1.0 (+https://zzdree.my.id)");

    const hasBody = request.method !== "GET" && request.method !== "HEAD" && request.body !== null;
    let upstreamResponse: Response;
    try {
      upstreamResponse = await fetchImpl(upstreamUrl, {
        method: request.method,
        headers,
        body: hasBody ? request.body : undefined,
        redirect: "manual",
      });
    } catch (error) {
      log("error", "menfess_transport_failed", {
        app: "/menfess/",
        path: url.pathname,
        reason: error instanceof Error ? error.name : "UnknownError",
      });
      return problem(
        502,
        "upstream-unavailable",
        "Menfess portal unavailable",
        "The Menfess portal could not be reached.",
        url.pathname,
        { method: request.method },
      );
    }

    const outHeaders = new Headers();
    for (const headerName of ["content-type", "cache-control", "content-length", "content-encoding", "etag", "last-modified", "vary", "allow"]) {
      const value = upstreamResponse.headers.get(headerName);
      if (value !== null) outHeaders.set(headerName, value);
    }

    if (upstreamResponse.status >= 300 && upstreamResponse.status < 400) {
      const location = upstreamResponse.headers.get("location");
      if (location !== null) {
        const rewrittenLocation = location.startsWith("/") && !location.startsWith("//") && location !== "/menfess" && !location.startsWith("/menfess/")
          ? `/menfess${location}`
          : location;
        outHeaders.set("location", rewrittenLocation);
      }
    }

    for (const cookie of getSetCookieHeaders(upstreamResponse.headers)) {
      outHeaders.append("set-cookie", rewriteMenfessSetCookie(cookie));
    }

    const contentType = outHeaders.get("content-type") ?? "";
    const isHtmlResponse = contentType.toLowerCase().includes("text/html");
    const isApiRoute = strippedPath === "/api" || strippedPath.startsWith("/api/");

    if (isHtmlResponse || isApiRoute) {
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

      if (pathname === "/banklycs" || pathname === "/zzluxora" || pathname === "/kinglight" || pathname === "/in26") {
        return Response.redirect(`${url.origin}${pathname}/${url.search}`, 308);
      }

      const routeMatch = /^\/(banklycs|zzluxora|kinglight)\/(download|sha256)(?:\/(.*))?$/.exec(pathname);
      if (routeMatch) {
        const appKey = routeMatch[1];
        const route = routeMatch[2];
        const remainder = routeMatch[3];

        if (!isAppKey(appKey)) return env.ASSETS.fetch(request);

        const allowVariant = route === "download" && remainder === "latest";
        const queryKeys = [...url.searchParams.keys()];
        const tags = url.searchParams.getAll("tag");
        const variantParse = parseDownloadVariant(url, appKey, allowVariant);
        const queryInvalid =
          queryKeys.some((key) => key !== "tag" && !(allowVariant && key === "variant"))
          || tags.length > 1
          || variantParse.invalid;
        const tagInput = tags.length === 1 ? tags[0] : null;
        const requestedTag = tagInput === null ? null : normalizeTag(tagInput, appKey);

        if (queryInvalid || requestedTag === undefined) {
          log("warn", "query_rejected", { app: appKey, route });
          return problem(
            400,
            "invalid-query",
            "Invalid query",
            allowVariant
              ? `Only a single tag in the form ${APPS[appKey].tagExample} and valid download variant are accepted.`
              : `Only a single tag in the form ${APPS[appKey].tagExample} is accepted.`,
            pathname,
            {
              method: request.method,
              headers: route === "sha256" ? corsHeaders() : undefined,
            },
          );
        }

        if (route === "download") {
          if (remainder === undefined || remainder.includes("/") || remainder.includes("\\") || remainder.includes("%")) {
            log("warn", "path_rejected", { app: appKey, route });
            return problem(400, "invalid-path", "Invalid path", "Exactly one published asset name is accepted.", pathname, {
              method: request.method,
            });
          }
          return handleDownload(request, url, appKey, remainder, requestedTag, env.GITHUB_TOKEN, variantParse.variant);
        }

        if (remainder !== undefined) {
          log("warn", "path_rejected", { app: appKey, route });
          return problem(404, "not-found", "Not found", "This route does not accept a path suffix.", pathname, {
            method: request.method,
            headers: corsHeaders(),
          });
        }
        return handleChecksum(request, url, appKey, requestedTag, env.GITHUB_TOKEN);
      }

      if (pathname === "/menfess" || pathname.startsWith("/menfess/")) {
        return proxyMenfess(request, url);
      }

      if (pathname.startsWith("/in26/")) {
        return proxyIn26(request, url);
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
