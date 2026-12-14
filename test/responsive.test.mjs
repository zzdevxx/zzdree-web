import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = (relativePath) => readFileSync(new URL(`../${relativePath}`, import.meta.url), 'utf8');

const navbar = read('src/components/Navbar.astro');
const base = read('src/layouts/Base.astro');
const globalCss = read('src/styles/global.css');
const index = read('src/pages/home.astro');
const privacy = read('src/pages/privacy.astro');
const terms = read('src/pages/terms.astro');
const deletion = read('src/pages/data-deletion.astro');
const detail = read('src/pages/projects/[slug].astro');
const about = read('src/pages/aboutme.astro');
const astroConfig = read('astro.config.mjs');
const wranglerConfig = read('wrangler.jsonc');

function ruleFor(source, selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = source.match(new RegExp(`(?:^|\\})\\s*${escaped}\\s*\\{([^}]*)\\}`, 'm'));
  assert.ok(match, `missing CSS rule: ${selector}`);
  return match[1];
}

function hasMinHeight(source, selector, minimum = 44) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const rule = source.match(new RegExp(`(?:^|\\})\\s*${escaped}\\s*\\{([^}]*)\\}`, 'm'));
  if (!rule) return false;
  const value = rule[1].match(/min-height:\s*(\d+)px/);
  return Boolean(value && Number(value[1]) >= minimum);
}

test('mobile menu keeps every destination reachable and works without JavaScript', () => {
  assert.match(base, /document\.documentElement\.classList\.add\('js'\)/);
  assert.match(navbar, /id="nav-menu-toggle"[\s\S]*aria-expanded="false"[\s\S]*aria-controls="nav-panel"/);
  assert.match(navbar, /<div class="nav-panel" id="nav-panel">/);
  assert.match(navbar, /<nav id="primary-nav" aria-label="Primary navigation">/);
  for (const label of ['Projects', 'About', 'Socials', 'Contact', 'GitHub', 'Email me']) {
    assert.ok(navbar.includes(label), `missing navigation destination: ${label}`);
  }
  assert.match(navbar, /:global\(html\.js\) \.nav-panel \{ display: none; \}/);
  assert.match(navbar, /:global\(html\.js\) #site-nav\[data-nav-open='true'\] \.nav-panel/);
  assert.doesNotMatch(navbar, /@media \(max-width: 768px\)[\s\S]*?^\s*nav \{ display: none; \}/m);
  assert.match(navbar, /menuBtn\.setAttribute\('aria-expanded', String\(next\)\)/);
  assert.match(navbar, /event\.key === 'Escape' && siteHeader && siteHeader\.dataset\.navOpen === 'true'/);
  assert.match(navbar, /mobileNav\.addEventListener\('change', closeMenuOnDesktop\)/);
});

test('primary controls keep at least 44px touch targets', () => {
  for (const selector of [
    '.nav-menu-toggle',
    'nav a',
    '.nav-ghost',
    '#theme-toggle',
    '.nav-cta',
    '.tab-btn',
    '.console-input',
    '.portrait-dock a',
    '.contact-social-row a'
  ]) {
    assert.ok(hasMinHeight(navbar, selector) || hasMinHeight(index, selector), `${selector} is below 44px`);
  }
  assert.match(ruleFor(navbar, '#theme-toggle'), /width:\s*44px/);
  assert.match(ruleFor(index, '.tab-btn'), /min-width:\s*44px/);
  assert.doesNotMatch(index, /\.tab-btn \{\s*height:\s*44px/);
});

test('legal and detail actions keep 44px targets and wrap at narrow widths', () => {
  for (const [source, selectors] of [
    [deletion, ['.deletion-form input, .deletion-form select', '.btn-primary, .btn-secondary', '.footer-legal a']],
    [privacy, ['.footer-legal a']],
    [terms, ['.footer-legal a']],
    [detail, ['.btn-primary, .btn-secondary, .related-link', '.back-link', '.footer-legal a']]
  ]) {
    for (const selector of selectors) {
      assert.ok(hasMinHeight(source, selector), `${selector} is below 44px`);
    }
  }
  for (const source of [privacy, terms, deletion, detail]) {
    assert.match(source, /@media \(max-width: 480px\)/);
    assert.match(source, /overflow-wrap:\s*anywhere/);
  }
  for (const source of [privacy, terms, deletion]) {
    assert.match(source, /\/kinglight\//);
    assert.match(source, /Kinglight/);
  }
});

test('global responsive and forced-colors contracts remain present', () => {
  assert.match(globalCss, /:where\(h1, h2, h3, p, li\) \{\s*overflow-wrap: break-word;/);
  assert.match(globalCss, /@media \(forced-colors: active\)/);
  assert.match(globalCss, /@media \(prefers-reduced-motion: reduce\)/);
});

test('home is canonical at /home and the root redirects to it', () => {
  assert.match(astroConfig, /redirects:\s*\{[\s\S]*['\"]\/['\"]:\s*\{\s*status:\s*301,\s*destination:\s*['\"]\/home['\"]\s*\}/);
  assert.equal(existsSync(new URL('../src/pages/home.astro', import.meta.url)), true);
  assert.match(about, /<h1 id="about-title">Andreas/);
  assert.match(about, /href="https:\/\/github\.com\/zzdevxx"/);
  assert.match(about, /const selectedSlugs = \['zzluxora', 'banklycs', 'zzdree-web'\]/);
  assert.match(navbar, /\{ label: 'Home',\s+href: '\/home' \}/);
  assert.match(navbar, /\{ label: 'Projects',\s+href: '\/home#projects' \}/);
  assert.match(navbar, /\{ label: 'Socials',\s+href: '\/home#socials' \}/);
  assert.match(navbar, /\{ label: 'Contact',\s+href: '\/home#contact' \}/);
  assert.doesNotMatch(about, /andreasr35/);
});

test('Kinglight portal is included in the edge proxy and public portal registry', () => {
  assert.match(wranglerConfig, /\/kinglight/);
  const worker = read('src/worker.ts');
  assert.match(worker, /prefix: "\/kinglight\/"/);
  assert.match(worker, /https:\/\/zzdevxx\.github\.io\/kinglight-download/);
  const projects = read('src/data/projects.ts');
  assert.match(projects, /slug: 'kinglight'/);
  assert.match(projects, /slug: 'kinglight-download'/);
  assert.match(projects, /liveUrl: '\/kinglight\/'/);
  assert.match(projects, /const PORTAL_SLUGS = \['banklycs-download', 'zzluxora-download', 'kinglight-download'\]/);
});

test('/in26 proxy routes are wired in wrangler and worker', () => {
  assert.match(wranglerConfig, /\/in26/);
  assert.match(wranglerConfig, /\/in26\/\*/);
  const worker = read('src/worker.ts');
  assert.match(worker, /pathname === "\/in26"/);
  assert.match(worker, /pathname\.startsWith\("\/in26\/"\)/);
  assert.match(worker, /https:\/\/in26-master\.zzdree\.workers\.dev/);
});

test('/menfess proxy routes are wired in wrangler and worker', () => {
  assert.match(wranglerConfig, /\/menfess/);
  assert.match(wranglerConfig, /\/menfess\/\*/);
  const worker = read('src/worker.ts');
  assert.match(worker, /pathname === "\/menfess"/);
  assert.match(worker, /pathname\.startsWith\("\/menfess\/"\)/);
  assert.match(worker, /https:\/\/in26-menfess\.zzdree\.workers\.dev/);
});
