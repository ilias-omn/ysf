// Static site generator for youssefelouardi.com
// Usage:  node build.mjs              -> production build in ./dist
//         node build.mjs --noindex    -> pre-production build (noindex everywhere, robots disallow)
//         node build.mjs --preview    -> includes drafts (always noindex) for private preview
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { marked } from 'marked';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(ROOT, 'src');
const OUT = path.join(ROOT, 'dist');
const PREVIEW = process.env.PREVIEW === '1' || process.argv.includes('--preview');
const NOINDEX = process.env.NOINDEX === '1' || process.argv.includes('--noindex') || PREVIEW;
const LOCALES = ['fr', 'en', 'ar'];
const LANG_SHORT = { fr: 'FR', en: 'EN', ar: 'AR' };

// ---------- data ----------
const readJSON = (p) => JSON.parse(fs.readFileSync(path.join(SRC, p), 'utf8'));
const settings = readJSON('content/settings.json');
const SITE = (process.env.SITE_URL || settings.site_url).replace(/\/$/, '');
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
  .filter((w) => isLive(w.publish_state))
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
  url: `${SITE}${u(l)}`, image: SITE + settings.portrait_home,
  jobTitle: settings.signature,
  worksFor: { '@type': 'Organization', '@id': `${SITE}/#abexen`, name: 'ABEXEN', url: settings.abexen_url },
  knowsAbout: T.en.expertise_items.map((e) => e.title),
  sameAs: Object.values(settings.socials).filter(Boolean),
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
    <a class="wordmark" href="${u(l)}" lang="en" dir="ltr">${esc(settings.header_label || settings.wordmark)}</a>
    <button class="menu-toggle" type="button" aria-expanded="false" aria-controls="site-nav" data-open="${esc(t.nav.menu)}" data-close="${esc(t.nav.close)}"><span class="menu-toggle__label">${esc(t.nav.menu)}</span><span class="menu-toggle__icon" aria-hidden="true"></span></button>
    <div class="nav-panel" id="site-nav">
      <nav aria-label="${esc(t.nav.primary_label)}">
        <ul class="nav-links">${item('home', '')}${item('about', 'about')}${item('work', 'work')}${item('insights', 'insights')}</ul>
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
  const nav = [['home', ''], ['about', 'about'], ['work', 'work'], ['insights', 'insights'], ['contact', 'contact']]
    .map(([k, p]) => `<li><a class="footer-link" href="${u(l, p)}">${roll(t.nav[k])}</a></li>`).join('');
  return `<footer class="site-footer">
  <div class="wrap">
    <div class="footer-grid">
      <div class="footer-brand">
        <p class="footer-signature" lang="en" dir="ltr">${esc(settings.signature)}</p>
        <p class="footer-positioning">${esc(t.footer.positioning)}</p>
        <p><a class="footer-mail" href="mailto:${esc(settings.contact_email)}" dir="ltr">${esc(settings.contact_email)}${arrow}</a></p>
      </div>
      <div><h2 class="footer-title">${esc(t.footer.nav_title)}</h2><ul class="footer-list">${nav}</ul></div>
      <div><h2 class="footer-title">${esc(t.footer.elsewhere_title)}</h2><ul class="footer-list">${social}</ul></div>
    </div>
    <p class="footer-giant" aria-hidden="true" lang="en" dir="ltr"><span>YOUSSEF</span><span>EL OUARDI</span></p>
    <div class="footer-bottom">
      <p>© <span data-year>${year}</span> Youssef El Ouardi. ${esc(t.footer.rights)}</p>
      <p class="footer-legal"><a class="footer-link" href="${u(l, 'privacy')}">${esc(t.footer.privacy)}</a><a class="footer-link" href="${u(l, 'privacy')}#legal">${esc(t.footer.legal)}</a><a class="footer-link back-top" href="#main">${esc(t.common.back_top)} <span aria-hidden="true">↑</span></a></p>
    </div>
  </div>
</footer>`;
}

function layout({ l, url, title, description, alternates = {}, switchTo, jsonld = [], body, section = '', ogType = 'website', ogImage = settings.portrait_home, noindex = false, bodyClass = '' }) {
  const t = T[l];
  const alt = Object.keys(alternates).length > 1
    ? Object.entries(alternates).map(([k, p]) => `<link rel="alternate" hreflang="${k}" href="${SITE + p}">`).join('\n  ') +
      (alternates.fr ? `\n  <link rel="alternate" hreflang="x-default" href="${SITE + alternates.fr}">` : '')
    : '';
  const sw = { ...Object.fromEntries(LOCALES.map((k) => [k, u(k)])), ...alternates, ...(switchTo || {}) };
  const ld = jsonld.length ? `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': jsonld }).replace(/</g, '\\u003c')}</script>` : '';
  const fonts = 'family=Inter:opsz,wght@14..32,300..800&family=Instrument+Serif:ital@0;1' + (l === 'ar' ? '&family=Noto+Sans+Arabic:wght@300..800' : '');
  return `<!doctype html>
<html lang="${t.meta.lang}" dir="${t.meta.dir}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(plain(title))}</title>
  <meta name="description" content="${esc(description)}">
  ${noindex || NOINDEX ? '<meta name="robots" content="noindex, nofollow">' : ''}
  <link rel="canonical" href="${SITE + url}">
  ${alt}
  <meta property="og:type" content="${ogType}">
  <meta property="og:site_name" content="Youssef El Ouardi">
  <meta property="og:title" content="${esc(plain(title))}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${SITE + url}">
  <meta property="og:image" content="${SITE + ogImage}">
  <meta property="og:locale" content="${t.meta.og_locale}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="theme-color" content="#101010">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?${fonts}&display=swap">
  <link rel="stylesheet" href="/assets/css/site.css?v=${V.css}">
  <script>document.documentElement.classList.add('js')</script>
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
<script src="/assets/js/site.js?v=${V.js}" defer></script>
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

function workCard(w, l, i, level = 3) {
  const d = w[l], c = T[l].common;
  return `<article class="work-card" data-reveal>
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
  ${p.cover ? `<img class="pub-row__thumb" src="${esc(p.cover)}" alt="${esc(p.cover_alt || '')}" loading="lazy" decoding="async">` : ''}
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
      <div class="reveal-img"><img src="${settings.portrait_home}" width="1122" height="1402" alt="${esc(h.hero.portrait_alt)}" fetchpriority="high" decoding="async" data-parallax="0.08"></div>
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
    <div class="work-grid">${selected.map((w, i) => workCard(w, l, i)).join('') || `<p class="empty">${esc(t.work.empty_selected)}</p>`}</div>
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
      jsonld: [person(l), { '@type': 'WebSite', '@id': `${SITE}/#website`, url: SITE + '/', name: 'Youssef El Ouardi', inLanguage: ['fr', 'en', 'ar'], publisher: { '@id': `${SITE}/#person` } },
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
      <figure class="about-hero__portrait"><div class="reveal-img"><img src="${settings.portrait_about}" width="1254" height="1254" alt="${esc(a.portrait_alt)}" fetchpriority="high" decoding="async" data-parallax="0.06"></div></figure>
    </div>
  </div>
</section>

<section class="section" aria-label="Bio">
  <div class="wrap"><div class="bio-wrap"><p class="statement statement--bio" data-words>${esc(a.bio)}</p></div></div>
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
      l, url: u(l, 'about'), title: a.seo_title, description: a.seo_description, alternates: allLocales('about'), section: 'about', ogImage: settings.portrait_about,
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
    ${list.length ? `<div class="work-grid">${list.map((x, j) => workCard(x, l, j)).join('')}</div>` : `<div class="empty" data-reveal><p>${esc(empty)}</p>${key === 'partnerships' ? `<div class="mt">${btn(u(l, 'contact') + '?type=partnership', t.cta.partnership, 'dark')}</div>` : ''}</div>`}
  </div>
</section>`;
}).join('')}
${finalCta(l)}`;
    emit(u(l, 'work'), layout({
      l, url: u(l, 'work'), title: w.seo_title, description: w.seo_description, alternates: allLocales('work'), section: 'work',
      jsonld: [breadcrumbLD([crumbHome, [t.nav.work, u(l, 'work')]])], body,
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
${pageHead(l, { labelText: item.anonymized ? t.common.anonymized : t.work['cat_' + item.category], title, intro: d.summary, crumbs })}
<section class="section">
  <div class="wrap detail-grid">
    <div class="facts-wrap" data-reveal>
      ${item.logo && !item.anonymized ? `<img class="detail-logo" src="${esc(item.logo)}" alt="${esc(item.name)}" loading="lazy">` : ''}
      <dl class="facts">${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
    </div>
    <div class="detail-main">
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
        l, url: u(l, p), title: `${title} | Youssef El Ouardi`, description: d.summary || t.work.seo_description, alternates: alts, section: 'work',
        jsonld: [breadcrumbLD(crumbs)], body,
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
        <a class="contact-direct__mail" href="mailto:${esc(settings.contact_email)}" dir="ltr">${esc(settings.contact_email)}</a>
        ${settings.socials.linkedin ? `<p>${extLink(l, settings.socials.linkedin, 'LinkedIn', 'link')}</p>` : ''}
      </div>
      <div class="notice" id="privacy-notice">
        <h2 class="notice__title">${esc(c.privacy_title)}</h2>
        <p>${esc(c.privacy_text)}</p>
        <p>${link(u(l, 'privacy'), c.privacy_link)}</p>
      </div>
    </aside>

    <div class="form-wrap">
      <form class="contact-form" action="/contact.php" method="post" novalidate data-contact-form
        data-msg-required="${esc(c.error_required)}" data-msg-email="${esc(c.error_email)}" data-msg-fields="${esc(c.error_fields)}"
        data-msg-generic="${esc(c.error_generic)}" data-msg-rate="${esc(c.error_rate)}" data-msg-sending="${esc(c.sending)}" data-msg-submit="${esc(c.submit)}">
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
          ${field('f-budget', c.budget, `<select id="f-budget" name="budget">${opt(c.budgets, false)}</select>`)}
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
  ${a.cover ? `<figure class="wrap article-cover"><img src="${esc(a.cover)}" alt="${esc(a.cover_alt || '')}"></figure>` : ''}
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
    l, url: u(l, p), title: a.seo_title || `${a.title} | Youssef El Ouardi`, description: a.description, alternates: { [l]: u(l, p) }, switchTo, section: 'insights', ogType: 'article', ogImage: a.cover || settings.portrait_home, bodyClass: 'page-article',
    jsonld: [{ '@type': 'BlogPosting', headline: a.title, description: a.description, datePublished: a.date, dateModified: a.updated || a.date, inLanguage: l,
      author: { '@id': `${SITE}/#person`, '@type': 'Person', name: 'Youssef El Ouardi', url: SITE + u(l, 'about') }, publisher: { '@id': `${SITE}/#person` },
      mainEntityOfPage: SITE + u(l, p), keywords: (a.tags || []).join(', '), ...(a.cover ? { image: SITE + a.cover } : {}) }, breadcrumbLD(crumbs)],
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
  ${r.cover ? `<figure class="wrap article-cover"><img src="${esc(r.cover)}" alt="${esc(r.cover_alt || '')}"></figure>` : ''}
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
      l, url: u(l, p), title: r.seo_title || `${r.title} | Youssef El Ouardi`, description: r.seo_description || r.summary || r.abstract || '', alternates: { [l]: u(l, p) }, switchTo, section: 'insights', ogType: 'article',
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
for (const entry of fs.readdirSync(OUT)) fs.rmSync(path.join(OUT, entry), { recursive: true, force: true, maxRetries: 3 });
const write = (rel, content) => { const f = path.join(OUT, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, content); };
for (const pg of pages) write(pg.url.endsWith('.html') ? pg.url : pg.url + 'index.html', pg.html);

write('index.html', `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Youssef El Ouardi</title><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="canonical" href="${SITE}/fr/"><meta http-equiv="refresh" content="0; url=/fr/"></head><body><p><a href="/fr/">Youssef El Ouardi — Français</a> · <a href="/en/">English</a> · <a href="/ar/">العربية</a></p></body></html>`);

fs.cpSync(path.join(SRC, 'assets'), path.join(OUT, 'assets'), { recursive: true });
fs.cpSync(path.join(SRC, 'static'), OUT, { recursive: true });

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

// Netlify equivalents of .htaccess (ignored by Apache/Hostinger, used if the site is deployed on Netlify)
write('_redirects', [
  '/  /fr/  301',
  ...allRedirects.map((r) => `${r.from}  ${r.to}  301`),
  '/_redirects.json  /404.html  404!',
  '/contact.php  /404.html  404!',   // PHP is not executed on Netlify: the form shows its error state + direct email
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

const { buildCmsConfig } = await import('./cms-config.mjs');
write('admin/index.html', `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow"><title>Administration — Youssef El Ouardi</title>
<link rel="cms-config-url" type="text/yaml" href="/admin/config.yml"></head>
<body><script src="https://unpkg.com/decap-cms@3.17.2/dist/decap-cms.js"></script></body></html>`);
write('admin/.htaccess', '<IfModule mod_headers.c>\nHeader set X-Robots-Tag "noindex, nofollow"\nHeader set Cache-Control "no-store"\n</IfModule>\n');
write('admin/config.yml', '# Généré par build.mjs (cms-config.mjs). Le JSON est du YAML valide.\n' + JSON.stringify(buildCmsConfig({ T, settings }), null, 2));

console.log(`Built ${pages.length} pages → dist/ ${NOINDEX ? '(noindex)' : ''}${PREVIEW ? ' (preview, drafts included)' : ''}`);
