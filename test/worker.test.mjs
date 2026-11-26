import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';

import { createWorker } from '../src/worker.ts';

const ORIGIN = 'https://zzdree.my.id';
const INSTALLERS = {
  banklycs: 'Banklycs-Setup-2.7.0.exe',
  zzluxora: 'ZZLUXORA-Setup-10.1.0.exe',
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

function workerFor(handler) {
  const { fetchImpl, calls } = tracker(handler);
  return { worker: createWorker({ fetchImpl, now: () => Date.parse('2026-11-26T00:00:00Z') }), calls };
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
    `${ORIGIN}/banklycs/download/Banklycs-Setup-2.7.0.exe?tag=v2.7.0`,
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
    assert.equal(calls.length, 1);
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
