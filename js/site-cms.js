/* Shared site content and preview-only banner. Formatted prose is rendered through the shared allowlist. */
(() => {
  'use strict';
  const page = document.body.dataset.cmsPage;
  const pages = { home: '/', about: '/about.html', portfolio: '/portfolio/', skills: '/skills.html', contact: '/contact.html' };
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const str = v => typeof v === 'string' ? v : '';
  const hasText = v => typeof v === 'string';
  const set = (node, value) => { if (node && hasText(value)) node.textContent = value; };
  const rich = (node, value) => window.ShannonRichText.render(node, value);
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (hasText(text)) n.textContent = text;
    return n;
  };
  const objects = value => Array.isArray(value) ? value.filter(v => v && typeof v === 'object' && !Array.isArray(v)) : [];
  const strings = value => Array.isArray(value) ? value.filter(v => typeof v === 'string' && v.trim()) : [];
  const isPreview = location.hostname === 'preview.shannonyardley.com';
  if (isPreview && window.parent === window) {
    document.body.classList.add('preview-site');
    const banner = el('aside', 'preview-banner');
    banner.setAttribute('aria-label', 'Website preview environment');
    const msg = el('div', 'preview-banner-text');
    msg.append(el('strong', '', 'PREVIEW WEBSITE'), el('span', '', 'Saved changes are not live yet.'));
    const link = el('a', '', 'Open CMS ↗');
    link.href = 'https://app.pagescms.org/'; link.target = '_blank'; link.rel = 'noopener noreferrer';
    const design = el('a', '', 'Design Editor ↗');
    design.href = '/design-editor/'; design.target = '_blank'; design.rel = 'noopener noreferrer';
    const iconPicker = el('a', '', 'Icon Picker ↗');
    iconPicker.href = '/design-editor/icons.php'; iconPicker.target = '_blank'; iconPicker.rel = 'noopener noreferrer';
    const publish = el('a', '', 'Publish ↗');
    publish.href = '/publish/'; publish.target = '_blank'; publish.rel = 'noopener noreferrer';
    banner.append(msg, link, design, iconPicker, publish); document.body.prepend(banner);
    const update = () => document.documentElement.style.setProperty('--preview-banner-height', `${banner.getBoundingClientRect().height}px`);
    update();
    if ('ResizeObserver' in window) new ResizeObserver(update).observe(banner);
    window.addEventListener('resize', update, { passive: true });
    // Defense in depth for HTML. Cloudflare still supplies response headers and authentication.
    const robots = $('meta[name="robots"]') || document.head.appendChild(el('meta'));
    robots.name = 'robots'; robots.content = 'noindex, nofollow';
  }
  function localImage(value) {
    const path = str(value);
    if (!path.startsWith('/assets/images/') || /[\\\x00-\x1f]/.test(path)) return '';
    try {
      const url = new URL(path, location.origin);
      const decoded = decodeURIComponent(url.pathname);
      if (url.origin !== location.origin || url.search || url.hash || !decoded.startsWith('/assets/images/') || decoded.split('/').some(p => p === '.' || p === '..') || /[\\\x00-\x1f]/.test(decoded) || !/\.(jpg|jpeg|png|webp|gif|avif)$/i.test(decoded)) return '';
      return url.pathname;
    } catch { return ''; }
  }
  function linkURL(value, allowContact = false) {
    try {
      const url = new URL(str(value));
      if (['http:', 'https:'].includes(url.protocol) && !url.username && !url.password) return url.href;
      if (allowContact && ['mailto:', 'tel:'].includes(url.protocol) && !/[\r\n]/.test(value)) return url.href;
    } catch { /* invalid URL */ }
    return '';
  }
  const normalizePath = path => path.replace(/\/index\.html$/, '/');
  function pageKey(link) {
    try {
      const url = new URL(link.href);
      if (url.origin !== location.origin) return '';
      return Object.keys(pages).find(k => pages[k] === normalizePath(url.pathname)) || '';
    } catch { return ''; }
  }
  // Fix the active nav state for both / and /portfolio/ as well as explicit index.html URLs.
  $$('.nav-links a').forEach(link => {
    const active = pageKey(link) === page;
    link.classList.toggle('active', active);
    if (active) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current');
  });
  function applyHeaderBranding(data) {
    const brand = $('.nav-logo');
    if (!brand) return;
    const name = str(data.name).trim() || brand.textContent.trim() || 'Shannon Yardley';
    const options = data.header_branding || {};
    const image = localImage(options.image);
    const layout = ['text','logo','left','right','above','below'].includes(options.layout) ? options.layout : 'left';
    const size = ['small','medium','large'].includes(options.size) ? options.size : 'medium';
    if (!image || layout === 'text') return;
    brand.classList.add('cms-brand');
    brand.dataset.brandLayout = layout;
    brand.dataset.brandSize = size;
    const logo = el('img', 'cms-header-logo');
    logo.alt = ''; // The link's accessible name is supplied by the site name, not a duplicate image label.
    logo.decoding = 'async';
    const title = el('span', 'cms-brand-name', name);
    brand.setAttribute('aria-label', `${name} — Home`);
    logo.addEventListener('error', () => {
      brand.classList.remove('cms-brand');
      delete brand.dataset.brandLayout; delete brand.dataset.brandSize;
      brand.replaceChildren(name); brand.removeAttribute('aria-label');
    }, {once: true});
    brand.replaceChildren(logo, title);
    logo.src = image;
  }
  function applySettings(data) {
    ['.nav-logo', '.footer-brand', '.hero-content h1', '.about-text .section-title'].forEach(sel => set($(sel), data.name));
    applyHeaderBranding(data);
    ['.footer-tagline', '.hero-content .tagline'].forEach(sel => set($(sel), data.professional_title));
    const footer = $('.footer-copy');
    if (footer && hasText(data.copyright_owner)) {
      const year = $('#year') || el('span'); year.id = 'year'; year.textContent = new Date().getFullYear();
      footer.replaceChildren('© ', year, ` ${data.copyright_owner}. ${str(data.copyright_notice)}`.trimEnd());
    }
    if (data.navigation && typeof data.navigation === 'object') {
      $$('.nav-links a, .footer-links a, .breadcrumb a').forEach(link => set(link, data.navigation[pageKey(link)]));
      const crumb = $('.breadcrumb');
      if (crumb && hasText(data.navigation[page])) {
        const home = $('a', crumb);
        if (home) crumb.replaceChildren(home, ` / ${data.navigation[page]}`);
      }
    }
  }
  function cta(node, data) {
    if (!node) return;
    if (hasText(data.button_label)) {
      const arrow = el('span', 'arrow', '→'); node.replaceChildren(data.button_label + ' ', arrow);
    }
    if (Object.hasOwn(pages, data.button_page)) node.href = pages[data.button_page];
  }
  function header(data) {
    set($('.page-header h1'), data.heading); rich($('.page-header p:not(.breadcrumb)'), data.intro);
  }
  function home(data) {
    rich($('.hero-content .description'), data.intro);
    const bg = $('.hero-bg'), image = localImage(data.hero_image);
    if (bg && image) bg.style.backgroundImage = `url(${JSON.stringify(image)})`;
    if (bg && hasText(data.hero_alt)) {
      if (data.hero_alt.trim()) {
        bg.setAttribute('role', 'img'); bg.setAttribute('aria-label', data.hero_alt); bg.removeAttribute('aria-hidden');
      } else {
        bg.removeAttribute('role'); bg.removeAttribute('aria-label'); bg.setAttribute('aria-hidden', 'true');
      }
    }
    cta($('.hero-content .btn'), data);
    const foreground = data.hero_foreground || {};
    const foregroundPath = localImage(foreground.image);
    const hero = $('.hero'), content = $('.hero-content');
    if (hero && content && foregroundPath) {
      const layout = el('div', 'cms-hero-layout');
      layout.dataset.position = foreground.position === 'left' ? 'left' : 'right';
      layout.dataset.mobilePosition = foreground.mobile_position === 'below' ? 'below' : 'above';
      layout.dataset.imageSize = ['small','medium','large'].includes(foreground.size) ? foreground.size : 'medium';
      const figure = el('div', 'cms-hero-figure'), photo = el('img', 'cms-hero-photo');
      photo.alt = str(foreground.alt); photo.decoding = 'async';
      // On failure, restore the original single-column content rather than showing a broken image.
      photo.addEventListener('error', () => { if (layout.isConnected) layout.replaceWith(content); }, {once:true});
      content.before(layout); figure.append(photo); layout.append(content, figure); photo.src = foregroundPath;
    }
  }
  function about(data) {
    header(data); set($('.about-text .section-label'), data.section_label); rich($('.about-text .highlight'), data.highlight);
    const photo = $('.about-photo'), image = localImage(data.photo);
    if (photo && image) photo.src = image;
    if (photo && hasText(data.photo_alt)) photo.alt = data.photo_alt;
    const body = $('.about-text'), buttonWrap = $('.about-text .mt-40');
    if (body && buttonWrap && Array.isArray(data.biography)) {
      $$('.about-text > p:not(.section-label):not(.highlight)').forEach(n => n.remove());
      const fragment = document.createDocumentFragment();
      strings(data.biography).forEach(value => fragment.append(rich(el('div', 'cms-paragraph'), value)));
      body.insertBefore(fragment, buttonWrap);
    }
    cta($('.about-text .btn'), data);
  }
  // Existing emoji values are translated on display, so no content migration can overwrite edits.
  const legacyIcons = {'✍️':'pencil-square','📢':'megaphone','📱':'phone','🎯':'bullseye','🖥️':'microsoft','🤝':'people','🎨':'palette','📸':'camera','🎓':'mortarboard','✉️':'envelope','💼':'linkedin'};
  const iconDefault = {skills:'star', education:'mortarboard', links:'link-45deg'};
  const iconName = (value, group) => {
    const v = str(value).trim(); if (!v) return '';
    return legacyIcons[v] || legacyIcons[v + '\uFE0F'] || (/^(?:bi-)?[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v) && v.length <= 80 ? v.replace(/^bi-/, '') : iconDefault[group]);
  };
  const linear = n => { const x = n / 255; return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; };
  const luminance = rgb => .2126*linear(rgb[0]) + .7152*linear(rgb[1]) + .0722*linear(rgb[2]);
  function updateIconContrast() {
    $$('.cms-bi-badge').forEach(n => {
      // Badge backgrounds are opaque theme primary colors. Browser resolves CSS variables.
      const rgb = getComputedStyle(n).backgroundColor.match(/[\d.]+/g)?.map(Number);
      if (!rgb || rgb.length < 3) return;
      const l = luminance(rgb), black = (l + .05)/.05, white = 1.05/(l+.05);
      const tone = n.dataset.iconTone;
      const light = tone === 'light' && white >= 4.5 ? true : tone === 'dark' && black >= 4.5 ? false : white > black;
      n.style.color = light ? '#FFFFFF' : '#000000';
    });
  }
  function icon(item, group, cls = 'skill-card-icon') {
    const name = iconName(item.icon, group); if (!name) return null;
    const n = el('div', cls + ' cms-bi-badge'); n.setAttribute('aria-hidden', 'true');
    n.dataset.iconTone = ['auto','light','dark'].includes(item.icon_tone) ? item.icon_tone : 'auto';
    const glyph = el('i', 'bi bi-' + name); n.append(glyph); return n;
  }
  if (['skills','contact'].includes(page)) {
    const sheet = document.createElement('link'); sheet.rel = 'stylesheet';
    sheet.href = 'https://cdn.jsdelivr.net/npm/bootstrap-icons@1.13.1/font/bootstrap-icons.min.css';
    document.head.append(sheet);
    // Recalculate during live design preview, including after changes to the page palette.
    new MutationObserver(updateIconContrast).observe(document.documentElement, {attributes:true,attributeFilter:['style','data-design-ready']});
  }
  function skills(data) {
    header(data); set($('.section:not(.section-alt) .section-label'), data.section_label); set($('.section:not(.section-alt) .section-title'), data.section_heading);
    const grid = $('.skills-grid');
    if (grid && Array.isArray(data.skills)) {
      grid.replaceChildren(...objects(data.skills).map(item => {
        const card = el('div', 'skill-card');
        const symbol = icon(item, 'skills'); if (symbol) card.append(symbol);
        card.append(el('h3', '', str(item.title)), rich(el('div', 'cms-paragraph'), str(item.description)));
        const tags = strings(item.tags);
        if (tags.length) {
          const list = el('div', 'skill-tags'); list.append(...tags.map(tag => el('span', 'skill-tag', tag))); card.append(list);
        }
        return card;
      }));
    }
    set($('.section-alt .section-label'), data.education_label); set($('.section-alt .section-title'), data.education_heading);
    const education = $('.section-alt .container');
    if (education && Array.isArray(data.education)) {
      $$('.skill-card', education).forEach(n => n.remove());
      const list = el('div', 'cms-education-list');
      objects(data.education).forEach(item => {
        const card = el('div', 'skill-card');
        const symbol = icon(item, 'education'); if (symbol) card.append(symbol);
        card.append(el('h3', '', str(item.school)));
        const p = el('div', 'cms-education-copy');
        if (str(item.qualification)) p.append(el('strong', '', item.qualification));
        if (str(item.details)) p.append(rich(el('div', ''), item.details));
        card.append(p); list.append(card);
      });
      education.append(list);
    }
  }
  function contact(data) {
    header(data); set($('.contact-info .section-label'), data.section_label); set($('.contact-info h2'), data.section_heading); rich($('.contact-info > p:not(.section-label)'), data.description);
    const list = $('.contact-links');
    if (list && Array.isArray(data.links)) {
      const links = objects(data.links).map(item => {
        const url = linkURL(item.url, true); if (!url) return null;
        const row = el('div', 'contact-link-item'), symbol = icon(item, 'links', 'icon-wrap');
        const info = el('div'), a = el('a', '', str(item.display)); a.href = url;
        if (/^https?:/.test(url)) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
        info.append(el('div', 'cms-contact-label', str(item.label)), a); if (symbol) row.append(symbol); row.append(info); return row;
      }).filter(Boolean);
      list.replaceChildren(...links);
    }
    const form = $('#contactForm'), fields = data.form;
    if (!form || !fields || typeof fields !== 'object') return;
    ['firstName', 'lastName', 'email', 'subject', 'message'].forEach(key => {
      const field = fields[key]; if (!field || typeof field !== 'object') return;
      set($(`label[for="${key}"]`, form), field.label);
      const input = document.getElementById(key); if (input && hasText(field.placeholder)) input.placeholder = field.placeholder;
    });
    const map = { submitLabel:'submit_label', sendingLabel:'sending_label', errorMessage:'error_message', securityMessage:'security_message' };
    Object.entries(map).forEach(([key, field]) => { if (hasText(fields[field])) form.dataset[key] = fields[field]; });
    const btn = $('button[type="submit"]', form);
    if (btn && !btn.disabled && hasText(fields.submit_label)) btn.replaceChildren(fields.submit_label + ' ', el('span', 'arrow', '→'));
    set($('#formSuccess'), fields.success_message); set($('#formError'), fields.error_message);
  }
  function applySEO(data, settings) {
    const meta = data[page];
    if (meta && typeof meta === 'object') {
      if (str(meta.title)) document.title = meta.title;
      const setMeta = (selector, value) => { const n = $(selector); if (n && hasText(value)) n.content = value; };
      ['meta[property="og:title"]', 'meta[name="twitter:title"]'].forEach(sel => setMeta(sel, meta.title));
      ['meta[name="description"]', 'meta[property="og:description"]', 'meta[name="twitter:description"]'].forEach(sel => setMeta(sel, meta.description));
      const image = localImage(meta.social_image);
      if (image) {
        // Canonical URLs always refer to the production site, not the protected preview.
        const url = new URL(image, 'https://shannonyardley.com').href;
        ['meta[property="og:image"]', 'meta[name="twitter:image"]'].forEach(sel => setMeta(sel, url));
        // Original hardcoded dimensions may no longer match the replacement image.
        ['meta[property="og:image:width"]', 'meta[property="og:image:height"]'].forEach(sel => $(sel)?.remove());
      }
    }
    const schema = $('script[type="application/ld+json"]'), person = data.person;
    if (page === 'home' && schema && person && typeof person === 'object') {
      try {
        const result = JSON.parse(schema.textContent);
        if (str(settings?.name)) result.name = settings.name;
        if (str(settings?.professional_title)) result.jobTitle = settings.professional_title;
        if (hasText(person.description)) result.description = person.description;
        if (hasText(person.university)) {
          if (person.university.trim()) result.alumniOf = {'@type': 'CollegeOrUniversity', name: person.university}; else delete result.alumniOf;
        }
        if (Array.isArray(person.topics)) result.knowsAbout = strings(person.topics);
        if (Array.isArray(person.profile_urls)) result.sameAs = strings(person.profile_urls).map(url => linkURL(url)).filter(Boolean);
        schema.textContent = JSON.stringify(result).replace(/</g, '\\u003c');
      } catch (e) { console.warn('Could not update structured data:', e); }
    }
  }
  async function load(name) {
    try {
      const r = await fetch(`/content/${name}.json`, { cache: 'no-store', credentials: 'same-origin' });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const data = await r.json();
      if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Invalid content');
      return data;
    } catch (error) {
      console.warn(`CMS content unavailable (${name}); keeping original content.`, error);
      if (isPreview) bannerWarning();
      return null;
    }
  }
  function bannerWarning() {
    const msg = $('.preview-banner-text span'); if (msg) msg.textContent = 'Some CMS content could not load. Refresh and check deployment.';
  }
  const renderers = {home, about, skills, contact};
  (async () => {
    const [settings, data, seo] = await Promise.all([load('site-settings'), Object.hasOwn(renderers, page) ? load(page) : null, document.documentElement.dataset.seoRendered === 'true' ? null : load('seo')]);
    if (settings) applySettings(settings);
    if (data) renderers[page](data);
    updateIconContrast();
    if (seo) applySEO(seo, settings);
    document.documentElement.dataset.cmsReady = 'true';
  })().catch(error => { console.error('CMS rendering failed:', error); if (isPreview) bannerWarning(); });
})();
