import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';

import { createWorker } from '../src/worker.ts';

const ORIGIN = 'https://zzdree.my.id';
const INSTALLERS = {
  banklycs: 'Banklycs-Setup-2.7.0.exe',
  zzluxora: 'ZZLUXORA-Setup-10.1.0.exe',
  kinglight: 'Kinglight_0.2.0_x64-setup.exe',
};
const DATABASE = 'database_2026-11-26_03-48-00.db';
const ASSET_HEADERS = {
  'content-type': 'application/octet-stream',
  'content-length': '11',
  etag: '"release-asset"',
  'last-modified': 'Thu, 26 Nov 2026 00:00:00 GMT',
  'accept-ranges': 'bytes',
};

const env = {
  ASSETS: {
    async fetch(request) {
      return new Response(`STATIC:${new URL(request.url).pathname}`, {
        headers: { 'content-type': 'text/plain' },
      });
    },
  },
};

function digestFor(name) {
  return createHash('sha256').update(name).digest('hex');
}

function releaseAsset(app, tag, name, overrides = {}) {
  return {
    name,
    size: 11,
    digest: `sha256:${digestFor(`${tag}:${name}`)}`,
    browser_download_url: `https://github.com/zzdevxx/${app}/releases/download/${tag}/${name}`,
    content_type: 'application/octet-stream',
    state: 'uploaded',
    ...overrides,
  };
}

function release(app, tag, assets, overrides = {}) {
  return {
    tag_name: tag,
    draft: false,
    prerelease: false,
    assets,
    ...overrides,
  };
}

function json(payload, init = {}) {
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: { 'content-type': 'application/json' },
    ...init,
  });
}

function tracker(handler) {
  const calls = [];
  const fetchImpl = async (input, init = {}) => {
    const url = typeof input === 'string' ? input : input.url;
    calls.push({ url, init, headers: new Headers(init.headers ?? {}) });
    return handler(url, init);
  };
  return { fetchImpl, calls };
}

function streamResponse(chunks, headers = ASSET_HEADERS) {
  let reads = 0;
  const encoder = new TextEncoder();
  const remaining = [...chunks];
  const body = new ReadableStream({
    pull(controller) {
      reads += 1;
      const chunk = remaining.shift();
      if (chunk === undefined) {
        controller.close();
        return;
      }
      controller.enqueue(encoder.encode(chunk));
    },
  });
  return {
    response: new Response(body, { status: 200, headers }),
    get reads() {
      return reads;
    },
  };
}

function deferred() {
  let resolve;
  const promise = new Promise((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

function cacheKeyFor(app, tag) {
  return `https://zzdree.my.id/_internal/release-metadata/v1/${app}/${tag ?? 'latest'}`;
}

function memoryReleaseCache() {
  const entries = new Map();
  const puts = [];
  const deletes = [];
  const idOf = (key) => typeof key === 'string' ? key : key.url;

  return {
    puts,
    deletes,
    seed(key, response) {
      entries.set(idOf(key), response.clone());
    },
    async match(key) {
      const response = entries.get(idOf(key));
      return response ? response.clone() : undefined;
    },
    async put(key, response) {
      const stored = response.clone();
      puts.push({ key: idOf(key), response: stored.clone() });
      entries.set(idOf(key), stored);
    },
    async delete(key) {
      deletes.push(idOf(key));
      return entries.delete(idOf(key));
    },
  };
}

function workerFor(handler, options = {}) {
  const { fetchImpl, calls } = tracker(handler);
  let current = options.now ?? Date.parse('2026-11-26T00:00:00Z');
  const releaseCache = options.useDefaultCache ? undefined : (options.cache ?? memoryReleaseCache());
  const dependencies = { fetchImpl, now: () => current };
  if (releaseCache) dependencies.releaseCache = releaseCache;

  return {
    worker: createWorker(dependencies),
    calls,
    cache: releaseCache,
    advance(ms) {
      current += ms;
      return current;
    },
    currentTime() {
      return current;
    },
  };
}

function apiCallCount(calls) {
  return calls.filter(({ url }) => url.startsWith('https://api.github.com/repos/')).length;
}

async function cachedPayload(cache, app, tag) {
  const response = await cache.match(new Request(cacheKeyFor(app, tag), { method: 'GET' }));
  assert.ok(response, `expected cached release for ${app}:${tag ?? 'latest'}`);
  return response.json();
}

function releaseCacheResponse(app, tag, cachedAt, assets) {
  return new Response(JSON.stringify({ v: 1, app, tag, cachedAt, assets }), {
    status: 200,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'x-zzdree-release-app': app,
      'x-zzdree-release-tag': tag,
      'x-zzdree-release-cached-at': String(cachedAt),
      'x-zzdree-release-ttl': String(tag === 'latest' ? 60_000 : 300_000),
    },
  });
}

function cachedAsset(app, tag, name, overrides = {}) {
  const asset = releaseAsset(app, tag, name, overrides);
  return {
    name: asset.name,
    size: asset.size,
    browserDownloadUrl: asset.browser_download_url,
    sha256: typeof asset.digest === 'string' && asset.digest.startsWith('sha256:') ? asset.digest.slice('sha256:'.length) : asset.digest,
  };
}

async function problemDetails(response) {
  assert.equal(response.headers.get('content-type'), 'application/problem+json; charset=utf-8');
  return response.json();
}

test('existing redirects, portal proxy, and static fallback stay intact', async () => {
  const { worker, calls } = workerFor(async (url) => {
    if (url.startsWith('https://zzdevxx.github.io/banklycs-download/')) {
      return new Response('PORTAL', { headers: { 'content-type': 'text/html; charset=utf-8' } });
    }
    throw new Error(`Unexpected fetch ${url}`);
  });

  const bankRedirect = await worker.fetch(new Request(`${ORIGIN}/banklycs?tag=v2.7`), env);
  assert.equal(bankRedirect.status, 308);
  assert.equal(bankRedirect.headers.get('location'), `${ORIGIN}/banklycs/?tag=v2.7`);

  const zzRedirect = await worker.fetch(new Request(`${ORIGIN}/zzluxora`), env);
  assert.equal(zzRedirect.status, 308);
  assert.equal(zzRedirect.headers.get('location'), `${ORIGIN}/zzluxora/`);

  const proxy = await worker.fetch(new Request(`${ORIGIN}/banklycs/index.html?from=hub`, {
    headers: { accept: 'text/html', 'accept-language': 'id' },
  }), env);
  assert.equal(proxy.status, 200);
  assert.equal(await proxy.text(), 'PORTAL');
  assert.equal(proxy.headers.get('x-proxied-via'), 'zzdree.my.id');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://zzdevxx.github.io/banklycs-download/index.html?from=hub');

  const staticResponse = await worker.fetch(new Request(`${ORIGIN}/privacy`), env);
  assert.equal(staticResponse.status, 200);
  assert.equal(await staticResponse.text(), 'STATIC:/privacy');
  assert.equal(calls.length, 1);
});

test('Kinglight has a trailing-slash redirect and proxies its complete static portal', async () => {
  const { worker, calls } = workerFor(async (url) => {
    if (url === 'https://zzdevxx.github.io/kinglight-download/') {
      return new Response('<html>Kinglight</html>', { headers: { 'content-type': 'text/html; charset=utf-8' } });
    }
    if (url === 'https://zzdevxx.github.io/kinglight-download/release.json') {
      return new Response('{"schemaVersion":1}', { headers: { 'content-type': 'application/json; charset=utf-8' } });
    }
    throw new Error(`Unexpected fetch ${url}`);
  });

  const redirect = await worker.fetch(new Request(`${ORIGIN}/kinglight?from=hub`), env);
  assert.equal(redirect.status, 308);
  assert.equal(redirect.headers.get('location'), `${ORIGIN}/kinglight/?from=hub`);

  const portal = await worker.fetch(new Request(`${ORIGIN}/kinglight/`), env);
  assert.equal(portal.status, 200);
  assert.equal(await portal.text(), '<html>Kinglight</html>');
  assert.equal(portal.headers.get('x-proxied-via'), 'zzdree.my.id');

  const release = await worker.fetch(new Request(`${ORIGIN}/kinglight/release.json`), env);
  assert.equal(release.status, 200);
  assert.equal(await release.text(), '{"schemaVersion":1}');
  assert.deepEqual(calls.map(({ url }) => url), [
    'https://zzdevxx.github.io/kinglight-download/',
    'https://zzdevxx.github.io/kinglight-download/release.json',
  ]);
});

const MUTABLE_PORTAL_CACHE = 'no-cache,max-age=0,must-revalidate';

test('portal proxy forces immediate revalidation for mutable CSS, JS, and JSON', async () => {
  const cases = [
    {
      path: '/banklycs/style.css',
      upstream: 'https://zzdevxx.github.io/banklycs-download/style.css',
      contentType: 'text/css; charset=utf-8',
      upstreamCache: 'max-age=14400',
    },
    {
      path: '/banklycs/app.js',
      upstream: 'https://zzdevxx.github.io/banklycs-download/app.js',
      contentType: 'application/javascript; charset=utf-8',
      upstreamCache: 'max-age=14400',
    },
    {
      path: '/zzluxora/release_manifest.json',
      upstream: 'https://zzdevxx.github.io/zzluxora-download/release_manifest.json',
      contentType: 'application/json; charset=utf-8',
      upstreamCache: 'max-age=600',
    },
  ];

  for (const item of cases) {
    const { worker, calls } = workerFor(async (url) => {
      if (url === item.upstream) {
        return new Response('PORTAL', {
          headers: {
            'content-type': item.contentType,
            'cache-control': item.upstreamCache,
            etag: '"upstream"',
            'last-modified': 'Wed, 25 Nov 2026 23:06:34 GMT',
          },
        });
      }
      throw new Error(`Unexpected fetch ${url}`);
    });

    const response = await worker.fetch(new Request(`${ORIGIN}${item.path}`), env);
    assert.equal(response.status, 200, item.path);
    assert.equal(response.headers.get('cache-control'), MUTABLE_PORTAL_CACHE, item.path);
    assert.equal(response.headers.get('cdn-cache-control'), 'no-cache', item.path);
    assert.equal(response.headers.get('content-type'), item.contentType, item.path);
    assert.equal(response.headers.get('etag'), '"upstream"', item.path);
    assert.equal(await response.text(), 'PORTAL', item.path);
    assert.equal(calls.length, 1, item.path);
    assert.equal(calls[0].url, item.upstream, item.path);
  }
});

test('portal proxy streams mutable HTML with revalidation and preserves upstream validators', async () => {
  const upstream = streamResponse(['<html>', 'portal</html>'], {
    'content-type': 'text/html; charset=utf-8',
    'cache-control': 'public, max-age=600',
    etag: '"upstream-html"',
    'last-modified': 'Wed, 25 Nov 2026 23:06:34 GMT',
  });
  const { worker, calls } = workerFor(async (url) => {
    if (url === 'https://zzdevxx.github.io/banklycs-download/') return upstream.response;
    throw new Error(`Unexpected fetch ${url}`);
  });

  const response = await worker.fetch(new Request(`${ORIGIN}/banklycs/`), env);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), MUTABLE_PORTAL_CACHE);
  assert.equal(response.headers.get('cdn-cache-control'), 'no-cache');
  assert.equal(response.headers.get('content-type'), 'text/html; charset=utf-8');
  assert.equal(response.headers.get('etag'), '"upstream-html"');
  assert.equal(response.headers.get('last-modified'), 'Wed, 25 Nov 2026 23:06:34 GMT');
  assert.equal(response.headers.get('x-proxied-via'), 'zzdree.my.id');
  assert.equal(await response.text(), '<html>portal</html>');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://zzdevxx.github.io/banklycs-download/');
});

test('portal proxy leaves non-mutable asset cache-control untouched', async () => {
  const { worker } = workerFor(async () => new Response('BINARY', {
    headers: {
      'content-type': 'image/png',
      'cache-control': 'public, max-age=31536000, immutable',
    },
  }));

  const response = await worker.fetch(new Request(`${ORIGIN}/banklycs/logo.png`), env);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'image/png');
  assert.equal(response.headers.get('cache-control'), 'public, max-age=31536000, immutable');
  assert.equal(response.headers.get('cdn-cache-control'), null);
  assert.equal(await response.text(), 'BINARY');
});

test('invalid app, path, method, and query never reach an upstream', async () => {
  const cases = [
    `${ORIGIN}/banklycs/download/evil.exe`,
    `${ORIGIN}/banklycs/download/Banklycs-Setup-2.7.0.exe%2Fbad`,
    `${ORIGIN}/zzluxora/download/Banklycs-Setup-2.7.0.exe`,
    `${ORIGIN}/banklycs/download/Banklycs-Setup-2.7.0.exe?tag=v2.7.0.1`,
    `${ORIGIN}/banklycs/download/Banklycs-Setup-2.7.0.exe?tag=v2.7&repo=evil`,
    `${ORIGIN}/banklycs/download/Banklycs-Setup-2.7.0.exe?tag=..%2Fv2.7`,
    `${ORIGIN}/banklycs/sha256?tag=v2.7&url=https://evil.example`,
  ];

  for (const url of cases) {
    const { worker, calls } = workerFor(async () => {
      throw new Error('No upstream request expected');
    });
    const response = await worker.fetch(new Request(url), env);
    assert.equal(response.status >= 400, true, url);
    assert.equal(calls.length, 0, url);
    const details = await problemDetails(response);
    assert.equal(typeof details.title, 'string');
    assert.equal(details.status, response.status);
  }

  const { worker, calls } = workerFor(async () => {
    throw new Error('No upstream request expected');
  });
  const wrongMethod = await worker.fetch(new Request(
    `${ORIGIN}/banklycs/download/${INSTALLERS.banklycs}?tag=v2.7`,
    { method: 'POST' },
  ), env);
  assert.equal(wrongMethod.status, 405);
  assert.equal(wrongMethod.headers.get('allow'), 'GET, HEAD');
  assert.equal(calls.length, 0);
  await problemDetails(wrongMethod);
});

test('worker emits structured records at the severity declared by each event', async () => {
  const originalWarn = console.warn;
  const originalError = console.error;
  const warnings = [];
  const errors = [];
  console.warn = (record) => warnings.push(JSON.parse(record));
  console.error = (record) => errors.push(JSON.parse(record));

  try {
    const invalidAsset = workerFor(async () => {
      throw new Error('No upstream request expected');
    });
    await invalidAsset.worker.fetch(new Request(`${ORIGIN}/banklycs/download/evil.exe`), env);

    const failedApi = workerFor(async () => {
      throw new TypeError('network unavailable');
    });
    await failedApi.worker.fetch(new Request(
      `${ORIGIN}/banklycs/download/${INSTALLERS.banklycs}?tag=v2.7`,
    ), env);
  } finally {
    console.warn = originalWarn;
    console.error = originalError;
  }

  assert.equal(warnings.length, 1);
  assert.equal(warnings[0].level, 'warn');
  assert.equal(warnings[0].event, 'asset_name_rejected');
  assert.equal(errors.length, 1);
  assert.equal(errors[0].level, 'error');
  assert.equal(errors[0].event, 'release_api_transport_failed');
});

test('exact published asset streams with canonical headers and no user credentials forwarded', async () => {
  const installer = INSTALLERS.banklycs;
  const published = release('banklycs', 'v2.7', [
    releaseAsset('banklycs', 'v2.7', DATABASE),
    releaseAsset('banklycs', 'v2.7', installer),
  ]);
  const binary = streamResponse(['BANKLYCS', '-BINARY!']);
  const { worker, calls } = workerFor(async (url) => {
    if (url === 'https://api.github.com/repos/zzdevxx/banklycs/releases/tags/v2.7') return json(published);
    if (url === `https://github.com/zzdevxx/banklycs/releases/download/v2.7/${installer}`) return binary.response;
    throw new Error(`Unexpected fetch ${url}`);
  });

  const response = await worker.fetch(new Request(
    `${ORIGIN}/banklycs/download/${installer}?tag=v2.7`,
    { headers: { authorization: 'Bearer client-secret', cookie: 'session=client-secret' } },
  ), env);

  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'application/octet-stream');
  assert.equal(response.headers.get('content-length'), '11');
  assert.equal(response.headers.get('etag'), '"release-asset"');
  assert.equal(response.headers.get('last-modified'), 'Thu, 26 Nov 2026 00:00:00 GMT');
  assert.equal(response.headers.get('accept-ranges'), 'bytes');
  assert.equal(response.headers.get('content-disposition'), `attachment; filename="${installer}"`);
  assert.equal(response.headers.get('x-release-tag'), 'v2.7');
  assert.equal(response.headers.get('x-checksum-sha256'), digestFor(`v2.7:${installer}`));
  assert.equal(response.headers.get('cache-control'), 'public, max-age=300, must-revalidate');
  assert.equal(binary.reads < 2, true, 'the worker must not buffer the release asset');
  assert.equal(await response.text(), 'BANKLYCS-BINARY!');

  assert.equal(calls.length, 2);
  assert.equal(calls[0].url, 'https://api.github.com/repos/zzdevxx/banklycs/releases/tags/v2.7');
  assert.equal(calls[0].headers.get('cookie'), null);
  assert.equal(calls[0].headers.get('authorization'), null);
  assert.equal(calls[1].url, `https://github.com/zzdevxx/banklycs/releases/download/v2.7/${installer}`);
  assert.equal(calls[1].init.method, 'GET');
  assert.equal(calls[1].headers.get('cookie'), null);
  assert.equal(calls[1].headers.get('authorization'), null);
});

test('banklycs three-part release tag resolves download', async () => {
  const installer = 'Banklycs-Setup-3.9.0.exe';
  const published = release('banklycs', 'v3.9.0', [releaseAsset('banklycs', 'v3.9.0', installer)]);
  const binary = streamResponse(['BANKLYCS-3.9.0']);
  const { worker, calls } = workerFor(async (url) => {
    if (url === 'https://api.github.com/repos/zzdevxx/banklycs/releases/tags/v3.9.0') return json(published);
    if (url === `https://github.com/zzdevxx/banklycs/releases/download/v3.9.0/${installer}`) return binary.response;
    throw new Error(`Unexpected fetch ${url}`);
  });

  const response = await worker.fetch(new Request(`${ORIGIN}/banklycs/download/${installer}?tag=v3.9.0`), env);

  assert.equal(response.status, 200);
  assert.equal(response.headers.get('x-release-tag'), 'v3.9.0');
  assert.equal(response.headers.get('x-checksum-sha256'), digestFor(`v3.9.0:${installer}`));
  assert.equal(calls[0].url, 'https://api.github.com/repos/zzdevxx/banklycs/releases/tags/v3.9.0');
});

test('exact tag 404 and unpublished asset do not fall back to latest', async () => {
  const { worker, calls } = workerFor(async (url) => {
    assert.equal(url, 'https://api.github.com/repos/zzdevxx/zzluxora/releases/tags/v10.1');
    return new Response('not found', { status: 404 });
  });
  const missingRelease = await worker.fetch(
    new Request(`${ORIGIN}/zzluxora/download/${INSTALLERS.zzluxora}?tag=10.1`),
    env,
  );
  assert.equal(missingRelease.status, 404);
  assert.deepEqual(await problemDetails(missingRelease), {
    type: 'https://zzdree.my.id/problems/release-not-found',
    title: 'Release not found',
    status: 404,
    detail: 'The requested release v10.1 is not published.',
    instance: `/zzluxora/download/${INSTALLERS.zzluxora}`,
  });
  assert.equal(calls.length, 1);

  const other = workerFor(async (url) => {
    if (url === 'https://api.github.com/repos/zzdevxx/zzluxora/releases/latest') {
      throw new Error('Latest must not be used after a successful exact tag lookup');
    }
    return json(release('zzluxora', 'v10.1', []));
  });
  const missingAsset = await other.worker.fetch(
    new Request(`${ORIGIN}/zzluxora/download/${INSTALLERS.zzluxora}?tag=v10.1`),
    env,
  );
  assert.equal(missingAsset.status, 404);
  assert.equal((await problemDetails(missingAsset)).type, 'https://zzdree.my.id/problems/asset-not-found');
});

test('latest release uses /releases/latest with short-lived caching', async () => {
  const installer = 'Banklycs-Setup-2.6.0.exe';
  const { worker, calls } = workerFor(async (url) => {
    if (url === 'https://api.github.com/repos/zzdevxx/banklycs/releases/latest') {
      return json(release('banklycs', 'v2.6', [releaseAsset('banklycs', 'v2.6', installer)]));
    }
    return new Response('LATESTDATA', {
      headers: {
        'content-type': 'application/octet-stream',
        etag: '"latest"',
      },
    });
  });
  const response = await worker.fetch(new Request(`${ORIGIN}/banklycs/download/${installer}`), env);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('x-release-tag'), 'v2.6');
  assert.equal(response.headers.get('cache-control'), 'public, max-age=60, must-revalidate');
  assert.equal(await response.text(), 'LATESTDATA');
  assert.equal(calls[0].url, 'https://api.github.com/repos/zzdevxx/banklycs/releases/latest');
});

test('draft, prerelease, tag mismatch, and malformed release data are rejected before asset fetch', async () => {
  const installer = INSTALLERS.banklycs;
  const badReleases = [
    release('banklycs', 'v2.7', [releaseAsset('banklycs', 'v2.7', installer)], { draft: true }),
    release('banklycs', 'v2.7', [releaseAsset('banklycs', 'v2.7', installer)], { prerelease: true }),
    release('banklycs', 'v2.6', [releaseAsset('banklycs', 'v2.6', installer)]),
    release('banklycs', 'v2.7', [releaseAsset('banklycs', 'v2.7', installer, { digest: 'md5:abc' })]),
    release('banklycs', 'v2.7', [releaseAsset('banklycs', 'v2.7', installer, {
      browser_download_url: `https://github.com/zzdevxx/other/releases/download/v2.7/${installer}`,
    })]),
  ];

  for (const payload of badReleases) {
    const { worker, calls } = workerFor(async () => json(payload));
    const response = await worker.fetch(
      new Request(`${ORIGIN}/banklycs/download/${installer}?tag=v2.7`),
      env,
    );
    assert.equal(response.status >= 400, true);
    const details = await problemDetails(response);
    assert.equal(details.status, response.status);
    assert.equal(calls.length, 1, 'only the release API may be called');
  }
});

test('HEAD, byte range, if-range, and upstream 416 preserve streaming response metadata', async () => {
  const installer = INSTALLERS.banklycs;
  const published = release('banklycs', 'v2.7', [releaseAsset('banklycs', 'v2.7', installer)]);
  const assetUrl = `https://github.com/zzdevxx/banklycs/releases/download/v2.7/${installer}`;

  {
    const { worker, calls } = workerFor(async (url) => {
      if (url.startsWith('https://api.github.com')) return json(published);
      return new Response(null, { status: 200, headers: ASSET_HEADERS });
    });
    const response = await worker.fetch(new Request(
      `${ORIGIN}/banklycs/download/${installer}?tag=v2.7`,
      { method: 'HEAD' },
    ), env);
    assert.equal(response.status, 200);
    assert.equal(response.body, null);
    assert.equal(response.headers.get('content-length'), '11');
    assert.equal(calls[1].init.method, 'HEAD');
  }

  {
    const { worker, calls } = workerFor(async (url) => {
      if (url.startsWith('https://api.github.com')) return json(published);
      return new Response('DATA', {
        status: 206,
        headers: {
          'content-range': 'bytes 0-3/11',
          'content-length': '4',
          'content-type': 'application/octet-stream',
          etag: '"release-asset"',
          'last-modified': 'Thu, 26 Nov 2026 00:00:00 GMT',
        },
      });
    });
    const response = await worker.fetch(new Request(
      `${ORIGIN}/banklycs/download/${installer}?tag=v2.7`,
      { headers: { range: 'bytes=0-3', 'if-range': '"release-asset"' } },
    ), env);
    assert.equal(response.status, 206);
    assert.equal(response.headers.get('content-range'), 'bytes 0-3/11');
    assert.equal(response.headers.get('content-length'), '4');
    assert.equal(await response.text(), 'DATA');
    assert.equal(calls[1].headers.get('range'), 'bytes=0-3');
    assert.equal(calls[1].headers.get('if-range'), '"release-asset"');
  }

  {
    const { worker, calls } = workerFor(async (url) => {
      if (url.startsWith('https://api.github.com')) return json(published);
      return new Response(null, {
        status: 416,
        headers: { 'content-range': 'bytes */11', 'content-type': 'text/plain' },
      });
    });
    const response = await worker.fetch(new Request(
      `${ORIGIN}/banklycs/download/${installer}?tag=v2.7`,
      { headers: { range: 'bytes=99-' } },
    ), env);
    assert.equal(response.status, 416);
    assert.equal(response.headers.get('content-range'), 'bytes */11');
    assert.equal(calls.length, 1, 'local range validation must avoid an asset request');
  }

  {
    const { worker, calls } = workerFor(async (url) => {
      if (url.startsWith('https://api.github.com')) return json(published);
      return new Response(null, {
        status: 416,
        headers: { 'content-range': `bytes */${releaseAsset('banklycs', 'v2.7', installer).size}` },
      });
    });
    const response = await worker.fetch(new Request(
      `${ORIGIN}/banklycs/download/${installer}?tag=v2.7`,
      { headers: { range: 'bytes=0-3' } },
    ), env);
    assert.equal(response.status, 416);
    assert.equal(response.headers.get('content-range'), 'bytes */11');
    assert.equal(calls.length, 2);
    assert.equal(calls[1].url, assetUrl);
  }
});

test('API transport and status failures become RFC 9457 problem details', async () => {
  {
    const { worker, calls } = workerFor(async () => new Response('rate limited', { status: 403 }));
    const response = await worker.fetch(
      new Request(`${ORIGIN}/banklycs/download/${INSTALLERS.banklycs}?tag=v2.7`),
      env,
    );
    assert.equal(response.status, 502);
    const details = await problemDetails(response);
    assert.equal(details.type, 'https://zzdree.my.id/problems/upstream-error');
    assert.equal(apiCallCount(calls), 1);
  }

  {
    const { worker } = workerFor(async () => {
      throw new TypeError('network down');
    });
    const response = await worker.fetch(
      new Request(`${ORIGIN}/banklycs/download/${INSTALLERS.banklycs}?tag=v2.7`),
      env,
    );
    assert.equal(response.status, 502);
    const details = await problemDetails(response);
    assert.equal(details.type, 'https://zzdree.my.id/problems/upstream-unavailable');
  }
});

test('checksum manifest comes from a single release and never guesses a digest', async () => {
  const installer = INSTALLERS.banklycs;
  const staleDigest = '0'.repeat(64);
  const published = release('banklycs', 'v2.7', [
    releaseAsset('banklycs', 'v2.7', installer),
    releaseAsset('banklycs', 'v2.7', DATABASE),
  ]);
  const { worker, calls } = workerFor(async (url) => {
    assert.equal(url, 'https://api.github.com/repos/zzdevxx/banklycs/releases/tags/v2.7');
    return json(published);
  });
  const response = await worker.fetch(new Request(`${ORIGIN}/banklycs/sha256?tag=v2.7`), env);

  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'application/json; charset=utf-8');
  assert.equal(response.headers.get('access-control-allow-origin'), '*');
  assert.equal(response.headers.get('x-release-tag'), 'v2.7');
  const manifest = await response.json();
  assert.deepEqual(manifest, {
    app: 'banklycs',
    tag: 'v2.7',
    source: 'github-release-api',
    default: {
      name: DATABASE,
      size: 11,
      sha256: digestFor(`v2.7:${DATABASE}`),
    },
    assets: [
      { name: installer, size: 11, sha256: digestFor(`v2.7:${installer}`) },
      { name: DATABASE, size: 11, sha256: digestFor(`v2.7:${DATABASE}`) },
    ],
  });
  assert.notEqual(manifest.default.sha256, staleDigest);
  assert.equal(calls.length, 1, 'the manifest is built from one release response');

  const missingDigest = workerFor(async () => json(release('zzluxora', 'v10.1', [
    releaseAsset('zzluxora', 'v10.1', INSTALLERS.zzluxora, { digest: null }),
  ])));
  const noHash = await missingDigest.worker.fetch(new Request(`${ORIGIN}/zzluxora/sha256?tag=v10.1`), env);
  assert.equal(noHash.status, 502);
  const details = await problemDetails(noHash);
  assert.equal(details.type, 'https://zzdree.my.id/problems/checksum-unavailable');
});

test('checksum CORS preflight is read-only and calls no upstream', async () => {
  const { worker, calls } = workerFor(async () => {
    throw new Error('No upstream request expected');
  });
  const response = await worker.fetch(new Request(`${ORIGIN}/zzluxora/sha256`, { method: 'OPTIONS' }), env);
  assert.equal(response.status, 204);
  assert.equal(response.headers.get('access-control-allow-origin'), '*');
  assert.equal(response.headers.get('access-control-allow-methods'), 'GET, HEAD, OPTIONS');
  assert.equal(response.headers.get('access-control-allow-credentials'), null);
  assert.equal(calls.length, 0);
});

test('exact tag release metadata is reused by HEAD, GET, range, and checksum until 300s TTL', async () => {
  const installer = INSTALLERS.banklycs;
  const apiUrl = 'https://api.github.com/repos/zzdevxx/banklycs/releases/tags/v2.7';
  const assetUrl = `https://github.com/zzdevxx/banklycs/releases/download/v2.7/${installer}`;
  const published = release('banklycs', 'v2.7', [releaseAsset('banklycs', 'v2.7', installer)]);
  let assetReads = 0;

  const { worker, calls, cache, advance } = workerFor(async (url, init = {}) => {
    if (url === apiUrl) return json(published);
    if (url === assetUrl) {
      assetReads += 1;
      const range = new Headers(init.headers).get('range');
      if (range === 'bytes=0-3') {
        return new Response('DATA', {
          status: 206,
          headers: {
            'content-type': 'application/octet-stream',
            'content-range': 'bytes 0-3/11',
            'content-length': '4',
          },
        });
      }
      return new Response(init.method === 'HEAD' ? null : 'BINARY', { headers: ASSET_HEADERS });
    }
    throw new Error(`Unexpected fetch ${url}`);
  });

  const downloadUrl = `${ORIGIN}/banklycs/download/${installer}?tag=v2.7`;
  const first = await worker.fetch(new Request(downloadUrl), env);
  assert.equal(first.status, 200);
  const head = await worker.fetch(new Request(downloadUrl, { method: 'HEAD', headers: { 'cache-control': 'no-cache' } }), env);
  assert.equal(head.status, 200);
  assert.equal(head.body, null);
  const ranged = await worker.fetch(new Request(downloadUrl, { headers: { range: 'bytes=0-3' } }), env);
  assert.equal(ranged.status, 206);
  const checksum = await worker.fetch(new Request(`${ORIGIN}/banklycs/sha256?tag=v2.7`), env);
  assert.equal(checksum.status, 200);

  assert.equal(apiCallCount(calls), 1, 'one release lookup serves GET, HEAD, range, and checksum');
  assert.equal(assetReads, 3, 'metadata cache must not suppress real asset reads');

  const cached = await cachedPayload(cache, 'banklycs', 'v2.7');
  assert.equal(cached.v, 1);
  assert.equal(cached.app, 'banklycs');
  assert.equal(cached.tag, 'v2.7');
  assert.equal(typeof cached.cachedAt, 'number');
  assert.deepEqual(cached.assets, [{
    name: installer,
    size: 11,
    browserDownloadUrl: assetUrl,
    sha256: digestFor(`v2.7:${installer}`),
  }]);

  advance(299_999);
  const stillFresh = await worker.fetch(new Request(`${ORIGIN}/banklycs/sha256?tag=v2.7`), env);
  assert.equal(stillFresh.status, 200);
  assert.equal(apiCallCount(calls), 1);

  advance(1);
  const expired = await worker.fetch(new Request(`${ORIGIN}/banklycs/sha256?tag=v2.7`), env);
  assert.equal(expired.status, 200);
  assert.equal(apiCallCount(calls), 2, 'expired metadata must be fetched again');
});

test('latest release metadata expires after 60s while exact tags remain at 300s', async () => {
  const installer = 'Banklycs-Setup-2.6.0.exe';
  const apiUrl = 'https://api.github.com/repos/zzdevxx/banklycs/releases/latest';
  const assetUrl = `https://github.com/zzdevxx/banklycs/releases/download/v2.6/${installer}`;
  const published = release('banklycs', 'v2.6', [releaseAsset('banklycs', 'v2.6', installer)]);

  const { worker, calls, cache, advance } = workerFor(async (url) => {
    if (url === apiUrl) return json(published);
    if (url === assetUrl) return new Response('LATESTDATA', { headers: ASSET_HEADERS });
    throw new Error(`Unexpected fetch ${url}`);
  });

  const first = await worker.fetch(new Request(`${ORIGIN}/banklycs/download/${installer}`), env);
  assert.equal(first.status, 200);
  advance(59_000);
  const second = await worker.fetch(new Request(`${ORIGIN}/banklycs/download/${installer}`), env);
  assert.equal(second.status, 200);
  assert.equal(apiCallCount(calls), 1, 'latest metadata stays fresh for 60 seconds');

  const cached = await cachedPayload(cache, 'banklycs', 'latest');
  assert.equal(cached.tag, 'v2.6');

  advance(1_000);
  const third = await worker.fetch(new Request(`${ORIGIN}/banklycs/download/${installer}`), env);
  assert.equal(third.status, 200);
  assert.equal(apiCallCount(calls), 2, 'latest metadata expires after 60 seconds');
});

test('invalid cached release entries are ignored, deleted, and replaced', async () => {
  const installer = INSTALLERS.banklycs;
  const apiUrl = 'https://api.github.com/repos/zzdevxx/banklycs/releases/tags/v2.7';
  const assetUrl = `https://github.com/zzdevxx/banklycs/releases/download/v2.7/${installer}`;
  const published = release('banklycs', 'v2.7', [releaseAsset('banklycs', 'v2.7', installer)]);
  const key = cacheKeyFor('banklycs', 'v2.7');
  const now = Date.parse('2026-11-26T00:00:00Z');

  const cases = [
    {
      label: 'wrong app',
      response: releaseCacheResponse('zzluxora', 'v2.7', now, [
        cachedAsset('zzluxora', 'v2.7', installer),
      ]),
    },
    {
      label: 'wrong tag',
      response: releaseCacheResponse('banklycs', 'v9.9', now, [
        cachedAsset('banklycs', 'v9.9', installer),
      ]),
    },
    {
      label: 'wrong asset URL',
      response: releaseCacheResponse('banklycs', 'v2.7', now, [
        cachedAsset('banklycs', 'v2.7', installer, {
          browser_download_url: `https://github.com/zzdevxx/other/releases/download/v2.7/${installer}`,
        }),
      ]),
    },
    {
      label: 'future timestamp',
      response: releaseCacheResponse('banklycs', 'v2.7', now + 1, [
        cachedAsset('banklycs', 'v2.7', installer),
      ]),
    },
    {
      label: 'invalid digest',
      response: releaseCacheResponse('banklycs', 'v2.7', now, [
        cachedAsset('banklycs', 'v2.7', installer, { digest: 'md5:invalid' }),
      ]),
    },
    {
      label: 'duplicate assets',
      response: releaseCacheResponse('banklycs', 'v2.7', now, [
        cachedAsset('banklycs', 'v2.7', installer),
        cachedAsset('banklycs', 'v2.7', installer),
      ]),
    },
    {
      label: 'non-200 cache status',
      response: (() => {
        const valid = releaseCacheResponse('banklycs', 'v2.7', now, [
          cachedAsset('banklycs', 'v2.7', installer),
        ]);
        return new Response(valid.body, { status: 201, headers: valid.headers });
      })(),
    },
    {
      label: 'malformed JSON',
      response: new Response('{not-json', {
        status: 200,
        headers: {
          'content-type': 'application/json; charset=utf-8',
          'x-zzdree-release-app': 'banklycs',
          'x-zzdree-release-tag': 'v2.7',
          'x-zzdree-release-cached-at': String(now),
          'x-zzdree-release-ttl': '300',
        },
      }),
    },
  ];

  for (const item of cases) {
    const cache = memoryReleaseCache();
    cache.seed(new Request(key, { method: 'GET' }), item.response);
    const { worker, calls } = workerFor(async (url) => {
      if (url === apiUrl) return json(published);
      if (url === assetUrl) return new Response('OK', { headers: ASSET_HEADERS });
      throw new Error(`Unexpected fetch ${url}`);
    }, { cache });

    const response = await worker.fetch(
      new Request(`${ORIGIN}/banklycs/download/${installer}?tag=v2.7`),
      env,
    );
    assert.equal(response.status, 200, item.label);
    assert.equal(response.headers.get('x-checksum-sha256'), digestFor(`v2.7:${installer}`), item.label);
    assert.equal(apiCallCount(calls), 1, item.label);
    assert.ok(cache.deletes.includes(key), item.label);

    const repaired = await cachedPayload(cache, 'banklycs', 'v2.7');
    assert.equal(repaired.app, 'banklycs', item.label);
    assert.equal(repaired.tag, 'v2.7', item.label);
  }
});

test('403 release API failures are not cached and Retry-After and rate headers are preserved', async () => {
  const installer = INSTALLERS.banklycs;
  const apiUrl = 'https://api.github.com/repos/zzdevxx/banklycs/releases/tags/v2.7';
  const assetUrl = `https://github.com/zzdevxx/banklycs/releases/download/v2.7/${installer}`;
  const published = release('banklycs', 'v2.7', [releaseAsset('banklycs', 'v2.7', installer)]);
  const cache = memoryReleaseCache();
  let mode = 'error';

  const { worker, calls } = workerFor(async (url) => {
    if (url === apiUrl) {
      if (mode === 'error') {
        return new Response('rate limited', {
          status: 403,
          headers: {
            'retry-after': '7',
            'x-ratelimit-limit': '60',
            'x-ratelimit-remaining': '0',
            'x-ratelimit-reset': '1796000000',
            'x-ratelimit-used': '60',
            'x-ratelimit-resource': 'core',
          },
        });
      }
      return json(published);
    }
    if (url.startsWith('https://github.com/zzdevxx/banklycs/releases/expanded_assets/')) {
      return new Response('rate limited', { status: 403 });
    }
    if (url === assetUrl) return new Response('OK', { headers: ASSET_HEADERS });
    throw new Error(`Unexpected fetch ${url}`);
  }, { cache });

  const originalWarn = console.warn;
  const warnings = [];
  console.warn = (record) => warnings.push(JSON.parse(record));

  let failed;
  try {
    failed = await worker.fetch(
      new Request(`${ORIGIN}/banklycs/download/${installer}?tag=v2.7`),
      env,
    );
  } finally {
    console.warn = originalWarn;
  }

  assert.equal(failed.status, 502);
  assert.equal(failed.headers.get('retry-after'), '7');
  assert.equal((await problemDetails(failed)).type, 'https://zzdree.my.id/problems/upstream-error');
  assert.equal(apiCallCount(calls), 1);
  assert.equal(cache.puts.length, 0, 'release API errors must never be cached');

  const rateLog = warnings.find((record) => record.event === 'release_api_rate_limited');
  assert.ok(rateLog, 'rate limiting must be logged structurally');
  assert.equal(rateLog.status, 403);
  assert.equal(rateLog.retry_after, '7');
  assert.equal(rateLog.x_ratelimit_limit, 60);
  assert.equal(rateLog.x_ratelimit_remaining, 0);
  assert.equal(rateLog.x_ratelimit_reset, 1796000000);
  assert.equal(rateLog.x_ratelimit_used, 60);
  assert.equal(rateLog.x_ratelimit_resource, 'core');

  mode = 'ok';
  const recovered = await worker.fetch(
    new Request(`${ORIGIN}/banklycs/download/${installer}?tag=v2.7`),
    env,
  );
  assert.equal(recovered.status, 200);
  assert.equal(apiCallCount(calls), 2, 'a failed lookup must not stick in flight or in cache');
  assert.equal(cache.puts.length, 1);
});

test('transport, status, and schema failures are never cached', async () => {
  const installer = INSTALLERS.banklycs;
  const apiUrl = 'https://api.github.com/repos/zzdevxx/banklycs/releases/tags/v2.7';
  const assetUrl = `https://github.com/zzdevxx/banklycs/releases/download/v2.7/${installer}`;
  const published = release('banklycs', 'v2.7', [releaseAsset('banklycs', 'v2.7', installer)]);
  const failures = [
    {
      label: 'status 500',
      fail() {
        return new Response('upstream down', { status: 500 });
      },
    },
    {
      label: 'transport error',
      fail() {
        throw new TypeError('network down');
      },
    },
    {
      label: 'draft release',
      fail() {
        return json(release('banklycs', 'v2.7', [releaseAsset('banklycs', 'v2.7', installer)], { draft: true }));
      },
    },
  ];

  for (const item of failures) {
    const cache = memoryReleaseCache();
    let mode = 'error';
    const { worker, calls } = workerFor(async (url) => {
      if (url === apiUrl) {
        if (mode === 'error') return item.fail();
        return json(published);
      }
      if (url === assetUrl) return new Response('OK', { headers: ASSET_HEADERS });
      throw new Error(`Unexpected fetch ${url}`);
    }, { cache });

    const failed = await worker.fetch(
      new Request(`${ORIGIN}/banklycs/download/${installer}?tag=v2.7`),
      env,
    );
    assert.equal(failed.status >= 400, true, item.label);
    assert.equal(cache.puts.length, 0, item.label);

    mode = 'ok';
    const recovered = await worker.fetch(
      new Request(`${ORIGIN}/banklycs/download/${installer}?tag=v2.7`),
      env,
    );
    assert.equal(recovered.status, 200, item.label);
    assert.equal(apiCallCount(calls), 2, item.label);
    assert.equal(cache.puts.length, 1, item.label);
  }
});

test('concurrent cold requests coalesce to one release lookup', async () => {
  const installer = INSTALLERS.banklycs;
  const apiUrl = 'https://api.github.com/repos/zzdevxx/banklycs/releases/tags/v2.7';
  const assetUrl = `https://github.com/zzdevxx/banklycs/releases/download/v2.7/${installer}`;
  const published = release('banklycs', 'v2.7', [releaseAsset('banklycs', 'v2.7', installer)]);
  const gate = deferred();

  const { worker, calls } = workerFor(async (url) => {
    if (url === apiUrl) {
      await gate.promise;
      return json(published);
    }
    if (url === assetUrl) return new Response('OK', { headers: ASSET_HEADERS });
    throw new Error(`Unexpected fetch ${url}`);
  });

  const downloadUrl = `${ORIGIN}/banklycs/download/${installer}?tag=v2.7`;
  const requests = [
    worker.fetch(new Request(downloadUrl), env),
    worker.fetch(new Request(downloadUrl, { method: 'HEAD' }), env),
    worker.fetch(new Request(`${ORIGIN}/banklycs/sha256?tag=v2.7`), env),
  ];
  gate.resolve();
  const [getResponse, headResponse, checksumResponse] = await Promise.all(requests);

  assert.equal(getResponse.status, 200);
  assert.equal(headResponse.status, 200);
  assert.equal(checksumResponse.status, 200);
  assert.equal(apiCallCount(calls), 1, 'one in-flight release lookup is shared');
});

test('coalesced failures return independent problem bodies and clear in-flight state', async () => {
  const installer = INSTALLERS.banklycs;
  const apiUrl = 'https://api.github.com/repos/zzdevxx/banklycs/releases/tags/v2.7';
  const assetUrl = `https://github.com/zzdevxx/banklycs/releases/download/v2.7/${installer}`;
  const published = release('banklycs', 'v2.7', [releaseAsset('banklycs', 'v2.7', installer)]);
  const gate = deferred();
  const cache = memoryReleaseCache();
  let attempts = 0;

  const { worker } = workerFor(async (url) => {
    if (url === apiUrl) {
      attempts += 1;
      if (attempts === 1) {
        await gate.promise;
        return new Response('rate limited', {
          status: 403,
          headers: { 'retry-after': '2' },
        });
      }
      return json(published);
    }
    if (url.startsWith('https://github.com/zzdevxx/banklycs/releases/expanded_assets/')) {
      return new Response('rate limited', { status: 403 });
    }
    if (url === assetUrl) return new Response('OK', { headers: ASSET_HEADERS });
    throw new Error(`Unexpected fetch ${url}`);
  }, { cache });

  const downloadUrl = `${ORIGIN}/banklycs/download/${installer}?tag=v2.7`;
  const requests = [
    worker.fetch(new Request(downloadUrl), env),
    worker.fetch(new Request(`${ORIGIN}/banklycs/sha256?tag=v2.7`), env),
  ];
  gate.resolve();
  const [first, second] = await Promise.all(requests);

  assert.equal(first.status, 502);
  assert.equal(second.status, 502);
  assert.equal(first.headers.get('retry-after'), '2');
  assert.equal(second.headers.get('retry-after'), '2');
  assert.equal((await problemDetails(first)).status, 502);
  assert.equal((await problemDetails(second)).status, 502);
  assert.equal(cache.puts.length, 0, 'coalesced errors must not be cached');

  const recovered = await worker.fetch(new Request(downloadUrl), env);
  assert.equal(recovered.status, 200);
  assert.equal(attempts, 2, 'in-flight state must be cleared after failure');
});

test('a coalesced HEAD failure does not strip the problem body from GET waiters', async () => {
  const installer = INSTALLERS.banklycs;
  const apiUrl = 'https://api.github.com/repos/zzdevxx/banklycs/releases/tags/v2.7';
  const assetUrl = `https://github.com/zzdevxx/banklycs/releases/download/v2.7/${installer}`;
  const published = release('banklycs', 'v2.7', [releaseAsset('banklycs', 'v2.7', installer)]);
  const gate = deferred();
  const cache = memoryReleaseCache();
  let attempts = 0;

  const { worker, calls } = workerFor(async (url) => {
    if (url === apiUrl) {
      attempts += 1;
      if (attempts === 1) {
        await gate.promise;
        return new Response('rate limited', {
          status: 403,
          headers: { 'retry-after': '3' },
        });
      }
      return json(published);
    }
    if (url.startsWith('https://github.com/zzdevxx/banklycs/releases/expanded_assets/')) {
      return new Response('rate limited', { status: 403 });
    }
    if (url === assetUrl) return new Response('OK', { headers: ASSET_HEADERS });
    throw new Error(`Unexpected fetch ${url}`);
  }, { cache });

  const downloadUrl = `${ORIGIN}/banklycs/download/${installer}?tag=v2.7`;
  const requests = [
    worker.fetch(new Request(downloadUrl, { method: 'HEAD' }), env),
    worker.fetch(new Request(downloadUrl), env),
  ];
  gate.resolve();
  const [headResponse, getResponse] = await Promise.all(requests);

  assert.equal(headResponse.status, 502);
  assert.equal(headResponse.body, null);
  assert.equal(getResponse.status, 502);
  assert.equal(getResponse.headers.get('retry-after'), '3');
  assert.equal((await problemDetails(getResponse)).status, 502);
  assert.equal(apiCallCount(calls), 1);
  assert.equal(cache.puts.length, 0, 'coalesced errors must not be cached');

  const recovered = await worker.fetch(new Request(downloadUrl), env);
  assert.equal(recovered.status, 200);
  assert.equal(attempts, 2, 'in-flight state must be cleared after failure');
});

test('workers without an injected cache still reuse release metadata in Node', async () => {
  const installer = INSTALLERS.banklycs;
  const apiUrl = 'https://api.github.com/repos/zzdevxx/banklycs/releases/tags/v2.7';
  const assetUrl = `https://github.com/zzdevxx/banklycs/releases/download/v2.7/${installer}`;
  const published = release('banklycs', 'v2.7', [releaseAsset('banklycs', 'v2.7', installer)]);

  const { worker, calls } = workerFor(async (url) => {
    if (url === apiUrl) return json(published);
    if (url === assetUrl) return new Response('OK', { headers: ASSET_HEADERS });
    throw new Error(`Unexpected fetch ${url}`);
  }, { useDefaultCache: true });

  const request = new Request(`${ORIGIN}/banklycs/download/${installer}?tag=v2.7`);
  assert.equal((await worker.fetch(request, env)).status, 200);
  assert.equal((await worker.fetch(request, env)).status, 200);
  assert.equal(apiCallCount(calls), 1);
});

test('403 API rate limit falls back to GitHub web releases, validates digest/size, and caches', async () => {
  const installer = INSTALLERS.zzluxora;
  const digest = digestFor(`v10.1:${installer}`);
  const expandedHtml = `
    <ul>
      <li>
        <a href="/zzdevxx/zzluxora/releases/download/v10.1/${installer}">${installer}</a>
        <span>sha256:${digest}</span>
      </li>
      <li>
        <a href="/zzdevxx/zzluxora/archive/refs/tags/v10.1.zip">Source code</a>
      </li>
    </ul>
  `;
  const assetUrl = `https://github.com/zzdevxx/zzluxora/releases/download/v10.1/${installer}`;
  const cache = memoryReleaseCache();

  const { worker, calls } = workerFor(async (url, init = {}) => {
    if (url === 'https://api.github.com/repos/zzdevxx/zzluxora/releases/latest') {
      return new Response('rate limited', {
        status: 403,
        headers: { 'x-ratelimit-remaining': '0', 'x-ratelimit-limit': '60' },
      });
    }
    if (url === 'https://github.com/zzdevxx/zzluxora/releases/latest') {
      return new Response(null, {
        status: 302,
        headers: { location: 'https://github.com/zzdevxx/zzluxora/releases/tag/v10.1' },
      });
    }
    if (url === 'https://github.com/zzdevxx/zzluxora/releases/expanded_assets/v10.1') {
      return new Response(expandedHtml, {
        status: 200,
        headers: { 'content-type': 'text/html; charset=utf-8' },
      });
    }
    if (url === assetUrl && init.method === 'HEAD') {
      return new Response(null, { status: 200, headers: ASSET_HEADERS });
    }
    if (url === assetUrl && init.method === 'GET') {
      return new Response('ZZLUXORA-BIN', { status: 200, headers: ASSET_HEADERS });
    }
    throw new Error(`Unexpected fetch ${url} (${init.method ?? 'GET'})`);
  }, { cache });

  const checksum = await worker.fetch(new Request(`${ORIGIN}/zzluxora/sha256`), env);
  assert.equal(checksum.status, 200);
  assert.equal(checksum.headers.get('x-release-tag'), 'v10.1');
  const manifest = await checksum.json();
  assert.equal(manifest.source, 'github-release-web');
  assert.equal(manifest.default.name, installer);
  assert.equal(manifest.default.size, 11);
  assert.equal(manifest.default.sha256, digest);
  assert.equal(cache.puts.length, 1);

  const download = await worker.fetch(new Request(`${ORIGIN}/zzluxora/download/${installer}`), env);
  assert.equal(download.status, 200);
  assert.equal(download.headers.get('x-checksum-sha256'), digest);
  assert.equal(await download.text(), 'ZZLUXORA-BIN');
  assert.equal(apiCallCount(calls), 1, 'cached fallback result serves subsequent download without re-hitting API');
});

test('incomplete GitHub web fallback metadata is rejected and never cached', async () => {
  const installer = INSTALLERS.banklycs;
  const cache = memoryReleaseCache();
  const badHtml = `<ul><li><a href="/zzdevxx/banklycs/releases/download/v2.7/${installer}">${installer}</a></li></ul>`;

  const { worker } = workerFor(async (url) => {
    if (url.startsWith('https://api.github.com/')) {
      return new Response('rate limited', { status: 403, headers: { 'retry-after': '9' } });
    }
    if (url === 'https://github.com/zzdevxx/banklycs/releases/expanded_assets/v2.7') {
      return new Response(badHtml, { status: 200, headers: { 'content-type': 'text/html' } });
    }
    throw new Error(`Unexpected fetch ${url}`);
  }, { cache });

  const res = await worker.fetch(new Request(`${ORIGIN}/banklycs/sha256?tag=v2.7`), env);
  assert.equal(res.status, 502);
  assert.equal(res.headers.get('retry-after'), '9');
  assert.equal(cache.puts.length, 0);
});

test('kinglight checksum and download endpoints support semver tags and portable assets', async () => {
  const setup = INSTALLERS.kinglight;
  const portable = 'Kinglight_0.2.0_x64-portable.zip';
  const setupDigest = digestFor(`v0.2.0:${setup}`);
  const portableDigest = digestFor(`v0.2.0:${portable}`);

  const { worker } = workerFor(async (url) => {
    if (url === 'https://api.github.com/repos/zzdevxx/kinglight/releases/tags/v0.2.0') {
      return json(release('kinglight', 'v0.2.0', [
        releaseAsset('kinglight', 'v0.2.0', portable, { digest: `sha256:${portableDigest}` }),
        releaseAsset('kinglight', 'v0.2.0', setup, { digest: `sha256:${setupDigest}` }),
      ]));
    }
    if (url === `https://github.com/zzdevxx/kinglight/releases/download/v0.2.0/${portable}`) {
      return new Response('KINGLIGHT-ZIP', {
        status: 200,
        headers: { ...ASSET_HEADERS, 'content-length': '13' },
      });
    }
    throw new Error(`Unexpected fetch ${url}`);
  });

  const checksum = await worker.fetch(new Request(`${ORIGIN}/kinglight/sha256?tag=0.2.0`), env);
  assert.equal(checksum.status, 200);
  const manifest = await checksum.json();
  assert.equal(manifest.app, 'kinglight');
  assert.equal(manifest.tag, 'v0.2.0');
  assert.equal(manifest.default.name, setup);
  assert.equal(manifest.default.sha256, setupDigest);
  assert.equal(manifest.assets.length, 2);

  const download = await worker.fetch(new Request(`${ORIGIN}/kinglight/download/${portable}?tag=v0.2.0`), env);
  assert.equal(download.status, 200);
  assert.equal(download.headers.get('x-checksum-sha256'), portableDigest);
  assert.equal(await download.text(), 'KINGLIGHT-ZIP');

  const badTag = await worker.fetch(new Request(`${ORIGIN}/kinglight/sha256?tag=v0.2`), env);
  assert.equal(badTag.status, 400);
});

test('/in26 redirects to /in26/ and reverse-proxies HTML with rewritten /assets/ paths', async () => {
  const { worker, calls } = workerFor(async (url) => {
    if (url === 'https://in26-master.zzdree.workers.dev/') {
      return new Response(
        '<!doctype html><html><head><link rel="stylesheet" href="/assets/index-abc.css"></head><body><script type="module" src="/assets/index-abc.js"></script></body></html>',
        {
          status: 200,
          headers: {
            'content-type': 'text/html; charset=utf-8',
            'content-length': '155',
            'content-encoding': 'gzip',
            'cache-control': 'public, max-age=600',
          },
        },
      );
    }
    if (url === 'https://in26-master.zzdree.workers.dev/login') {
      return new Response(null, {
        status: 302,
        headers: { location: '/auth' },
      });
    }
    throw new Error(`Unexpected fetch ${url}`);
  });

  const redirect = await worker.fetch(new Request(`${ORIGIN}/in26?view=all`), env);
  assert.equal(redirect.status, 308);
  assert.equal(redirect.headers.get('location'), `${ORIGIN}/in26/?view=all`);

  const htmlRes = await worker.fetch(new Request(`${ORIGIN}/in26/`, {
    headers: {
      accept: 'text/html',
      'accept-encoding': 'gzip, br',
      'if-none-match': '"stale"',
      'if-modified-since': 'Wed, 25 Nov 2026 00:00:00 GMT',
    },
  }), env);
  assert.equal(htmlRes.status, 200);
  assert.equal(htmlRes.headers.get('x-proxied-via'), 'zzdree.my.id');
  assert.equal(htmlRes.headers.get('cache-control'), MUTABLE_PORTAL_CACHE);
  assert.equal(htmlRes.headers.get('content-length'), null);
  assert.equal(htmlRes.headers.get('content-encoding'), null);
  const htmlBody = await htmlRes.text();
  assert.match(htmlBody, /href="\/in26\/assets\/index-abc\.css"/);
  assert.match(htmlBody, /src="\/in26\/assets\/index-abc\.js"/);

  assert.equal(calls[0].url, 'https://in26-master.zzdree.workers.dev/');
  assert.equal(calls[0].headers.get('accept-encoding'), null);
  assert.equal(calls[0].headers.get('if-none-match'), null);
  assert.equal(calls[0].headers.get('if-modified-since'), null);

  const redirectUpstream = await worker.fetch(new Request(`${ORIGIN}/in26/login`), env);
  assert.equal(redirectUpstream.status, 302);
  assert.equal(redirectUpstream.headers.get('location'), '/in26/auth');
  assert.equal(redirectUpstream.headers.get('x-proxied-via'), 'zzdree.my.id');
});

test('/in26/api/* forwards POST body, safe headers, Cookie, and rewrites Set-Cookie Path=/', async () => {
  const receivedBodies = [];
  const { worker, calls } = workerFor(async (url, init = {}) => {
    if (url === 'https://in26-master.zzdree.workers.dev/api/auth/login') {
      const bodyText = init.body ? await new Response(init.body).text() : '';
      receivedBodies.push(bodyText);
      const headers = new Headers({
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'public, max-age=300',
      });
      headers.append('set-cookie', 'in26_session=tok123; Path=/; HttpOnly; SameSite=Lax');
      headers.append('set-cookie', 'in26_csrf=xyz; path=/');
      return new Response(JSON.stringify({ ok: true }), { status: 200, headers });
    }
    if (url === 'https://in26-master.zzdree.workers.dev/api/me') {
      return new Response(JSON.stringify({ user: 'admin' }), {
        status: 200,
        headers: { 'content-type': 'application/json; charset=utf-8' },
      });
    }
    throw new Error(`Unexpected fetch ${url}`);
  });

  const payload = JSON.stringify({ username: 'admin', hash: 'abc' });
  const loginRes = await worker.fetch(new Request(`${ORIGIN}/in26/api/auth/login`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json',
      origin: 'https://zzdree.my.id',
      'x-requested-with': 'XMLHttpRequest',
    },
    body: payload,
  }), env);

  assert.equal(loginRes.status, 200);
  assert.equal(loginRes.headers.get('x-proxied-via'), 'zzdree.my.id');
  assert.equal(loginRes.headers.get('cache-control'), MUTABLE_PORTAL_CACHE);
  assert.deepEqual(receivedBodies, [payload]);
  assert.equal(calls[0].init.method, 'POST');
  assert.equal(calls[0].headers.get('content-type'), 'application/json');
  assert.equal(calls[0].headers.get('origin'), 'https://zzdree.my.id');
  assert.equal(calls[0].headers.get('x-requested-with'), 'XMLHttpRequest');

  const cookies = loginRes.headers.getSetCookie();
  assert.deepEqual(cookies, [
    'in26_session=tok123; Path=/in26; HttpOnly; SameSite=Lax',
    'in26_csrf=xyz; Path=/in26',
  ]);
  assert.deepEqual(await loginRes.json(), { ok: true });

  const meRes = await worker.fetch(new Request(`${ORIGIN}/in26/api/me`, {
    method: 'GET',
    headers: { cookie: 'in26_session=tok123' },
  }), env);
  assert.equal(meRes.status, 200);
  assert.equal(meRes.headers.get('cache-control'), MUTABLE_PORTAL_CACHE);
  assert.equal(calls[1].url, 'https://in26-master.zzdree.workers.dev/api/me');
  assert.equal(calls[1].headers.get('cookie'), 'in26_session=tok123');
  assert.deepEqual(await meRes.json(), { user: 'admin' });
});

test('/menfess reverse-proxies full-path HTML unchanged (no trailing-slash redirect loop)', async () => {
  const { worker, calls } = workerFor(async (url) => {
    if (url === 'https://in26-menfess.zzdree.workers.dev/menfess') {
      return new Response(
        '<!doctype html><html><head><link rel="stylesheet" href="/menfess/_next/static/css/app.css"></head><body><script src="/menfess/_next/static/chunks/main.js"></script></body></html>',
        {
          status: 200,
          headers: {
            'content-type': 'text/html; charset=utf-8',
            'cache-control': 'public, max-age=600',
          },
        },
      );
    }
    if (url === 'https://in26-menfess.zzdree.workers.dev/menfess/send') {
      return new Response(null, {
        status: 302,
        headers: { location: '/dashboard' },
      });
    }
    throw new Error(`Unexpected fetch ${url}`);
  });

  const htmlRes = await worker.fetch(new Request(`${ORIGIN}/menfess`, {
    headers: { accept: 'text/html' },
  }), env);
  assert.equal(htmlRes.status, 200);
  assert.equal(htmlRes.headers.get('x-proxied-via'), 'zzdree.my.id');
  assert.equal(htmlRes.headers.get('cache-control'), MUTABLE_PORTAL_CACHE);
  const htmlBody = await htmlRes.text();
  assert.match(htmlBody, /href="\/menfess\/_next\/static\/css\/app\.css"/);
  assert.match(htmlBody, /src="\/menfess\/_next\/static\/chunks\/main\.js"/);
  assert.doesNotMatch(htmlBody, /\/menfess\/menfess\//);

  assert.equal(calls[0].url, 'https://in26-menfess.zzdree.workers.dev/menfess');

  const redirectUpstream = await worker.fetch(new Request(`${ORIGIN}/menfess/send`), env);
  assert.equal(redirectUpstream.status, 302);
  assert.equal(redirectUpstream.headers.get('location'), '/menfess/dashboard');
  assert.equal(redirectUpstream.headers.get('x-proxied-via'), 'zzdree.my.id');
});

test('/menfess/api/* forwards POST body, Cookie, and rewrites root Set-Cookie Path to /menfess', async () => {
  const receivedBodies = [];
  const { worker, calls } = workerFor(async (url, init = {}) => {
    if (url === 'https://in26-menfess.zzdree.workers.dev/menfess/api/admin/auth/login') {
      const bodyText = init.body ? await new Response(init.body).text() : '';
      receivedBodies.push(bodyText);
      const headers = new Headers({
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'public, max-age=300',
      });
      headers.append('set-cookie', 'in26_menfess_session=tok123; Path=/; HttpOnly; SameSite=Lax');
      headers.append('set-cookie', 'in26_other=xyz; Path=/menfess; HttpOnly');
      return new Response(JSON.stringify({ ok: true }), { status: 200, headers });
    }
    if (url === 'https://in26-menfess.zzdree.workers.dev/menfess/api/presentation/current') {
      return new Response(JSON.stringify({ is_published: false }), {
        status: 200,
        headers: { 'content-type': 'application/json; charset=utf-8' },
      });
    }
    throw new Error(`Unexpected fetch ${url}`);
  });

  const payload = JSON.stringify({ email: 'a@b.co', password: 'secret' });
  const loginRes = await worker.fetch(new Request(`${ORIGIN}/menfess/api/admin/auth/login`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json',
      origin: 'https://zzdree.my.id',
    },
    body: payload,
  }), env);

  assert.equal(loginRes.status, 200);
  assert.equal(loginRes.headers.get('x-proxied-via'), 'zzdree.my.id');
  assert.equal(loginRes.headers.get('cache-control'), MUTABLE_PORTAL_CACHE);
  assert.deepEqual(receivedBodies, [payload]);
  assert.equal(calls[0].url, 'https://in26-menfess.zzdree.workers.dev/menfess/api/admin/auth/login');
  assert.equal(calls[0].init.method, 'POST');
  assert.equal(calls[0].headers.get('origin'), 'https://zzdree.my.id');

  const cookies = loginRes.headers.getSetCookie();
  assert.deepEqual(cookies, [
    'in26_menfess_session=tok123; Path=/menfess; HttpOnly; SameSite=Lax',
    'in26_other=xyz; Path=/menfess; HttpOnly',
  ]);
  assert.deepEqual(await loginRes.json(), { ok: true });

  const currentRes = await worker.fetch(new Request(`${ORIGIN}/menfess/api/presentation/current`, {
    method: 'GET',
    headers: { cookie: 'in26_menfess_session=tok123' },
  }), env);
  assert.equal(currentRes.status, 200);
  assert.equal(calls[1].url, 'https://in26-menfess.zzdree.workers.dev/menfess/api/presentation/current');
  assert.equal(calls[1].headers.get('cookie'), 'in26_menfess_session=tok123');
});

test('latest download alias resolves and streams matching default or variant assets', async () => {
  const bankInstaller = INSTALLERS.banklycs;
  const zzInstaller = INSTALLERS.zzluxora;
  const klInstaller = INSTALLERS.kinglight;
  const klPortable = 'Kinglight_0.2.0_x64-portable.zip';

  const { worker, calls } = workerFor(async (url) => {
    if (url === 'https://api.github.com/repos/zzdevxx/banklycs/releases/latest') {
      return json(release('banklycs', 'v2.7', [
        releaseAsset('banklycs', 'v2.7', DATABASE),
        releaseAsset('banklycs', 'v2.7', bankInstaller),
      ]));
    }
    if (url === `https://github.com/zzdevxx/banklycs/releases/download/v2.7/${bankInstaller}`) {
      return new Response('BANKLYCS-LATEST', { status: 200, headers: ASSET_HEADERS });
    }
    if (url === `https://github.com/zzdevxx/banklycs/releases/download/v2.7/${DATABASE}`) {
      return new Response('BANKLYCS-DB', { status: 200, headers: ASSET_HEADERS });
    }
    if (url === 'https://api.github.com/repos/zzdevxx/zzluxora/releases/latest') {
      return json(release('zzluxora', 'v10.1', [
        releaseAsset('zzluxora', 'v10.1', zzInstaller),
      ]));
    }
    if (url === `https://github.com/zzdevxx/zzluxora/releases/download/v10.1/${zzInstaller}`) {
      return new Response('ZZLUXORA-LATEST', { status: 200, headers: ASSET_HEADERS });
    }
    if (url === 'https://api.github.com/repos/zzdevxx/kinglight/releases/latest') {
      return json(release('kinglight', 'v0.2.0', [
        releaseAsset('kinglight', 'v0.2.0', klInstaller),
        releaseAsset('kinglight', 'v0.2.0', klPortable),
      ]));
    }
    if (url === `https://github.com/zzdevxx/kinglight/releases/download/v0.2.0/${klInstaller}`) {
      return new Response('KINGLIGHT-SETUP', { status: 200, headers: ASSET_HEADERS });
    }
    if (url === `https://github.com/zzdevxx/kinglight/releases/download/v0.2.0/${klPortable}`) {
      return new Response('KINGLIGHT-PORTABLE', { status: 200, headers: ASSET_HEADERS });
    }
    throw new Error(`Unexpected fetch ${url}`);
  });

  const bankRes = await worker.fetch(new Request(`${ORIGIN}/banklycs/download/latest`), env);
  assert.equal(bankRes.status, 200);
  assert.equal(bankRes.headers.get('content-disposition'), `attachment; filename="${bankInstaller}"`);
  assert.equal(bankRes.headers.get('x-release-tag'), 'v2.7');
  assert.equal(bankRes.headers.get('x-checksum-sha256'), digestFor(`v2.7:${bankInstaller}`));
  assert.equal(bankRes.headers.get('cache-control'), 'public, max-age=60, must-revalidate');
  assert.equal(await bankRes.text(), 'BANKLYCS-LATEST');

  const bankDbRes = await worker.fetch(new Request(`${ORIGIN}/banklycs/download/latest?variant=database`), env);
  assert.equal(bankDbRes.status, 200);
  assert.equal(bankDbRes.headers.get('content-disposition'), `attachment; filename="${DATABASE}"`);
  assert.equal(bankDbRes.headers.get('x-checksum-sha256'), digestFor(`v2.7:${DATABASE}`));
  assert.equal(await bankDbRes.text(), 'BANKLYCS-DB');

  const zzRes = await worker.fetch(new Request(`${ORIGIN}/zzluxora/download/latest`), env);
  assert.equal(zzRes.status, 200);
  assert.equal(zzRes.headers.get('content-disposition'), `attachment; filename="${zzInstaller}"`);
  assert.equal(zzRes.headers.get('x-release-tag'), 'v10.1');
  assert.equal(zzRes.headers.get('x-checksum-sha256'), digestFor(`v10.1:${zzInstaller}`));
  assert.equal(await zzRes.text(), 'ZZLUXORA-LATEST');

  const klSetupRes = await worker.fetch(new Request(`${ORIGIN}/kinglight/download/latest`), env);
  assert.equal(klSetupRes.status, 200);
  assert.equal(klSetupRes.headers.get('content-disposition'), `attachment; filename="${klInstaller}"`);
  assert.equal(klSetupRes.headers.get('x-release-tag'), 'v0.2.0');
  assert.equal(await klSetupRes.text(), 'KINGLIGHT-SETUP');

  const klPortableRes = await worker.fetch(new Request(`${ORIGIN}/kinglight/download/latest?variant=portable`), env);
  assert.equal(klPortableRes.status, 200);
  assert.equal(klPortableRes.headers.get('content-disposition'), `attachment; filename="${klPortable}"`);
  assert.equal(klPortableRes.headers.get('x-release-tag'), 'v0.2.0');
  assert.equal(klPortableRes.headers.get('x-checksum-sha256'), digestFor(`v0.2.0:${klPortable}`));
  assert.equal(await klPortableRes.text(), 'KINGLIGHT-PORTABLE');

  // Verify invalid variant queries are rejected before hitting upstream
  const prevCalls = calls.length;
  for (const badUrl of [
    `${ORIGIN}/banklycs/download/latest?variant=portable`,
    `${ORIGIN}/zzluxora/download/latest?variant=database`,
    `${ORIGIN}/kinglight/download/latest?variant=database`,
    `${ORIGIN}/kinglight/download/latest?variant=unknown`,
    `${ORIGIN}/banklycs/download/${bankInstaller}?variant=database`,
    `${ORIGIN}/kinglight/sha256?variant=portable`,
  ]) {
    const badRes = await worker.fetch(new Request(badUrl), env);
    assert.equal(badRes.status, 400, badUrl);
    assert.equal((await problemDetails(badRes)).type, 'https://zzdree.my.id/problems/invalid-query');
  }
  assert.equal(calls.length, prevCalls);
});
