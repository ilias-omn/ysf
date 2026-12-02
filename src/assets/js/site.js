/* Youssef El Ouardi — interactions (progressive enhancement; the site works without JS) */
(() => {
  'use strict';
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rtl = document.documentElement.dir === 'rtl';

  // ---------- Analytics hook: events only, never personal data ----------
  const track = (name, params = {}) => {
    try {
      if (typeof window.gtag === 'function') window.gtag('event', name, params);
      else if (Array.isArray(window.dataLayer)) window.dataLayer.push({ event: name, ...params });
    } catch (e) { /* ignore */ }
  };
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-event]');
    if (a) track(a.dataset.event, { label: a.dataset.label || a.hostname || '' });
    // Business / partnership CTA clicks (links to the contact page with ?type=…)
    const cta = e.target.closest('a[href*="contact/?type="]');
    if (cta) track('cta_click', { cta_type: new URL(cta.href, location.href).searchParams.get('type') || '' });
  });

  $$('[data-year]').forEach((n) => { n.textContent = String(new Date().getFullYear()); });

  // ---------- GA4 only after explicit consent (rendered only when an ID is set in the CMS) ----------
  const consent = $('[data-consent]');
  if (consent) {
    const KEY = 'yeo-consent';
    const read = () => { try { return localStorage.getItem(KEY); } catch (e) { return null; } };
    const save = (v) => { try { localStorage.setItem(KEY, v); } catch (e) { /* ignore */ } };
    const loadGA = () => {
      const id = consent.dataset.ga;
      if (!/^G-[A-Z0-9]+$/.test(id) || window.gtag) return;
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag('js', new Date());
      // no ads features, no personal data; page_location without query string
      window.gtag('config', id, { allow_google_signals: false, allow_ad_personalization_signals: false, page_location: location.origin + location.pathname });
      const sc = document.createElement('script');
      sc.async = true;
      sc.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(id);
      document.head.appendChild(sc);
    };
    const choice = read();
    if (choice === 'granted') loadGA();
    else if (!choice) consent.hidden = false;
    consent.addEventListener('click', (e) => {
      const b = e.target.closest('[data-consent-choice]');
      if (!b) return;
      save(b.dataset.consentChoice);
      consent.hidden = true;
      if (b.dataset.consentChoice === 'granted') loadGA();
    });
  }

  // ---------- Header: hide on scroll down, show on scroll up ----------
  const header = $('[data-header]');
  const toggle = $('.menu-toggle');
  const panel = $('#site-nav');
  let lastY = window.scrollY;

  // ---------- Scroll-driven effects (one rAF loop) ----------
  const parallax = reduce ? [] : $$('[data-parallax]');
  const words = $$('[data-words]');
  const progress = $('[data-progress]');
  const article = $('.article-body');

  // split statements into words
  words.forEach((el) => {
    if (reduce) return;
    const text = el.textContent;
    el.setAttribute('aria-label', text);
    el.innerHTML = text.split(/(\s+)/).map((w) => (/^\s+$/.test(w) ? w : `<span class="w" aria-hidden="true">${w}</span>`)).join('');
    el.classList.add('is-split');
  });

  let ticking = false;
  const onScroll = () => {
    const y = window.scrollY;
    const vh = window.innerHeight;

    if (header && !document.body.classList.contains('menu-open')) {
      const down = y > lastY;
      const hide = down && y > 320;
      header.classList.toggle('is-hidden', hide);
      document.body.classList.toggle('header-hidden', hide);
      header.classList.toggle('is-scrolled', y > 8);
    }
    lastY = y;

    parallax.forEach((img) => {
      const wrap = img.closest('.reveal-img') || img.parentElement;
      const box = wrap.parentElement.getBoundingClientRect();
      if (box.bottom < 0 || box.top > vh) return;
      const speed = parseFloat(img.dataset.parallax) || 0.08;
      const offset = (box.top + box.height / 2 - vh / 2) * -speed;
      wrap.style.setProperty('--py', `${offset.toFixed(1)}px`);
    });

    words.forEach((el) => {
      if (!el.classList.contains('is-split')) return;
      const r = el.getBoundingClientRect();
      // progress 0 when top reaches 85% of viewport, 1 when bottom reaches 45%
      const start = vh * 0.85, end = vh * 0.45;
      const p = Math.min(1, Math.max(0, (start - r.top) / (start - end + r.height)));
      const spans = el.querySelectorAll('.w');
      const n = Math.round(p * spans.length);
      spans.forEach((s, i) => s.classList.toggle('is-on', i < n));
    });

    if (progress && article) {
      const r = article.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (vh * 0.3 - r.top) / (r.height - vh * 0.4)));
      progress.style.setProperty('--p', p.toFixed(4));
    }
    ticking = false;
  };
  window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  onScroll();

  // ---------- Mobile menu ----------
  if (toggle && panel) {
    const lbl = $('.menu-toggle__label', toggle);
    const setOpen = (open) => {
      toggle.setAttribute('aria-expanded', String(open));
      panel.classList.toggle('is-open', open);
      document.body.classList.toggle('menu-open', open);
      if (lbl) lbl.textContent = open ? toggle.dataset.close : toggle.dataset.open;
      if (open) { header.classList.remove('is-hidden'); setTimeout(() => { const first = $('a', panel); first && first.focus({ preventScroll: true }); }, 300); }
    };
    toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
    panel.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') { setOpen(false); toggle.focus(); }
    });
    window.matchMedia('(min-width: 1101px)').addEventListener('change', (m) => { if (m.matches) setOpen(false); });
  }

  // ---------- Reveal on scroll (staggered within a group) ----------
  const reveals = $$('[data-reveal]');
  if (!reduce && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.05 });
    reveals.forEach((el) => {
      const sibs = el.parentElement ? $$(':scope > [data-reveal]', el.parentElement) : [];
      const idx = sibs.indexOf(el);
      if (idx > 0) el.style.setProperty('--d', `${Math.min(idx, 6) * 90}ms`);
      io.observe(el);
    });
  } else {
    reveals.forEach((el) => el.classList.add('is-in'));
  }

  // ---------- Filters ----------
  $$('[data-filter-group]').forEach((group) => {
    const kind = group.dataset.filterGroup;
    const buttons = $$('[data-filter]', group);
    const apply = (value) => {
      buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.filter === value)));
      if (kind === 'work') {
        $$('[data-cat]').forEach((s) => { s.hidden = value !== 'all' && s.dataset.cat !== value; });
      } else {
        const items = $$('[data-filter-target] [data-type]');
        let shown = 0;
        items.forEach((c) => {
          const ok = value === 'all' || c.dataset.type === value;
          c.hidden = !ok;
          if (ok) { shown++; c.classList.add('is-in'); }
        });
        $$('[data-empty]').forEach((p) => { p.hidden = !(shown === 0 && p.dataset.empty === value); });
        const status = $('[data-filter-status]');
        if (status) status.textContent = String(shown);
      }
      onScroll();
    };
    buttons.forEach((b) => b.addEventListener('click', () => apply(b.dataset.filter)));
  });

  // ---------- Contact form ----------
  const form = $('[data-contact-form]');
  if (form) {
    const params = new URLSearchParams(location.search);
    const success = $('[data-form-success]');
    const formError = $('[data-form-error]');
    const submit = $('[data-submit]', form);
    const ts = $('[data-ts]', form);
    if (ts) ts.value = String(Date.now());

    // Lead source (Leads collection §09): previous page on this site, or external referrer host, or "direct".
    // Only paths / hostnames — never query strings that could contain personal data.
    const src = $('[data-source]', form);
    if (src) {
      let value = 'direct';
      try {
        if (document.referrer) {
          const ref = new URL(document.referrer);
          value = ref.host === location.host ? ref.pathname : ref.host;
        }
      } catch (e) { /* ignore */ }
      const cta = params.get('type');
      src.value = value + (cta ? ` (type=${cta === 'partnership' ? 'partnership' : 'business'})` : '');
    }

    const showSuccess = () => { form.hidden = true; success.hidden = false; success.focus(); };
    if (params.get('sent') === '1') showSuccess();
    if (params.get('error')) { formError.textContent = form.dataset.msgGeneric; formError.hidden = false; }
    if (params.has('sent') || params.has('error')) {
      params.delete('sent'); params.delete('error');
      history.replaceState(null, '', location.pathname + (params.toString() ? '?' + params : '') + location.hash);
    }

    const syncOther = () => {
      $$('select[data-other-target]', form).forEach((s) => {
        if (s.disabled) return;
        const target = document.getElementById(s.dataset.otherTarget);
        if (!target) return;
        const on = !!(s.selectedOptions[0] && s.selectedOptions[0].hasAttribute('data-other'));
        target.closest('.field').classList.toggle('is-visible', on);
        if (!on) target.value = '';
      });
    };
    const setMode = (mode) => {
      $$('[data-mode-text]', form).forEach((n) => { n.hidden = n.dataset.modeText !== mode; });
      $$('select[data-mode]', form).forEach((s) => {
        const on = s.dataset.mode === mode;
        s.hidden = !on; s.disabled = !on;
        s.id = on ? 'f-need' : 'f-need-' + s.dataset.mode;
      });
      syncOther();
    };
    const radios = $$('input[name="type"]', form);
    const initial = params.get('type') === 'partnership' ? 'partnership' : 'business';
    radios.forEach((r) => { r.checked = r.value === initial; r.addEventListener('change', () => setMode(r.value)); });
    form.addEventListener('change', (e) => { if (e.target.matches('select[data-other-target]')) syncOther(); });
    setMode(initial);

    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    const setError = (input, msg) => {
      const err = document.getElementById(input.id + '-error');
      input.setAttribute('aria-invalid', msg ? 'true' : 'false');
      if (err) { err.textContent = msg || ''; err.hidden = !msg; }
    };
    const validate = () => {
      let first = null;
      $$('[required]', form).forEach((input) => {
        let msg = '';
        const v = input.value.trim();
        if (!v) msg = form.dataset.msgRequired;
        else if (input.type === 'email' && !emailRe.test(v)) msg = form.dataset.msgEmail;
        else if (input.minLength > 0 && v.length < input.minLength) msg = form.dataset.msgRequired;
        setError(input, msg);
        if (msg && !first) first = input;
      });
      return first;
    };
    $$('[required]', form).forEach((i) => i.addEventListener('blur', () => { if (i.getAttribute('aria-invalid') === 'true') validate(); }));

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      formError.hidden = true;
      const first = validate();
      if (first) { formError.textContent = form.dataset.msgFields; formError.hidden = false; first.focus(); return; }
      const lab = $('.btn__label', submit);
      submit.disabled = true;
      submit.setAttribute('aria-busy', 'true');
      lab.textContent = form.dataset.msgSending;
      try {
        // Netlify Forms (site hosted on Netlify) expects url-encoded data and answers 200; contact.php (Hostinger) answers JSON.
        const netlify = form.hasAttribute('data-netlify') || !!form.elements['form-name'];
        const res = netlify
          ? await fetch(form.getAttribute('action'), { method: 'POST', body: new URLSearchParams(new FormData(form)), credentials: 'same-origin' })
          : await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' }, credentials: 'same-origin' });
        const data = netlify ? { ok: res.ok } : await res.json().catch(() => ({}));
        if (res.ok && data.ok) {
          const type = (radios.find((r) => r.checked) || {}).value;
          // Fired once, only after a confirmed success, with no personal data (audit T14)
          track('generate_lead', { form_type: type });
          if (type === 'partnership') track('partner_lead');
          showSuccess();
          window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
        } else if (data.errors) {
          let focus = null;
          Object.keys(data.errors).forEach((name) => {
            const input = form.elements[name];
            if (input && input.id) { setError(input, form.dataset.msgRequired); focus = focus || input; }
          });
          formError.textContent = form.dataset.msgFields;
          formError.hidden = false;
          if (focus) focus.focus();
        } else {
          formError.textContent = res.status === 429 ? form.dataset.msgRate : form.dataset.msgGeneric;
          formError.hidden = false;
          formError.setAttribute('tabindex', '-1');
          formError.focus();
        }
      } catch (err) {
        formError.textContent = form.dataset.msgGeneric;
        formError.hidden = false;
      } finally {
        submit.disabled = false;
        submit.removeAttribute('aria-busy');
        lab.textContent = form.dataset.msgSubmit;
      }
    });
  }

  void rtl;
})();
