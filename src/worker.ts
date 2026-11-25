export interface Env {
  ASSETS: {
    fetch(request: Request | string): Promise<Response>;
  };
}

interface ProxyTarget {
  prefix: string;
  upstreamBase: string;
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

async function proxyPortal(request: Request, url: URL, target: ProxyTarget): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD" && request.method !== "OPTIONS") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  const relativePath = url.pathname.slice(target.prefix.length).replace(/^\/+/, "");
  const upstreamUrl = `${target.upstreamBase}/${relativePath}${url.search}`;

  const headers = new Headers();
  const accept = request.headers.get("accept");
  if (accept) headers.set("accept", accept);
  const acceptLang = request.headers.get("accept-language");
  if (acceptLang) headers.set("accept-language", acceptLang);
  headers.set("user-agent", "zzdree-edge-proxy/1.0 (+https://zzdree.my.id)");

  const upstreamResponse = await fetch(upstreamUrl, {
    method: request.method,
    headers,
    redirect: "follow",
  });

  const outHeaders = new Headers();
  for (const headerName of ["content-type", "cache-control", "etag", "last-modified"]) {
    const val = upstreamResponse.headers.get(headerName);
    if (val) outHeaders.set(headerName, val);
  }
  const ct = outHeaders.get("content-type") || "";
  if (ct.includes("text/html")) {
    outHeaders.set("cache-control", "public, max-age=180, must-revalidate");
  }
  outHeaders.set("x-proxied-via", "zzdree.my.id");

  return new Response(request.method === "HEAD" ? null : upstreamResponse.body, {
    status: upstreamResponse.status,
    statusText: upstreamResponse.statusText,
    headers: outHeaders,
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/banklycs") {
      return Response.redirect(`${url.origin}/banklycs/${url.search}`, 308);
    }
    if (url.pathname === "/zzluxora") {
      return Response.redirect(`${url.origin}/zzluxora/${url.search}`, 308);
    }

    for (const target of PROXY_TARGETS) {
      if (url.pathname.startsWith(target.prefix)) {
        return proxyPortal(request, url, target);
      }
    }

    return env.ASSETS.fetch(request);
  },
};
