// Static site generator for youssefelouardi.com
// Usage:  node build.mjs              -> production build in ./dist
//         node build.mjs --noindex    -> pre-production build (noindex everywhere, robots disallow)
//         node build.mjs --preview    -> includes drafts (always noindex) for private preview
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { marked } from 'marked';
import { optimizeImages } from './scripts/images.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(ROOT, 'src');
const OUT = path.join(ROOT, 'dist');
const PREVIEW = process.env.PREVIEW === '1' || process.argv.includes('--preview');
const NOINDEX = process.env.NOINDEX === '1' || process.argv.includes('--noindex') || PREVIEW;
const LOCALES = ['fr', 'en', 'ar'];
// Netlify sets NETLIFY=true during its builds: the contact form then uses Netlify Forms (PHP does not run on Netlify).
const ON_NETLIFY = process.env.NETLIFY === 'true' || process.argv.includes('--netlify');
const LANG_SHORT = { fr: 'FR', en: 'EN', ar: 'AR' };

// ---------- data ----------
const readJSON = (p) => JSON.parse(fs.readFileSync(path.join(SRC, p), 'utf8'));
// Responsive WebP variants for every JPEG/PNG (no-op when "sharp" is not installed)
await optimizeImages([path.join(SRC, 'assets/img'), path.join(SRC, 'assets/uploads')]);
const settings = readJSON('content/settings.json');
// BASE_PATH: sub-folder when the site is not at the domain root (e.g. GitHub Pages: /ysf). Empty on the real domain.
const BASE = (process.env.BASE_PATH || (process.argv.find((a) => a.startsWith('--base=')) || '').slice(7)).replace(/\/$/, '');
const SITE = (process.env.SITE_URL || settings.site_url).replace(/\/$/, '') + BASE;
const rebase = (html) => BASE ? html
  .replace(/(\s(?:href|src|action))="\/(?!\/)/g, `$1="${BASE}/`)
  .replace(/url=\/(?!\/)/g, `url=${BASE}/`)
  .replace(/srcset="([^"]+)"/g, (_, v) => `srcset="${v.split(/,\s*/).map((x) => (/^\/(?!\/)/.test(x) ? BASE + x : x)).join(', ')}"`) : html;

// Responsive WebP <picture> when variants exist (scripts/images.mjs), plain <img> otherwise
const reEscape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const picture = (src, attrs, sizes) => {
  const img = `<img src="${src}" ${attrs}>`;
  const m = String(src).match(/^(\/assets\/(?:img|uploads)\/)(.+)\.(jpe?g|png)$/i);
  if (!m) return img;
  const dir = path.join(SRC, m[1].slice(1));
  const re = new RegExp(`^${reEscape(m[2])}-(\\d+)\\.webp$`);
  const variants = fs.existsSync(dir)
    ? fs.readdirSync(dir).map((f) => [f, f.match(re)]).filter(([, x]) => x).map(([f, x]) => [f, +x[1]]).sort((a, b) => a[1] - b[1])
    : [];
  if (!variants.length) return img;
  return `<picture><source type="image/webp" srcset="${variants.map(([f, w]) => `${m[1]}${f} ${w}w`).join(', ')}" sizes="${sizes}">${img}</picture>`;
};
const T = Object.fromEntries(LOCALES.map((l) => [l, readJSON(`content/i18n/${l}.json`)]));
const isLive = (state) => PREVIEW || state === 'published';
const readFolder = (dir) => {
  const d = path.join(SRC, 'content', dir);
  if (!fs.existsSync(d)) return [];
  return fs.readdirSync(d).filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(fs.readFileSync(path.join(d, f), 'utf8')))
    .filter((x) => isLive(x.status))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
};
const articles = readFolder('articles');
const reports = readFolder('reports');
const ebooks = readFolder('ebooks');
const work = readJSON('content/work.json').items
  .filter((w) => isLive(w.publish_state) && w.category !== 'future')   // future ventures are CMS-only, never published
  .sort((a, b) => (a.sort ?? 99) - (b.sort ?? 99));
const tools = readJSON('content/tools.json').groups.sort((a, b) => a.sort - b.sort);
const redirects = readJSON('content/redirects.json').rules;

// ---------- helpers ----------
const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const plain = (s = '') => String(s).replace(/\*/g, '');
const rich = (s = '') => esc(s).replace(/\*(.+?)\*/g, '<em>$1</em>');   // *mot* -> accent serif
const u = (l, p = '') => `/${l}/${p ? p.replace(/^\/|\/$/g, '') + '/' : ''}`;
const fmtDate = (l, iso) => iso ? new Intl.DateTimeFormat(T[l].common.date_format_locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(String(iso).slice(0, 10) + 'T12:00:00Z')) : '';
const fmtShort = (l, iso) => iso ? new Intl.DateTimeFormat(T[l].common.date_format_locale, { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(String(iso).slice(0, 10) + 'T12:00:00Z')) : '';
const arrow = '<svg class="arrow" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 12h15M13 6l6 6-6 6"/></svg>';
const ext = '<svg class="arrow arrow--ext" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 17 17 7M8 7h9v9"/></svg>';
// Email as HTML character references: displayed and clickable as usual, not readable by basic spam scrapers
const obf = (s) => [...String(s)].map((c) => `&#${c.codePointAt(0)};`).join('');
const MAIL = obf(settings.contact_email), MAILTO = obf('mailto:' + settings.contact_email);
const pad = (n) => String(n).padStart(2, '0');
const label = (text, idx = '', cls = '') => `<p class="label ${cls}">${idx ? `<span class="label__idx" dir="ltr">${idx}</span>` : ''}<span>${esc(text)}</span></p>`;
const roll = (text) => `<span class="roll" data-text="${esc(text)}"><span>${esc(text)}</span></span>`;
const btn = (href, text, variant = 'primary', attrs = '') => `<a class="btn btn--${variant}" href="${esc(href)}" ${attrs}>${roll(text)}<span class="btn__icon">${arrow}</span></a>`;
const extLink = (l, href, text, cls = 'link', attrs = '') => `<a class="${cls}" href="${esc(href)}" target="_blank" rel="noopener" ${attrs}><span>${esc(text)}</span>${ext}<span class="sr-only"> ${esc(T[l].common.external)}</span></a>`;
const link = (href, text, cls = 'link', attrs = '') => `<a class="${cls}" href="${esc(href)}" ${attrs}><span>${esc(text)}</span>${arrow}</a>`;
const lines = (text) => text.split(/\n/).map((t) => `<span class="line"><span>${rich(t)}</span></span>`).join('');
const hash = (file) => crypto.createHash('md5').update(fs.readFileSync(path.join(SRC, file))).digest('hex').slice(0, 8);
const V = { css: hash('assets/css/site.css'), js: hash('assets/js/site.js') };
const bodyHtml = (b = '') => {
  const html = b.trim().startsWith('<') ? b : marked.parse(b);
  return html.replace(/<table>/g, '<div class="table-wrap" tabindex="0"><table>').replace(/<\/table>/g, '</table></div>');
};

const pages = [];
const emit = (url, html, meta = {}) => pages.push({ url, html, ...meta });

// ---------- JSON-LD ----------
const person = (l) => ({
  '@type': 'Person', '@id': `${SITE}/#person`, name: 'Youssef El Ouardi',
  // Name variants used elsewhere (old site: "ELOUARDI"; Arabic) so AI engines merge them into one entity
  alternateName: ['Youssef Elouardi', 'Youssef ELOUARDI', 'يوسف الوردي'],
  description: T[l].about.glance_summary,
  url: `${SITE}${u(l)}`, image: SITE + settings.portrait_home,
  jobTitle: settings.signature,
  worksFor: { '@type': 'Organization', '@id': `${SITE}/#abexen`, name: 'ABEXEN', url: settings.abexen_url },
  homeLocation: { '@type': 'Country', name: 'Morocco' },
  knowsAbout: T.en.expertise_items.map((e) => e.title),
  contactPoint: { '@type': 'ContactPoint', contactType: 'business', url: `${SITE}${u(l, 'contact')}`, availableLanguage: ['fr', 'en', 'ar'] },
  sameAs: Object.values(settings.socials).filter(Boolean),
});
// Published Work entries as schema.org data (Organization + Youssef's exact role, no claims beyond the page)
const workLD = (w, l) => ({
  '@type': 'Organization', name: w.name, ...(w.external_url ? { url: w.external_url } : {}),
  ...(w.slug === 'abexen' ? { '@id': `${SITE}/#abexen`, founder: { '@id': `${SITE}/#person` } } : {}),
  description: w[l]?.summary || '',
});
const breadcrumbLD = (items) => ({
  '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, url], i) => ({ '@type': 'ListItem', position: i + 1, name: plain(name), item: SITE + url })),
});
const breadcrumb = (l, items) => `<nav class="breadcrumb" aria-label="${esc(T[l].common.breadcrumb)}"><ol>${items.map(([name, url], i) => i === items.length - 1 ? `<li><span aria-current="page">${esc(plain(name))}</span></li>` : `<li><a href="${url}">${esc(plain(name))}</a></li>`).join('')}</ol></nav>`;

// ---------- layout ----------
function header(l, section, switchTo) {
  const t = T[l];
  const item = (key, p) => `<li><a href="${u(l, p)}"${section === key ? ' aria-current="page"' : ''}>${roll(t.nav[key])}</a></li>`;
  const langs = LOCALES.map((k) => `<li><a href="${switchTo[k]}" hreflang="${k}" lang="${k}" title="${esc(T[k].meta.name)}"${k === l ? ' aria-current="true"' : ''}>${LANG_SHORT[k]}</a></li>`).join('');
  return `<a class="skip" href="#main">${esc(t.nav.skip)}</a>
<header class="site-header" data-header>
  <div class="wrap header-inner">
    ${settings.header_label ? `<a class="wordmark" href="${u(l)}" lang="en" dir="ltr">${esc(settings.header_label)}</a>` : ''}
    <button class="menu-toggle" type="button" aria-expanded="false" aria-controls="site-nav" data-open="${esc(t.nav.menu)}" data-close="${esc(t.nav.close)}"><span class="menu-toggle__label">${esc(t.nav.menu)}</span><span class="menu-toggle__icon" aria-hidden="true"></span></button>
    <div class="nav-panel" id="site-nav">
      <nav aria-label="${esc(t.nav.primary_label)}">
        <ul class="nav-links">${item('home', '')}${item('about', 'about')}${item('work', 'work')}${item('insights', 'insights')}${settings.credit?.name ? item('credits', 'credits') : ''}</ul>
      </nav>
      <div class="nav-tools">
        <ul class="lang-switch" aria-label="${esc(t.nav.lang_label)}">${langs}</ul>
        <a class="btn btn--primary btn--sm nav-contact" href="${u(l, 'contact')}"${section === 'contact' ? ' aria-current="page"' : ''}>${roll(t.nav.contact)}<span class="btn__icon">${arrow}</span></a>
      </div>
      <p class="nav-panel__foot" lang="en" dir="ltr">${esc(settings.slogan)}</p>
    </div>
  </div>
</header>`;
}

function footer(l) {
  const t = T[l];
  const s = settings.socials;
  const social = [
    s.linkedin && extLink(l, s.linkedin, 'LinkedIn', 'footer-link'),
    s.instagram && extLink(l, s.instagram, 'Instagram', 'footer-link'),
    s.facebook && extLink(l, s.facebook, 'Facebook', 'footer-link'),
    extLink(l, settings.abexen_url, 'ABEXEN', 'footer-link', 'data-event="outbound_abexen"'),
  ].filter(Boolean).map((x) => `<li>${x}</li>`).join('');
  const year = new Date().getFullYear();
  const nav = [['home', ''], ['about', 'about'], ['work', 'work'], ['insights', 'insights'], ...(settings.credit?.name ? [['credits', 'credits']] : []), ['contact', 'contact']]
    .map(([k, p]) => `<li><a class="footer-link" href="${u(l, p)}">${roll(t.nav[k])}</a></li>`).join('');
  return `<footer class="site-footer">
  <div class="wrap">
    <div class="footer-grid">
      <div class="footer-brand">
        <p class="footer-signature" lang="en" dir="ltr">${esc(settings.signature)}</p>
        <p class="footer-positioning">${esc(t.footer.positioning)}</p>
        <p><a class="footer-mail" href="${MAILTO}" dir="ltr">${MAIL}${arrow}</a></p>
      </div>
      <div><h2 class="footer-title">${esc(t.footer.nav_title)}</h2><ul class="footer-list">${nav}</ul></div>
      <div><h2 class="footer-title">${esc(t.footer.elsewhere_title)}</h2><ul class="footer-list">${social}</ul></div>
    </div>
    <p class="footer-giant" aria-hidden="true" lang="en" dir="ltr"><span>YOUSSEF</span><span>EL OUARDI</span></p>
    <div class="footer-bottom">
      <p>© <span data-year>${year}</span> Youssef El Ouardi. ${esc(t.footer.rights)}</p>
      <p class="footer-legal"><a class="footer-link" href="${u(l, 'privacy')}">${esc(t.footer.privacy)}</a><a class="footer-link" href="${u(l, 'privacy')}#legal">${esc(t.footer.legal)}</a>${settings.credit?.name ? `<span class="footer-credit">${esc(t.footer.credit || '')} <a class="footer-link" href="${u(l, 'credits')}">${esc(settings.credit.name)}</a></span>` : ''}<a class="footer-link back-top" href="#main">${esc(t.common.back_top)} <span aria-hidden="true">↑</span></a></p>
    </div>
  </div>
</footer>`;
}

// Social sharing image (1200×630, generated once from the portrait) + inline-script hash for the CSP
const OG_DEFAULT = '/assets/og/youssef-el-ouardi-share.jpg';
const OG_ALT = { fr: 'Youssef El Ouardi, entrepreneur et fondateur d’ABEXEN', en: 'Youssef El Ouardi, entrepreneur and founder of ABEXEN', ar: 'يوسف الوردي، رائد أعمال ومؤسس ABEXEN' };
const JS_FLAG = "document.documentElement.classList.add('js')";
const CSP = [
  "default-src 'self'",
  `script-src 'self' 'sha256-${crypto.createHash('sha256').update(JS_FLAG).digest('base64')}' https://www.googletagmanager.com`,
  "style-src 'self'",
  "font-src 'self'",
  "img-src 'self' data: https:",
  "connect-src 'self' https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com",
  "frame-src 'none'", "object-src 'none'", "base-uri 'self'", "form-action 'self'", 'upgrade-insecure-requests',
].join('; ');

function layout({ l, url, title, description, alternates = {}, switchTo, jsonld = [], body, section = '', ogType = 'website', ogImage = OG_DEFAULT, noindex = false, bodyClass = '' }) {
  const t = T[l];
  const alt = Object.keys(alternates).length > 1
    ? Object.entries(alternates).map(([k, p]) => `<link rel="alternate" hreflang="${k}" href="${SITE + p}">`).join('\n  ') +
      (alternates.fr ? `\n  <link rel="alternate" hreflang="x-default" href="${SITE + alternates.fr}">` : '')
    : '';
  const sw = { ...Object.fromEntries(LOCALES.map((k) => [k, u(k)])), ...alternates, ...(switchTo || {}) };
  const ld = jsonld.length ? `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': jsonld }).replace(/</g, '\\u003c')}</script>` : '';
  return `<!doctype html>
<html lang="${t.meta.lang}" dir="${t.meta.dir}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(plain(title))}</title>
  <meta name="description" content="${esc(description)}">
  ${noindex || NOINDEX ? '<meta name="robots" content="noindex, nofollow">' : ''}
  ${noindex ? '' : `<link rel="canonical" href="${SITE + url}">`}
  ${alt}
  <meta property="og:type" content="${ogType}">
  <meta property="og:site_name" content="Youssef El Ouardi">
  <meta property="og:title" content="${esc(plain(title))}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${SITE + url}">
  <meta property="og:image" content="${SITE + ogImage}">
  ${ogImage === OG_DEFAULT ? `<meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${esc(OG_ALT[l])}">` : ''}
  <meta property="og:locale" content="${t.meta.og_locale}">
  ${LOCALES.filter((k) => k !== l && alternates[k]).map((k) => `<meta property="og:locale:alternate" content="${T[k].meta.og_locale}">`).join('\n  ')}
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(plain(title))}">
  <meta name="twitter:description" content="${esc(description)}">
  <meta name="twitter:image" content="${SITE + ogImage}">
  <meta name="theme-color" content="#101010">
  <meta http-equiv="Content-Security-Policy" content="${CSP}">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="icon" href="/favicon-48.png" type="image/png" sizes="48x48">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png">
  <link rel="preload" href="/assets/fonts/${l === 'ar' ? 'noto-sans-arabic-normal-arabic' : 'inter-normal-latin'}.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="/assets/css/site.${V.css}.css">
  <script>${JS_FLAG}</script>
  ${ld}
</head>
<body class="${bodyClass}">
${header(l, section, sw)}
<main id="main" tabindex="-1">
${body}
</main>
${footer(l)}
${settings.analytics?.ga4_id ? `<div class="consent" role="dialog" aria-live="polite" aria-label="${esc(t.common.consent_title)}" data-consent data-ga="${esc(settings.analytics.ga4_id)}" hidden>
  <p>${esc(t.common.consent_text)} <a href="${u(l, 'privacy')}">${esc(t.footer.privacy)}</a></p>
  <div class="consent__actions"><button type="button" class="btn btn--ghost btn--sm" data-consent-choice="denied"><span>${esc(t.common.consent_refuse)}</span></button><button type="button" class="btn btn--primary btn--sm" data-consent-choice="granted"><span>${esc(t.common.consent_accept)}</span></button></div>
</div>` : ''}
<script src="/assets/js/site.${V.js}.js" defer></script>
</body>
</html>
`;
}

// ---------- shared blocks ----------
function finalCta(l) {
  const c = T[l].final_cta, t = T[l];
  return `<section class="final-cta" aria-labelledby="final-cta-title">
  <div class="wrap">
    <div class="final-cta__head">
      <h2 class="h2" id="final-cta-title" data-reveal>${rich(c.title)}</h2>
      <p class="lead lead--muted" data-reveal>${esc(c.text)}</p>
    </div>
    <div class="split">
      <a class="split-card split-card--business" href="${u(l, 'contact')}?type=business" data-reveal>
        <span class="split-card__top"><span class="split-card__kicker">${esc(c.business_kicker)}</span><span class="split-card__icon">${arrow}</span></span>
        <span class="split-card__title">${esc(c.business_title)}</span>
        <span class="split-card__text">${esc(c.business_text)}</span>
        <span class="split-card__cta">${esc(t.cta.project)}</span>
      </a>
      <a class="split-card split-card--partner" href="${u(l, 'contact')}?type=partnership" data-reveal>
        <span class="split-card__top"><span class="split-card__kicker">${esc(c.partnership_kicker)}</span><span class="split-card__icon">${arrow}</span></span>
        <span class="split-card__title">${esc(c.partnership_title)}</span>
        <span class="split-card__text">${esc(c.partnership_text)}</span>
        <span class="split-card__cta">${esc(t.cta.partnership)}</span>
      </a>
    </div>
  </div>
</section>`;
}

const workFor = (l) => work.filter((w) => w[l]);
const workTitle = (w, l) => w[l].title || w.name;
const NAME = { fr: 'Youssef El Ouardi', en: 'Youssef El Ouardi', ar: 'يوسف الوردي' };
// <title> ≤ ~70 characters: the " | name" suffix is dropped when it would make the title too long (audit T06)
const seoTitle = (base, l) => (base.length + NAME[l].length + 3 > 70 ? base : `${base} | ${NAME[l]}`);

const logoOf = (w) => (w.logo && !w.anonymized ? w.logo : '');
const gridClass = (list) => 'work-grid' + (list.some(logoOf) ? ' work-grid--logos' : '');
function workCard(w, l, i, level = 3) {
  const d = w[l], c = T[l].common;
  return `<article class="work-card" data-reveal>
  ${logoOf(w) ? `<div class="work-card__logo">${picture(logoOf(w), `alt="${esc(w.name)}" loading="lazy" decoding="async"`, '160px')}</div>` : '<div class="work-card__logo work-card__logo--empty" aria-hidden="true"></div>'}
  <div class="work-card__head"><span class="work-card__idx" dir="ltr">${pad(i + 1)}</span><span class="work-card__sector">${esc(d.sector || '')}</span>${d.period ? `<span class="work-card__period">${esc(d.period)}</span>` : ''}</div>
  <h${level} class="work-card__title"><a class="stretched" href="${u(l, 'work/' + w.slug)}">${esc(workTitle(w, l))}</a></h${level}>
  ${d.role ? `<p class="work-card__role">${esc(d.role)}</p>` : ''}
  ${d.summary ? `<p class="work-card__text">${esc(d.summary)}</p>` : ''}
  <div class="work-card__foot">
    ${d.status ? `<span class="status"><span class="status__dot" aria-hidden="true"></span><span class="sr-only">${esc(c.status)} : </span>${esc(d.status)}</span>` : ''}
    ${w.anonymized ? `<span class="tag">${esc(c.anonymized)}</span>` : ''}
    <span class="work-card__go" aria-hidden="true">${arrow}</span>
  </div>
</article>`;
}

const pubs = [
  ...articles.map((a) => ({ ...a, type: 'article', path: `insights/articles/${a.slug}`, summary: a.description })),
  ...reports.map((r) => ({ ...r, type: 'report', path: `insights/reports/${r.slug}` })),
  ...ebooks.map((e) => ({ ...e, type: 'ebook', path: `insights/books/${e.slug}`, summary: e.abstract })),
].sort((a, b) => String(b.date).localeCompare(String(a.date)));
const typeLabel = (l, type) => T[l].common['type_' + type];

function pubRow(p, l, i, level = 3) {
  const t = T[l];
  const foreign = p.lang !== l;
  const langAttr = foreign ? ` lang="${p.lang}" dir="${T[p.lang].meta.dir}"` : '';
  return `<li class="pub-row" data-type="${p.type}" data-reveal>
  <span class="pub-row__idx" dir="ltr">${pad(i + 1)}</span>
  ${p.cover ? picture(esc(p.cover), `class="pub-row__thumb" alt="${esc(p.cover_alt || '')}" loading="lazy" decoding="async"`, '132px') : ''}
  <div class="pub-row__main">
    <h${level} class="pub-row__title"${langAttr}><a class="stretched" href="${u(p.lang, p.path)}" hreflang="${p.lang}">${esc(p.title)}</a></h${level}>
    <p class="pub-row__sum"${langAttr}>${esc(p.summary || '')}</p>
  </div>
  <p class="pub-row__meta"><span>${esc(typeLabel(l, p.type))}</span><time datetime="${esc(p.date)}">${esc(fmtShort(l, p.date))}</time><span>${esc(LANG_SHORT[p.lang])}${foreign ? `<span class="sr-only"> — ${esc(t.common.available_in_fr)}</span>` : ''}</span></p>
  <span class="pub-row__go" aria-hidden="true">${arrow}</span>
</li>`;
}

const expertiseList = (l, level = 3) => `<ol class="xp">${T[l].expertise_items.map((e, i) => `<li class="xp__row" data-reveal>
  <span class="xp__idx" dir="ltr">${pad(i + 1)}</span>
  <h${level} class="xp__title">${esc(e.title)}</h${level}>
  <p class="xp__text">${esc(e.text)}</p>
</li>`).join('')}</ol>`;

const pageHead = (l, { labelText, title, intro, crumbs, meta = '' }) => `<section class="page-head">
  <div class="wrap">
    ${crumbs ? breadcrumb(l, crumbs) : ''}
    <div class="page-head__grid">
      <div>
        ${label(labelText, '', 'label--gold intro-1')}
        <h1 class="h1 page-head__title">${lines(title)}</h1>
      </div>
      ${intro ? `<p class="page-head__intro intro-3">${esc(intro)}</p>` : ''}
    </div>
    ${meta}
  </div>
</section>`;

const sectionHead = (l, { idx, labelText, title, id, text = '', action = '' }) => `<div class="sec-head">
  <div class="sec-head__l" data-reveal>${label(labelText, idx)}</div>
  <div class="sec-head__r">
    <h2 class="h2" id="${id}" data-reveal>${rich(title)}</h2>
    ${text ? `<p class="sec-head__text" data-reveal>${esc(text)}</p>` : ''}
    ${action ? `<div data-reveal>${action}</div>` : ''}
  </div>
</div>`;

const allLocales = (p) => Object.fromEntries(LOCALES.map((k) => [k, u(k, p)]));

// ---------- pages ----------
for (const l of LOCALES) {
  const t = T[l];
  const crumbHome = [t.nav.home, u(l)];

  // HOME
  {
    const h = t.home;
    const selected = workFor(l).filter((w) => w.category === 'selected').slice(0, 3);
    const latest = pubs.slice(0, 3);   // cahier des charges §04-6 : 3 publications
    const body = `
<section class="hero" aria-labelledby="hero-title">
  <div class="wrap hero__grid">
    <div class="hero__top">
      ${label(h.hero.eyebrow, '', 'label--gold intro-1')}
      <p class="hero__text intro-3">${esc(h.hero.text)}</p>
      <div class="actions intro-4">
        ${btn(u(l, 'contact') + '?type=business', t.cta.project, 'primary')}
        ${btn(u(l, 'about'), t.cta.journey, 'ghost')}
      </div>
    </div>
    <figure class="hero__portrait">
      <div class="reveal-img">${picture(settings.portrait_home, `width="1122" height="1402" alt="${esc(h.hero.portrait_alt)}" fetchpriority="high" decoding="async" data-parallax="0.08"`, '(max-width: 900px) calc(100vw - 32px), 520px')}</div>
    </figure>
    <h1 class="hero__name" id="hero-title"><span class="line"><span>${esc(h.hero.h1_line1)}</span></span><span class="line line--2"><span>${esc(h.hero.h1_line2)}</span></span></h1>
    <div class="hero__meta intro-4">
      <span>${esc(h.hero.meta_role)}</span>
      <span>${esc(h.hero.meta_place)}</span>
      <span class="hero__slogan" lang="en" dir="ltr">${esc(settings.slogan)}</span>
      <a class="scroll-cue" href="#intro"><span>${esc(t.common.scroll)}</span><span class="scroll-cue__bar" aria-hidden="true"></span></a>
    </div>
  </div>
  <svg class="arc" viewBox="0 0 800 800" aria-hidden="true" focusable="false"><path d="M790 20C420 40 60 330 10 790"/></svg>
</section>

<section class="section" id="intro" aria-labelledby="intro-title">
  <div class="wrap">
    ${sectionHead(l, { idx: '01', labelText: h.intro.kicker, title: h.intro.title, id: 'intro-title' })}
    <div class="statement-wrap">
      <p class="statement" data-words>${esc(h.intro.text)}</p>
      <div data-reveal>${link(u(l, 'about'), t.cta.journey, 'link link--lg')}</div>
    </div>
  </div>
</section>

<section class="section section--canvas" aria-labelledby="expertise-title">
  <div class="wrap">
    ${sectionHead(l, { idx: '02', labelText: h.expertise.kicker, title: h.expertise.title, id: 'expertise-title', action: link(u(l, 'about') + '#expertise', h.expertise.link) })}
    ${expertiseList(l)}
  </div>
</section>

<section class="section venture" aria-labelledby="venture-title">
  <div class="wrap">
    <div class="venture__grid">
      <div class="venture__l">
        ${label(h.venture.kicker, '03', 'label--gold')}
        <h2 class="venture__name" id="venture-title" data-reveal lang="en" dir="ltr"><span class="line"><span>${esc(h.venture.title)}</span></span></h2>
        <p class="venture__role" data-reveal>${esc(h.venture.role)} — <span lang="en">Growth Engineering & Digital Transformation</span></p>
      </div>
      <div class="venture__r">
        <p class="lead lead--light" data-reveal>${esc(h.venture.text)}</p>
        <p class="venture__note" data-reveal>${esc(h.venture.note)}</p>
        <div data-reveal>${extLink(l, settings.abexen_url, h.venture.link, 'btn btn--light', 'data-event="outbound_abexen"')}</div>
      </div>
    </div>
    <div class="venture__rule" aria-hidden="true" data-reveal></div>
  </div>
</section>

<section class="section" aria-labelledby="selected-title">
  <div class="wrap">
    ${sectionHead(l, { idx: '04', labelText: h.selected.kicker, title: h.selected.title, id: 'selected-title', text: h.selected.text, action: link(u(l, 'work') + '#selected-work', t.cta.work) })}
    <div class="${gridClass(selected)}">${selected.map((w, i) => workCard(w, l, i)).join('') || `<p class="empty">${esc(t.work.empty_selected)}</p>`}</div>
  </div>
</section>

<section class="section section--canvas" aria-labelledby="insights-title">
  <div class="wrap">
    ${sectionHead(l, { idx: '05', labelText: h.insights.kicker, title: h.insights.title, id: 'insights-title', text: h.insights.text, action: link(u(l, 'insights'), t.cta.all_insights) })}
    <ol class="pub-list">${latest.map((p, i) => pubRow(p, l, i)).join('')}</ol>
    ${latest.length ? '' : `<p class="empty">${esc(t.insights.empty_all)}</p>`}
  </div>
</section>

<section class="section" aria-labelledby="collab-title">
  <div class="wrap">
    ${sectionHead(l, { idx: '06', labelText: h.collab.kicker, title: h.collab.title, id: 'collab-title', text: h.collab.text })}
    <ol class="pillars">${h.collab.items.map((x, i) => `<li class="pillar" data-reveal><span class="pillar__idx" dir="ltr">${pad(i + 1)}</span><span class="pillar__title">${esc(x)}</span></li>`).join('')}</ol>
    <div class="center-cta" data-reveal>${btn(u(l, 'contact') + '?type=partnership', t.cta.partnership, 'dark')}</div>
  </div>
</section>
${finalCta(l)}`;
    emit(u(l), layout({
      l, url: u(l), title: h.seo_title, description: h.seo_description, alternates: allLocales(''), section: 'home', bodyClass: 'page-home',
      jsonld: [person(l), { '@type': 'WebSite', '@id': `${SITE}/#website`, url: SITE + '/', name: 'Youssef El Ouardi', inLanguage: ['fr', 'en', 'ar'], publisher: { '@id': `${SITE}/#person` }, ...(settings.credit?.name ? { creator: { '@type': 'Person', name: settings.credit.name, ...(settings.credit.url ? { url: settings.credit.url } : {}) } } : {}) },
        { '@type': 'Organization', '@id': `${SITE}/#abexen`, name: 'ABEXEN', url: settings.abexen_url, founder: { '@id': `${SITE}/#person` } }],
      body,
    }), { alternates: allLocales('') });
  }

  // ABOUT
  {
    const a = t.about;
    const toolGroups = tools.map((g) => {
      const items = g.items.filter((i) => i.visible).sort((x, y) => x.sort - y.sort);
      if (!items.length) return '';
      return `<div class="tool-group" data-reveal><h3 class="tool-group__title">${esc(g.label[l] || g.label.en)}</h3><ul class="chips" lang="en" dir="ltr">${items.map((i) => `<li class="chip">${esc(i.name)}${i.usage ? `<span class="chip__note"> · ${esc(i.usage)}</span>` : ''}</li>`).join('')}</ul></div>`;
    }).join('');
    const body = `
<section class="about-hero" aria-labelledby="about-title">
  <div class="wrap">
    ${breadcrumb(l, [crumbHome, [t.nav.about, u(l, 'about')]])}
    <div class="about-hero__grid">
      <div class="about-hero__copy">
        ${label(a.kicker, '', 'label--gold intro-1')}
        <h1 class="h1" id="about-title">${lines(a.title)}</h1>
        <p class="about-hero__sig intro-3" lang="en" dir="ltr">${esc(settings.signature)}</p>
      </div>
      <figure class="about-hero__portrait"><div class="reveal-img">${picture(settings.portrait_about, `width="1254" height="1254" alt="${esc(a.portrait_alt)}" fetchpriority="high" decoding="async" data-parallax="0.06"`, '(max-width: 860px) calc(100vw - 32px), 520px')}</div></figure>
    </div>
  </div>
</section>

<section class="section" aria-label="Bio">
  <div class="wrap"><div class="bio-wrap"><p class="statement statement--bio" data-words>${esc(a.bio)}</p></div>
    ${(() => {
      // "At a glance": short factual summary built only from data already on the site (useful for readers and AI engines)
      const pub = workFor(l);
      const names = (cat) => pub.filter((w) => w.category === cat).map((w) => `<a href="${u(l, 'work/' + w.slug)}">${esc(workTitle(w, l))}</a>`).join(', ');
      const rows = [
        [a.glance_role, esc(settings.signature)],
        [a.glance_founder, `<a href="${u(l, 'work/abexen')}">ABEXEN</a>`],
        [a.glance_location, esc(a.glance_location_value)],
        [a.glance_expertise, T[l].expertise_items.map((e) => esc(e.title)).join(' · ')],
        [a.glance_background, esc(a.glance_background_value)],
        [a.glance_partnership, names('partnerships')],
        [a.glance_experience, names('selected')],
        [a.glance_contact, `<a href="${MAILTO}" dir="ltr">${MAIL}</a>`],
      ].filter(([, v]) => v);
      return `<aside class="glance" aria-labelledby="glance-title" data-reveal>
      <h2 class="glance__title" id="glance-title">${esc(a.glance_title)}</h2>
      <p class="glance__summary">${esc(a.glance_summary)}</p>
      <dl class="glance__list">${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join('')}</dl>
    </aside>`;
    })()}
  </div>
</section>

<section class="section section--canvas" aria-labelledby="timeline-title">
  <div class="wrap">
    ${sectionHead(l, { idx: '01', labelText: a.timeline_kicker, title: a.timeline_title, id: 'timeline-title' })}
    <ol class="timeline" data-reveal>${a.timeline.map((s, i) => `<li class="timeline__item" data-reveal><span class="timeline__idx" dir="ltr">${pad(i + 1)}</span><h3 class="timeline__title">${esc(s.title)}</h3><p class="timeline__text">${esc(s.text)}</p></li>`).join('')}</ol>
  </div>
</section>

<section class="section" aria-labelledby="method-title">
  <div class="wrap">
    ${sectionHead(l, { idx: '02', labelText: a.method_kicker, title: a.method_title, id: 'method-title', text: a.method_text })}
    <ol class="method">${a.method.map((m, i) => `<li class="method__step" data-reveal><span class="method__idx" dir="ltr">${pad(i + 1)}</span><h3 class="method__title">${esc(m.title)}</h3><p>${esc(m.text)}</p></li>`).join('')}</ol>
  </div>
</section>

<section class="section section--canvas" id="expertise" aria-labelledby="exp-title">
  <div class="wrap">
    ${sectionHead(l, { idx: '03', labelText: a.expertise_kicker, title: a.expertise_title, id: 'exp-title' })}
    ${expertiseList(l)}
  </div>
</section>

<section class="section" id="tools" aria-labelledby="tools-title">
  <div class="wrap">
    ${sectionHead(l, { idx: '04', labelText: a.tools_kicker, title: a.tools_title, id: 'tools-title', text: a.tools_note })}
    <div class="tools">${toolGroups}</div>
  </div>
</section>

<section class="section vision" aria-labelledby="vision-title">
  <div class="wrap">
    ${label(a.vision_kicker, '05', 'label--gold')}
    <h2 class="vision__title" id="vision-title" data-reveal>${rich(a.vision_title)}</h2>
    <p class="vision__text" data-reveal>${esc(a.vision_text)}</p>
  </div>
</section>
${finalCta(l)}`;
    emit(u(l, 'about'), layout({
      l, url: u(l, 'about'), title: a.seo_title, description: a.seo_description, alternates: allLocales('about'), section: 'about',
      jsonld: [{ '@type': 'ProfilePage', mainEntity: person(l), url: SITE + u(l, 'about') }, breadcrumbLD([crumbHome, [t.nav.about, u(l, 'about')]])],
      body,
    }), { alternates: allLocales('about') });
  }

  // WORK
  {
    const w = t.work;
    const cats = [['ventures', 'ventures', w.cat_ventures, w.empty_ventures], ['partnerships', 'partnerships', w.cat_partnerships, w.empty_partnerships], ['selected', 'selected-work', w.cat_selected, w.empty_selected]];
    const items = workFor(l);
    const body = `
${pageHead(l, { labelText: plain(t.nav.work), title: w.title, intro: w.intro, crumbs: [crumbHome, [t.nav.work, u(l, 'work')]] })}
<div class="filter-bar">
  <div class="wrap">
    <div class="filters" role="group" aria-label="${esc(w.filter_label)}" data-filter-group="work">
      <button type="button" class="filter" aria-pressed="true" data-filter="all">${esc(w.filter_all)}</button>
      ${cats.map(([key, , lab]) => `<button type="button" class="filter" aria-pressed="false" data-filter="${key}">${esc(lab)} <span class="filter__count" dir="ltr">${items.filter((x) => x.category === key).length}</span></button>`).join('')}
    </div>
  </div>
</div>
${cats.map(([key, anchor, lab, empty], i) => {
  const list = items.filter((x) => x.category === key);
  return `<section class="section ${i % 2 ? 'section--canvas' : ''} work-cat" id="${anchor}" data-cat="${key}" aria-labelledby="cat-${key}">
  <div class="wrap">
    ${sectionHead(l, { idx: pad(i + 1), labelText: plain(w.title), title: lab, id: 'cat-' + key })}
    ${list.length ? `<div class="${gridClass(list)}">${list.map((x, j) => workCard(x, l, j)).join('')}</div>` : `<div class="empty" data-reveal><p>${esc(empty)}</p>${key === 'partnerships' ? `<div class="mt">${btn(u(l, 'contact') + '?type=partnership', t.cta.partnership, 'dark')}</div>` : ''}</div>`}
  </div>
</section>`;
}).join('')}
${finalCta(l)}`;
    emit(u(l, 'work'), layout({
      l, url: u(l, 'work'), title: w.seo_title, description: w.seo_description, alternates: allLocales('work'), section: 'work',
      jsonld: [breadcrumbLD([crumbHome, [t.nav.work, u(l, 'work')]]), {
        '@type': 'ItemList', name: plain(w.title),
        itemListElement: items.map((x, i) => ({ '@type': 'ListItem', position: i + 1, url: SITE + u(l, 'work/' + x.slug), name: workTitle(x, l) })),
      }], body,
    }), { alternates: allLocales('work') });

    for (const item of items) {
      const d = item[l];
      const p = 'work/' + item.slug;
      const alts = Object.fromEntries(LOCALES.filter((k) => item[k]).map((k) => [k, u(k, p)]));
      const title = workTitle(item, l);
      const rows = [[t.common.role, d.role], [t.common.period, d.period], [t.common.status, d.status], [t.common.sector, d.sector]].filter(([, v]) => v);
      const listBlock = (lab, arr) => arr && arr.length ? `<div class="detail-block" data-reveal><h2 class="h3">${esc(lab)}</h2><ol class="numbered">${arr.map((x, i) => `<li><span dir="ltr">${pad(i + 1)}</span>${esc(x)}</li>`).join('')}</ol></div>` : '';
      const crumbs = [crumbHome, [t.nav.work, u(l, 'work')], [title, u(l, p)]];
      const body = `
${pageHead(l, { labelText: item.anonymized ? t.common.anonymized : (d.kicker || t.work['cat_' + item.category]), title, intro: d.summary, crumbs })}
<section class="section">
  <div class="wrap detail-grid">
    <div class="facts-wrap" data-reveal>
      ${logoOf(item) ? `<div class="detail-logo">${picture(logoOf(item), `alt="${esc(item.name)}" decoding="async"`, '220px')}</div>` : ''}
      <dl class="facts">${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
    </div>
    <div class="detail-main">
      ${d.description ? `<div class="detail-block" data-reveal><p class="detail-lead">${esc(d.description)}</p></div>` : ''}
      ${d.objective ? `<div class="detail-block" data-reveal><h2 class="h3">${esc(t.work.objective)}</h2><p class="detail-lead">${esc(d.objective)}</p></div>` : ''}
      ${listBlock(t.work.interventions, d.interventions)}
      ${listBlock(t.work.deliverables, d.deliverables)}
      ${listBlock(t.work.results, d.results)}
      ${(item.media || []).length ? `<div class="detail-block detail-media" data-reveal>${item.media.map((m) => `<figure><img src="${esc(m.image)}" alt="${esc(m.alt || '')}" loading="lazy" decoding="async">${m.caption ? `<figcaption>${esc(m.caption)}</figcaption>` : ''}</figure>`).join('')}</div>` : ''}
      ${item.external_url ? `<div class="detail-block" data-reveal><h2 class="h3">${esc(t.work.links)}</h2><p>${extLink(l, item.external_url, item.external_url.replace(/^https?:\/\/(www\.)?|\/$/g, ''), 'link link--lg', item.slug === 'abexen' ? 'data-event="outbound_abexen"' : '')}</p></div>` : ''}
      <p class="mt-lg"><a class="link link--back" href="${u(l, 'work')}">${arrow}<span>${esc(t.cta.back_work)}</span></a></p>
    </div>
  </div>
</section>
${finalCta(l)}`;
      emit(u(l, p), layout({
        l, url: u(l, p), title: seoTitle(`${title} : ${(d.role || '').split(' · ')[0]}`.replace(/ : $/, ''), l),
        description: d.summary || t.work.seo_description, alternates: alts, section: 'work',
        jsonld: [breadcrumbLD(crumbs), {
          '@type': 'WebPage', url: SITE + u(l, p), name: title, description: d.summary || '', inLanguage: l,
          about: workLD(item, l),
          author: { '@id': `${SITE}/#person` },
          mentions: { '@type': 'Person', '@id': `${SITE}/#person`, name: 'Youssef El Ouardi', roleName: d.role || undefined },
        }], body,
      }), { alternates: alts });
    }
  }

  // INSIGHTS
  {
    const s = t.insights;
    const filters = [['all', s.filter_all], ['article', s.filter_articles], ['report', s.filter_reports], ['ebook', s.filter_ebooks]];
    const empties = { all: s.empty_all, article: s.empty_articles, report: s.empty_reports, ebook: s.empty_ebooks };
    const body = `
${pageHead(l, { labelText: s.kicker, title: s.title, intro: s.intro, crumbs: [crumbHome, [t.nav.insights, u(l, 'insights')]] })}
<div class="filter-bar">
  <div class="wrap">
    <div class="filters" role="group" aria-label="${esc(s.filter_label)}" data-filter-group="insights">
      ${filters.map(([k, lab], i) => `<button type="button" class="filter" aria-pressed="${i === 0}" data-filter="${k}">${esc(lab)} <span class="filter__count" dir="ltr">${k === 'all' ? pubs.length : pubs.filter((p) => p.type === k).length}</span></button>`).join('')}
    </div>
  </div>
</div>
<section class="section section--tight" aria-labelledby="pubs-title">
  <div class="wrap">
    <h2 class="sr-only" id="pubs-title">${esc(plain(s.title))}</h2>
    <ol class="pub-list" data-filter-target="insights">${pubs.map((p, i) => pubRow(p, l, i)).join('')}</ol>
    ${Object.entries(empties).map(([k, msg]) => `<p class="empty" data-empty="${k}" ${k === 'all' && !pubs.length ? '' : 'hidden'}>${esc(msg)}</p>`).join('')}
    <p class="sr-only" role="status" aria-live="polite" data-filter-status></p>
  </div>
</section>
${finalCta(l)}`;
    emit(u(l, 'insights'), layout({
      l, url: u(l, 'insights'), title: s.seo_title, description: s.seo_description, alternates: allLocales('insights'), section: 'insights',
      jsonld: [breadcrumbLD([crumbHome, [t.nav.insights, u(l, 'insights')]])], body,
    }), { alternates: allLocales('insights') });
  }

  // CONTACT
  {
    const c = t.contact;
    const opt = (arr, otherLast = true) => `<option value="">${esc(c.select)}</option>` + arr.map((x, i) => `<option value="${esc(x)}"${otherLast && i === arr.length - 1 ? ' data-other' : ''}>${esc(x)}</option>`).join('');
    const req = '<span class="req" aria-hidden="true">*</span>';
    const optional = `<span class="opt">(${esc(c.optional)})</span>`;
    const field = (id, lab, input, { required = false, hint = '', cls = '' } = {}) => `<div class="field ${cls}">
        <label for="${id}">${esc(lab)} ${required ? req : optional}</label>
        ${hint ? `<p class="hint" id="${id}-hint">${esc(hint)}</p>` : ''}
        ${input}
        <p class="field-error" id="${id}-error" hidden></p>
      </div>`;
    const body = `
${pageHead(l, { labelText: c.kicker, title: c.title, intro: c.lead, crumbs: [crumbHome, [t.nav.contact, u(l, 'contact')]] })}
<section class="section section--tight">
  <div class="wrap contact-grid">
    <aside class="contact-aside">
      <div class="contact-direct">
        <p class="label"><span>${esc(c.direct)}</span></p>
        <a class="contact-direct__mail" href="${MAILTO}" dir="ltr">${MAIL}</a>
        ${settings.socials.linkedin ? `<p>${extLink(l, settings.socials.linkedin, 'LinkedIn', 'link')}</p>` : ''}
      </div>
      <div class="notice" id="privacy-notice">
        <h2 class="notice__title">${esc(c.privacy_title)}</h2>
        <p>${esc(c.privacy_text)}</p>
        <p>${link(u(l, 'privacy'), c.privacy_link)}</p>
      </div>
    </aside>

    <div class="form-wrap">
      <form class="contact-form" ${ON_NETLIFY ? `name="contact" action="${u(l, 'contact')}" data-netlify="true" netlify-honeypot="website"` : 'action="/contact.php"'} method="post" novalidate data-contact-form
        data-msg-required="${esc(c.error_required)}" data-msg-email="${esc(c.error_email)}" data-msg-fields="${esc(c.error_fields)}"
        data-msg-generic="${esc(c.error_generic)}" data-msg-rate="${esc(c.error_rate)}" data-msg-sending="${esc(c.sending)}" data-msg-submit="${esc(c.submit)}">
        ${ON_NETLIFY ? '<input type="hidden" name="form-name" value="contact">' : ''}
        <input type="hidden" name="lang" value="${l}">
        <input type="hidden" name="ts" value="" data-ts>
        <input type="hidden" name="source" value="" data-source>
        <div class="hp" aria-hidden="true"><label for="website">Website</label><input type="text" id="website" name="website" tabindex="-1" autocomplete="off"></div>

        <fieldset class="modes">
          <legend>${esc(c.mode_legend)}</legend>
          <label class="mode"><input type="radio" name="type" value="business" checked><span class="mode__body"><span class="mode__title">${esc(c.mode_business)}</span><span class="mode__text">${esc(c.mode_business_text)}</span></span></label>
          <label class="mode"><input type="radio" name="type" value="partnership"><span class="mode__body"><span class="mode__title">${esc(c.mode_partnership)}</span><span class="mode__text">${esc(c.mode_partnership_text)}</span></span></label>
        </fieldset>

        <p class="required-note">${esc(c.required_note)}</p>
        <div class="form-error" role="alert" hidden data-form-error></div>

        <div class="fields">
          ${field('f-name', c.name, '<input id="f-name" name="name" type="text" autocomplete="name" required maxlength="120" aria-describedby="f-name-error">', { required: true })}
          ${field('f-email', c.email, '<input id="f-email" name="email" type="email" autocomplete="email" dir="ltr" required maxlength="190" aria-describedby="f-email-error">', { required: true })}
          <div class="field field--full">
            <label for="f-company"><span data-mode-text="business">${esc(c.company_business)}</span><span data-mode-text="partnership" hidden>${esc(c.company_partnership)}</span> ${req}</label>
            <input id="f-company" name="company" type="text" autocomplete="organization" required maxlength="160" aria-describedby="f-company-error">
            <p class="field-error" id="f-company-error" hidden></p>
          </div>
          ${field('f-role', c.role, '<input id="f-role" name="role" type="text" autocomplete="organization-title" maxlength="120">')}
          ${field('f-phone', c.phone, '<input id="f-phone" name="phone" type="tel" autocomplete="tel" dir="ltr" maxlength="40">')}
          ${field('f-sector', c.sector, `<select id="f-sector" name="sector" data-other-target="f-sector-other">${opt(c.sectors)}</select>`)}
          ${field('f-sector-other', c.sector_other, '<input id="f-sector-other" name="sector_other" type="text" maxlength="120">', { cls: 'field--other' })}
          <div class="field">
            <label for="f-need">${esc(c.need)} ${optional}</label>
            <select id="f-need" name="need" data-mode="business" data-other-target="f-need-other">${opt(c.needs_business)}</select>
            <select id="f-need-p" name="need" data-mode="partnership" data-other-target="f-need-other" aria-label="${esc(c.need)}" hidden disabled>${opt(c.needs_partnership)}</select>
          </div>
          ${field('f-need-other', c.need_other, '<input id="f-need-other" name="need_other" type="text" maxlength="120">', { cls: 'field--other' })}
          ${field('f-message', c.message, '<textarea id="f-message" name="message" rows="6" required minlength="10" maxlength="5000" aria-describedby="f-message-hint f-message-error"></textarea>', { required: true, hint: c.message_hint, cls: 'field--full' })}
          ${field('f-budget', c.budget, `<input id="f-budget" name="budget" type="text" inputmode="text" maxlength="80" placeholder="${esc(c.budget_placeholder || '')}">`)}
          ${field('f-deadline', c.deadline, `<select id="f-deadline" name="deadline">${opt(c.deadlines, false)}</select>`)}
        </div>

        <p class="privacy-mini">${esc(c.privacy_text.split('. ')[0])}. <a href="#privacy-notice">${esc(c.privacy_title)}</a></p>
        <label class="check"><input type="checkbox" name="marketing" value="yes"><span>${esc(c.marketing)}</span></label>

        <button class="btn btn--primary btn--lg" type="submit" data-submit><span class="btn__label">${esc(c.submit)}</span><span class="btn__icon">${arrow}</span></button>
      </form>

      <div class="form-success" hidden data-form-success tabindex="-1">
        <span class="form-success__icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg></span>
        <h2 class="h2">${esc(t.cta.sent)}</h2>
        <p class="lead">${esc(c.success_text)}</p>
        <p class="mt">${link(u(l, 'contact'), c.another)}</p>
      </div>
    </div>
  </div>
</section>`;
    emit(u(l, 'contact'), layout({
      l, url: u(l, 'contact'), title: c.seo_title, description: c.seo_description, alternates: allLocales('contact'), section: 'contact',
      jsonld: [{ '@type': 'ContactPage', url: SITE + u(l, 'contact'), about: { '@id': `${SITE}/#person` } }, breadcrumbLD([crumbHome, [t.nav.contact, u(l, 'contact')]])], body,
    }), { alternates: allLocales('contact') });
  }

  // PRIVACY
  {
    const p = t.privacy;
    const body = `
${pageHead(l, { labelText: t.footer.privacy, title: p.title, intro: p.updated, crumbs: [crumbHome, [t.footer.privacy, u(l, 'privacy')]] })}
<section class="section section--tight">
  <div class="wrap narrow prose">
    ${p.sections.map((s) => `<h2>${esc(s.title)}</h2><p>${esc(s.text)}</p>`).join('')}
    <h2 id="legal" class="legal-title">${esc(p.legal_title)}</h2>
    ${p.legal.map((s) => `<h3>${esc(s.title)}</h3><p>${esc(s.text)}</p>`).join('')}
  </div>
</section>`;
    emit(u(l, 'privacy'), layout({
      l, url: u(l, 'privacy'), title: p.seo_title, description: p.seo_description, alternates: allLocales('privacy'),
      jsonld: [breadcrumbLD([crumbHome, [t.footer.privacy, u(l, 'privacy')]])], body,
    }), { alternates: allLocales('privacy') });
  }

  // CREDITS (site design & development)
  if (settings.credit?.name && t.credits) {
    const c = t.credits, cr = settings.credit;
    const crumbs = [crumbHome, [t.nav.credits, u(l, 'credits')]];
    const rows = [
      [c.name_label, cr.url ? `<a href="${esc(cr.url)}" target="_blank" rel="noopener">${esc(cr.name)}</a>` : esc(cr.name)],
      [c.role_label, esc(c.role_value)],
      [c.scope_label, (c.scope || []).map(esc).join(' · ')],
    ].filter(([, v]) => v);
    const body = `
${pageHead(l, { labelText: t.nav.credits, title: c.title, intro: c.intro, crumbs })}
<section class="section section--tight">
  <div class="wrap narrow">
    <aside class="glance" aria-labelledby="credit-title" data-reveal>
      <h2 class="glance__title" id="credit-title">${esc(cr.name)}</h2>
      <p class="glance__summary">${esc(c.summary)}</p>
      <dl class="glance__list">${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join('')}</dl>
    </aside>
    ${cr.url ? `<p class="mt-lg">${btn(cr.url, c.cta, 'primary', 'target="_blank" rel="noopener"')}</p>` : ''}
  </div>
</section>`;
    emit(u(l, 'credits'), layout({
      l, url: u(l, 'credits'), title: c.seo_title, description: c.seo_description, alternates: allLocales('credits'), section: 'credits',
      jsonld: [{ '@type': 'WebPage', url: SITE + u(l, 'credits'), name: c.title, about: { '@type': 'Person', name: cr.name, ...(cr.url ? { url: cr.url } : {}) } }, breadcrumbLD(crumbs)], body,
    }), { alternates: allLocales('credits') });
  }
}

// ---------- publication detail pages (only in their own language) ----------
const readMinutes = (html) => Math.max(1, Math.round(html.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length / 220));
const minLabel = { fr: 'min de lecture', en: 'min read', ar: 'دقائق للقراءة' };

for (const a of articles) {
  const l = a.lang, t = T[l], p = `insights/articles/${a.slug}`;
  const switchTo = Object.fromEntries(LOCALES.filter((k) => k !== l).map((k) => [k, u(k, 'insights')]));
  const crumbs = [[t.nav.home, u(l)], [t.nav.insights, u(l, 'insights')], [a.title, u(l, p)]];
  const html = bodyHtml(a.body);
  const others = articles.filter((x) => x.slug !== a.slug && x.lang === l).slice(0, 3);
  const body = `
<div class="progress" aria-hidden="true"><span data-progress></span></div>
<article class="article">
  <header class="article-head">
    <div class="wrap">
      ${breadcrumb(l, crumbs)}
      <div class="article-head__inner">
        ${label(a.series || t.common.type_article, '', 'label--gold intro-1')}
        <h1 class="article-title intro-2">${esc(a.title)}</h1>
        <p class="article-lede intro-3">${esc(a.description)}</p>
        <p class="article-meta intro-4"><span>${esc(t.common.by)} ${esc(a.author)}</span><span><time datetime="${esc(a.date)}">${esc(fmtDate(l, a.date))}</time></span><span>${readMinutes(html)} ${minLabel[l]}</span></p>
      </div>
    </div>
  </header>
  ${a.cover ? `<figure class="wrap article-cover">${picture(esc(a.cover), `alt="${esc(a.cover_alt || '')}" decoding="async"`, '(max-width: 1320px) calc(100vw - 32px), 1220px')}</figure>` : ''}
  <div class="wrap article-layout">
    <aside class="article-side">
      ${a.tags?.length ? `<p class="article-side__title">${esc(t.common.tags)}</p><ul class="tags">${a.tags.map((x) => `<li class="tag">${esc(x)}</li>`).join('')}</ul>` : ''}
    </aside>
    <div class="prose article-body">${html}
      ${a.sources?.length ? `<h2>${esc(t.common.sources)}</h2><ul>${a.sources.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>` : ''}
      <aside class="article-cta">
        <p class="article-cta__title">${esc(t.insights.article_cta_title)}</p>
        <p>${esc(t.insights.article_cta_text)}</p>
        ${btn(u(l, 'contact') + '?type=business', t.cta.project, 'primary')}
      </aside>
    </div>
  </div>
  ${others.length ? `<section class="section section--canvas more" aria-labelledby="more-title"><div class="wrap">
    ${sectionHead(l, { idx: '', labelText: t.common.series_label, title: t.cta.all_insights, id: 'more-title', action: link(u(l, 'insights'), t.cta.back_insights) })}
    <ol class="pub-list">${others.map((x, i) => pubRow({ ...x, type: 'article', path: `insights/articles/${x.slug}`, summary: x.description }, l, i)).join('')}</ol>
  </div></section>` : ''}
</article>`;
  emit(u(l, p), layout({
    l, url: u(l, p), title: a.seo_title || seoTitle(a.title, l), description: a.description, alternates: { [l]: u(l, p) }, switchTo, section: 'insights', ogType: 'article', ogImage: a.cover || settings.portrait_home, bodyClass: 'page-article',
    jsonld: [{ '@type': 'BlogPosting', headline: a.title, description: a.description, datePublished: a.date, dateModified: a.updated || a.date, inLanguage: l,
      author: { '@id': `${SITE}/#person`, '@type': 'Person', name: 'Youssef El Ouardi', url: SITE + u(l, 'about') }, publisher: { '@id': `${SITE}/#person` },
      mainEntityOfPage: SITE + u(l, p), keywords: (a.tags || []).join(', '), image: SITE + (a.cover || OG_DEFAULT) }, breadcrumbLD(crumbs)],
    body,
  }), { alternates: { [l]: u(l, p) }, lastmod: a.updated || a.date });
}

const RL = {
  fr: { context: 'Contexte', method: 'Méthode', period: 'Période étudiée', takeaways: '3 enseignements', audience: 'Public', toc: 'Sommaire' },
  en: { context: 'Context', method: 'Method', period: 'Period studied', takeaways: '3 key takeaways', audience: 'Audience', toc: 'Contents' },
  ar: { context: 'السياق', method: 'المنهجية', period: 'الفترة المدروسة', takeaways: '3 خلاصات', audience: 'الجمهور', toc: 'الفهرس' },
};
for (const [kind, list, dir] of [['report', reports, 'reports'], ['ebook', ebooks, 'books']]) {
  for (const r of list) {
    const l = r.lang, t = T[l], p = `insights/${dir}/${r.slug}`, L = RL[l];
    const crumbs = [[t.nav.home, u(l)], [t.nav.insights, u(l, 'insights')], [r.title, u(l, p)]];
    const switchTo = Object.fromEntries(LOCALES.filter((k) => k !== l).map((k) => [k, u(k, 'insights')]));
    const blocks = kind === 'report'
      ? [[L.context, r.context], [L.method, r.method], [L.period, r.period]].filter(([, v]) => v).map(([k, v]) => `<h2>${esc(k)}</h2><p>${esc(v)}</p>`).join('') +
        (r.takeaways?.length ? `<h2>${L.takeaways}</h2><ol>${r.takeaways.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>` : '')
      : (r.audience ? `<h2>${L.audience}</h2><p>${esc(r.audience)}</p>` : '') + (r.toc?.length ? `<h2>${L.toc}</h2><ol>${r.toc.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>` : '');
    const body = `
<article class="article">
  <header class="article-head"><div class="wrap">
    ${breadcrumb(l, crumbs)}
    <div class="article-head__inner">
      ${label(typeLabel(l, kind), '', 'label--gold')}
      <h1 class="article-title">${esc(r.title)}</h1>
      <p class="article-lede">${esc(r.summary || r.abstract || '')}</p>
      <p class="article-meta"><span><time datetime="${esc(r.date)}">${esc(fmtDate(l, r.date))}</time></span>${r.edition || r.version ? `<span>${esc(r.edition || r.version)}</span>` : ''}</p>
      ${r.pdf ? `<p class="mt">${btn(r.pdf, t.cta.download, 'primary', `download data-event="file_download" data-label="${esc(r.slug)}"`)}</p>` : ''}
    </div>
  </div></header>
  ${r.cover ? `<figure class="wrap article-cover">${picture(esc(r.cover), `alt="${esc(r.cover_alt || '')}" decoding="async"`, '(max-width: 1320px) calc(100vw - 32px), 1220px')}</figure>` : ''}
  <div class="wrap article-layout"><aside class="article-side"></aside>
    <div class="prose article-body">${blocks}${r.body ? bodyHtml(r.body) : ''}
      ${r.sources?.length ? `<h2>${esc(t.common.sources)}</h2><ul>${r.sources.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>` : ''}
      ${r.pdf ? `<p>${btn(r.pdf, t.cta.download, 'primary', `download data-event="file_download" data-label="${esc(r.slug)}"`)}</p>` : ''}
      <aside class="article-cta">
        <p class="article-cta__title">${esc(t.insights.article_cta_title)}</p>
        <p>${esc(t.insights.article_cta_text)}</p>
        ${btn(u(l, 'contact') + '?type=business', t.cta.project, 'primary')}
      </aside>
      <p class="mt-lg"><a class="link link--back" href="${u(l, 'insights')}">${arrow}<span>${esc(t.cta.back_insights)}</span></a></p>
    </div>
  </div>
</article>`;
    emit(u(l, p), layout({
      l, url: u(l, p), title: r.seo_title || seoTitle(r.title, l), description: r.seo_description || r.summary || r.abstract || '', alternates: { [l]: u(l, p) }, switchTo, section: 'insights', ogType: 'article',
      jsonld: [{ '@type': kind === 'report' ? 'Report' : 'Book', name: r.title, datePublished: r.date, inLanguage: l, author: { '@id': `${SITE}/#person`, '@type': 'Person', name: 'Youssef El Ouardi' } }, breadcrumbLD(crumbs)],
      body,
    }), { alternates: { [l]: u(l, p) }, lastmod: r.date });
  }
}

// ---------- 404 & root ----------
{
  const l = 'fr', t = T[l];
  const body = `<section class="notfound"><div class="wrap">
    <p class="notfound__code" dir="ltr"><span class="line"><span>404</span></span></p>
    <h1 class="h1">${esc(t.notfound.title)}</h1>
    <p class="lead lead--muted">${esc(t.notfound.text)}</p>
    <div class="actions">${btn('/fr/', t.notfound.home, 'primary')}
      ${btn('/en/', T.en.notfound.home, 'ghost', 'lang="en"')}
      ${btn('/ar/', T.ar.notfound.home, 'ghost', 'lang="ar" dir="rtl"')}</div>
  </div></section>`;
  emit('/404.html', layout({ l, url: '/404.html', title: t.notfound.seo_title, description: t.notfound.text, body, noindex: true }), { indexable: false });
}

// ---------- write ----------
fs.mkdirSync(OUT, { recursive: true });
for (const entry of fs.readdirSync(OUT)) {
  // On Windows a file can be briefly locked (preview server, antivirus, a parallel build): skip it, it is overwritten below.
  try { fs.rmSync(path.join(OUT, entry), { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); }
  catch (e) { if (!['EPERM', 'EBUSY', 'ENOTEMPTY'].includes(e.code)) throw e; }
}
const write = (rel, content) => {
  const f = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  // HTML pages: any remaining plain-text email (e.g. privacy texts) is written as character references too
  fs.writeFileSync(f, /\.html$/.test(rel) ? rebase(content).split(settings.contact_email).join(MAIL) : content);
};
for (const pg of pages) write(pg.url.endsWith('.html') ? pg.url : pg.url + 'index.html', pg.html);

write('index.html', `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Youssef El Ouardi</title><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="canonical" href="${SITE}/fr/"><meta http-equiv="refresh" content="0; url=/fr/"></head><body><p><a href="/fr/">Youssef El Ouardi — Français</a> · <a href="/en/">English</a> · <a href="/ar/">العربية</a></p></body></html>`);

fs.cpSync(path.join(SRC, 'assets'), path.join(OUT, 'assets'), { recursive: true });
fs.cpSync(path.join(SRC, 'static'), OUT, { recursive: true });
fs.copyFileSync(path.join(SRC, 'assets/css/site.css'), path.join(OUT, `assets/css/site.${V.css}.css`));
fs.copyFileSync(path.join(SRC, 'assets/js/site.js'), path.join(OUT, `assets/js/site.${V.js}.js`));

// Automatic 301s when a slug is changed in the CMS (field "Anciens slugs")
const autoRedirects = [
  ...articles.flatMap((a) => (a.old_slugs || []).map((o) => ({ from: u(a.lang, `insights/articles/${o}`), to: u(a.lang, `insights/articles/${a.slug}`) }))),
  ...reports.flatMap((r) => (r.old_slugs || []).map((o) => ({ from: u(r.lang, `insights/reports/${o}`), to: u(r.lang, `insights/reports/${r.slug}`) }))),
  ...ebooks.flatMap((e) => (e.old_slugs || []).map((o) => ({ from: u(e.lang, `insights/books/${o}`), to: u(e.lang, `insights/books/${e.slug}`) }))),
  ...work.flatMap((w) => (w.old_slugs || []).flatMap((o) => LOCALES.filter((k) => w[k]).map((k) => ({ from: u(k, `work/${o}`), to: u(k, `work/${w.slug}`) })))),
].filter((r) => r.from !== r.to);
const allRedirects = [...redirects, ...autoRedirects];
const reEsc = (p) => p.replace(/^\//, '').replace(/\/$/, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Template has no leading dot on purpose: drag-and-drop uploads skip hidden files.
const htaccess = fs.readFileSync(path.join(SRC, 'htaccess.template'), 'utf8').replace('# {{REDIRECTS}}',
  allRedirects.map((r) => `RewriteRule ^${reEsc(r.from)}/?$ ${r.to} [R=301,L]`).join('\n'));
write('.htaccess', htaccess);
write('_redirects.json', JSON.stringify(allRedirects, null, 2));   // used by the local preview server

// Redirect pages for static hosts without server rules (GitHub Pages): /blog/x/ -> new URL
for (const r of allRedirects) {
  const rel = r.from.replace(/^\//, '').replace(/\/$/, '') + '/index.html';
  if (fs.existsSync(path.join(OUT, rel))) continue;
  write(rel, `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Redirection</title><meta name="robots" content="noindex"><link rel="canonical" href="${SITE + r.to}"><meta http-equiv="refresh" content="0; url=${r.to}"></head><body><p><a href="${r.to}">${esc(SITE + r.to)}</a></p></body></html>`);
}
write('.nojekyll', '');

// Netlify equivalents of .htaccess (ignored by Apache/Hostinger, used if the site is deployed on Netlify)
const netlifyHost = ON_NETLIFY && process.env.CONTEXT === 'production' && process.env.SITE_NAME ? `https://${process.env.SITE_NAME}.netlify.app` : '';
write('_redirects', [
  ...(netlifyHost ? [`${netlifyHost}/*  ${SITE}/:splat  301!`] : []),
  // "!" = forced: the redirect pages generated above for GitHub Pages would otherwise be served with a 200
  '/  /fr/  200!',
  ...allRedirects.map((r) => `${r.from}  ${r.to}  301!`),
  '/_redirects.json  /404.html  404!',
  '/contact.php  /404.html  404!',   // PHP is not executed on Netlify: the form uses Netlify Forms there
].join('\n') + '\n');
write('_headers', `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: SAMEORIGIN
  Permissions-Policy: camera=(), microphone=(), geolocation=()
${NOINDEX ? '  X-Robots-Tag: noindex, nofollow\n' : ''}/admin/*
  X-Robots-Tag: noindex, nofollow
  Cache-Control: no-store
/assets/*
  Cache-Control: public, max-age=31536000, immutable
/favicon.svg
  Cache-Control: public, max-age=604800
/favicon-48.png
  Cache-Control: public, max-age=604800
/apple-touch-icon.png
  Cache-Control: public, max-age=604800
`);

const indexable = pages.filter((p) => p.indexable !== false);
const today = new Date().toISOString().slice(0, 10);
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${indexable.map((p) => {
  const alts = p.alternates && Object.keys(p.alternates).length > 1
    ? Object.entries(p.alternates).map(([k, x]) => `    <xhtml:link rel="alternate" hreflang="${k}" href="${SITE + x}"/>`).join('\n') + (p.alternates.fr ? `\n    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE + p.alternates.fr}"/>` : '')
    : '';
  return `  <url>\n    <loc>${SITE + p.url}</loc>\n    <lastmod>${p.lastmod || today}</lastmod>${alts ? '\n' + alts : ''}\n  </url>`;
}).join('\n')}
</urlset>
`);

write('robots.txt', NOINDEX
  ? 'User-agent: *\nDisallow: /\n'
  : `# Moteurs de recherche classiques et moteurs de recherche IA : autorisés.
User-agent: *
Allow: /
Disallow: /admin/
Disallow: /contact.php

# Recherche IA (citations dans les réponses) — autorisé explicitement
User-agent: OAI-SearchBot
Allow: /
User-agent: ChatGPT-User
Allow: /
User-agent: Claude-SearchBot
Allow: /
User-agent: PerplexityBot
Allow: /

# Robots d'entraînement de modèles (distincts de la recherche).
# Politique éditoriale actuelle : autorisés. Pour les bloquer, remplacer "Allow: /" par "Disallow: /".
User-agent: GPTBot
Allow: /
User-agent: ClaudeBot
Allow: /
User-agent: Google-Extended
Allow: /
User-agent: CCBot
Allow: /

Sitemap: ${SITE}/sitemap.xml
`);

// llms.txt (https://llmstxt.org): plain-language map of the site for AI engines, generated from the content.
{
  const md = (s = '') => String(s).replace(/\s+/g, ' ').trim();
  const pageLinks = (l) => {
    const t = T[l];
    return [
      [t.nav.home, u(l), t.home.seo_description],
      [t.nav.about, u(l, 'about'), t.about.seo_description],
      [t.nav.work, u(l, 'work'), t.work.seo_description],
      [t.nav.insights, u(l, 'insights'), t.insights.seo_description],
      [t.nav.contact, u(l, 'contact'), t.contact.seo_description],
    ].map(([n, p, d]) => `- [${plain(n)}](${SITE + p}): ${md(d)}`).join('\n');
  };
  const fr = T.fr;
  const projects = workFor('fr').map((w) => `- [${workTitle(w, 'fr')}](${SITE + u('fr', 'work/' + w.slug)}): ${md(w.fr.role)}. ${md(w.fr.summary)}${w.external_url ? ` Site : ${w.external_url}` : ''}`).join('\n');
  const pubList = pubs.map((p) => `- [${md(p.title)}](${SITE + u(p.lang, p.path)}) (${typeLabel('fr', p.type)}, ${p.lang.toUpperCase()}, ${String(p.date).slice(0, 10)}): ${md(p.summary)}`).join('\n');
  write('llms.txt', `# Youssef El Ouardi

> ${md(fr.about.glance_summary)}

Site personnel officiel de Youssef El Ouardi (${settings.signature}), disponible en français, en anglais et en arabe. Ce site est distinct de celui de sa société ABEXEN (${settings.abexen_url}). Noms également utilisés : Youssef Elouardi, يوسف الوردي.

Faits clés :
- Rôle : ${settings.signature}
- Fondateur d’ABEXEN (Growth Engineering & transformation digitale)
- Basé au Maroc
- Expertises : ${T.fr.expertise_items.map((e) => e.title).join(', ')}
- Formation : ${fr.about.glance_background_value}

## Pages principales (français)

${pageLinks('fr')}

## Projets & réalisations

${projects}

## Analyses & publications

${pubList || '- Aucune publication pour le moment.'}

## English

${pageLinks('en')}

## العربية

${pageLinks('ar')}

## Profils et contact

${Object.entries(settings.socials).filter(([, v]) => v).map(([k, v]) => `- ${k[0].toUpperCase() + k.slice(1)} : ${v}`).join('\n')}
- ABEXEN : ${settings.abexen_url}
- Email : ${settings.contact_email}
- Formulaire : ${SITE + u('fr', 'contact')}
`);
}

const { buildCmsConfig } = await import('./cms-config.mjs');

// Demo admin: copy the PUBLIC content as seed files (drafts and internal notes are left out on purpose:
// the seed is readable by anyone who has the preview link).
const ADMIN_DEMO = settings.admin_mode === 'demo';
if (ADMIN_DEMO) {
  const seed = [];
  const add = (rel, data) => { write(`admin/seed/${rel}`, typeof data === 'string' ? data : JSON.stringify(data, null, 2)); seed.push(rel); };
  for (const dir of ['articles', 'reports', 'ebooks']) {
    const d = path.join(SRC, 'content', dir);
    if (!fs.existsSync(d)) continue;
    for (const f of fs.readdirSync(d).filter((x) => x.endsWith('.json'))) {
      const doc = JSON.parse(fs.readFileSync(path.join(d, f), 'utf8'));
      if (doc.status === 'published') add(`src/content/${dir}/${f}`, doc);
    }
  }
  const workPublic = readJSON('content/work.json');
  workPublic.items = workPublic.items.filter((w) => w.publish_state === 'published').map(({ permission, ...w }) => w);
  add('src/content/work.json', workPublic);
  const { analytics, ...settingsPublic } = settings;
  add('src/content/settings.json', { ...settingsPublic, analytics: { ga4_id: '', note: '' } });
  for (const f of ['tools.json', 'redirects.json', 'i18n/fr.json', 'i18n/en.json', 'i18n/ar.json']) add(`src/content/${f}`, readJSON(`content/${f}`));
  write('admin/seed/manifest.json', JSON.stringify({ files: seed }, null, 2));
}

write('admin/index.html', `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow"><title>Administration — Youssef El Ouardi</title>
<link rel="cms-config-url" type="text/yaml" href="/admin/config.yml">${ADMIN_DEMO ? '\n<link rel="cms-seed-url" href="/admin/seed/manifest.json">' : ''}</head>
<body>
<!-- Sveltia CMS (drop-in successor of Decap CMS): sign-in with a GitHub access token, no login server needed.
     Version pinned + integrity hash: the browser refuses any modified copy of this file. -->
<script src="https://unpkg.com/@sveltia/cms@0.265.0/dist/sveltia-cms.js" integrity="sha384-pAxZ5skYTSxZmzZ5V6CqOOcsZAfPLApew87SEqrTNYM1Ot5G/GjvGnSzJ6hUyp24" crossorigin="anonymous"></script>
</body></html>`);
write('admin/.htaccess', '<IfModule mod_headers.c>\nHeader set X-Robots-Tag "noindex, nofollow"\nHeader set Cache-Control "no-store"\n</IfModule>\n');
write('admin/config.yml', '# Généré par build.mjs (cms-config.mjs). Le JSON est du YAML valide.\n' + JSON.stringify(buildCmsConfig({ T, settings }), null, 2));

console.log(`Built ${pages.length} pages → dist/ ${NOINDEX ? '(noindex)' : ''}${PREVIEW ? ' (preview, drafts included)' : ''}`);
