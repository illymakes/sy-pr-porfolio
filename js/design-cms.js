/* Shared safe rich-text rendering and optional site/page design overrides. */
(() => {
  'use strict';
  const allowed = new Set(['P','BR','STRONG','B','EM','I','U','S','DEL','STRIKE','MARK','SUB','SUP','H1','H2','H3','H4','H5','H6','UL','OL','LI','BLOCKQUOTE','A','CODE','PRE','HR','TABLE','THEAD','TBODY','TFOOT','TR','TH','TD','DIV','SPAN']);
  const drop = new Set(['SCRIPT','STYLE','IFRAME','OBJECT','EMBED','SVG','MATH','TEMPLATE','FORM','INPUT','BUTTON','TEXTAREA','SELECT','LINK','META','BASE','IMG','VIDEO','AUDIO','SOURCE','NOSCRIPT']);
  const htmlLike = /<\/?[a-z][\w-]*(?:\s|\/?>)/i;
  function safeHref(value) {
    if (typeof value !== 'string' || /[\x00-\x20\\]/.test(value.trim())) return '';
    try {
      const url = new URL(value, document.baseURI);
      if (['http:', 'https:'].includes(url.protocol) && !url.username && !url.password) return url.href;
      if (['mailto:', 'tel:'].includes(url.protocol)) return url.href;
    } catch { /* not a link */ }
    return '';
  }
  function safeRich(value) {
    const out = document.createDocumentFragment();
    if (typeof value !== 'string' || !value) return out;
    // Legacy CMS values are plain strings, not HTML. Keep their characters and paragraph breaks.
    if (!htmlLike.test(value)) {
      for (const paragraph of value.split(/\n\s*\n/)) {
        const p = document.createElement('p'); p.textContent = paragraph; out.append(p);
      }
      return out;
    }
    // The template is inert. Rebuild only allowed elements, never copy raw CMS HTML into the page.
    const template = document.createElement('template'); template.innerHTML = value;
    function copy(source, target) {
      if (source.nodeType === Node.TEXT_NODE) { target.append(document.createTextNode(source.nodeValue)); return; }
      if (source.nodeType !== Node.ELEMENT_NODE || source.namespaceURI !== 'http://www.w3.org/1999/xhtml' || drop.has(source.tagName)) return;
      if (!allowed.has(source.tagName)) { for (const child of source.childNodes) copy(child, target); return; }
      const tag = source.tagName.toLowerCase();
      // Content headings remain subordinate to the page's existing heading hierarchy.
      const node = document.createElement(/^h[1-2]$/.test(tag) ? 'h3' : tag);
      if (tag === 'a') {
        const href = safeHref(source.getAttribute('href'));
        if (href) { node.href = href; node.rel = 'noopener noreferrer'; }
      }
      if (tag === 'ol' && /^\d{1,6}$/.test(source.getAttribute('start') || '')) node.start = Number(source.getAttribute('start'));
      if (['th','td'].includes(tag)) {
        for (const attr of ['colspan','rowspan']) {
          const value = source.getAttribute(attr); if (/^[1-9]\d?$/.test(value || '')) node.setAttribute(attr, value);
        }
      }
      for (const child of source.childNodes) copy(child, node);
      target.append(node);
    }
    for (const child of template.content.childNodes) copy(child, out);
    return out;
  }
  function renderRich(node, value) {
    if (!node || typeof value !== 'string') return node;
    // Blocks (lists, headings, paragraphs) must not be nested inside a <p>.
    if (node.tagName === 'P') {
      const replacement = document.createElement('div');
      for (const attr of node.attributes) replacement.setAttribute(attr.name, attr.value);
      node.replaceWith(replacement); node = replacement;
    }
    node.classList.add('cms-rich');
    node.replaceChildren(safeRich(value));
    return node;
  }
  window.ShannonRichText = Object.freeze({ render: renderRich });

  const fontCatalog = {
    'Playfair Display': { family: 'serif', weights: '400;500;600;700' },
    'Inter': { family: 'sans-serif', weights: '300;400;500;600;700' },
    'DM Sans': { family: 'sans-serif', weights: '300;400;500;600;700' },
    'Lora': { family: 'serif', weights: '400;500;600;700' },
    'Montserrat': { family: 'sans-serif', weights: '300;400;500;600;700' },
    'Poppins': { family: 'sans-serif', weights: '300;400;500;600;700' },
    'Source Sans 3': { family: 'sans-serif', weights: '300;400;500;600;700' },
    'Work Sans': { family: 'sans-serif', weights: '300;400;500;600;700' },
    'Roboto': { family: 'sans-serif', weights: '300;400;500;600;700' },
    'Open Sans': { family: 'sans-serif', weights: '300;400;500;600;700' },
    'Raleway': { family: 'sans-serif', weights: '300;400;500;600;700' },
    'Cormorant Garamond': { family: 'serif', weights: '300;400;500;600;700' }
  };
  const colorVars = {
    primary: '--navy', accent: '--gold', background: '--cms-page-bg', surface: '--white', alternate: '--off-white', text: '--text', muted: '--gray-600', heading: '--cms-heading', border: '--gray-200', on_primary: '--cms-on-primary', on_accent: '--cms-on-accent', header_background: '--cms-header-bg', header_text: '--cms-header-text', nav_background: '--cms-nav-bg', nav_text: '--cms-nav-text', footer_background: '--cms-footer-bg', footer_text: '--cms-footer-text', hero_text: '--cms-hero-text'
  };
  const validColor = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value.trim()) ? value.trim() : '';
  const validFont = value => typeof value === 'string' && Object.hasOwn(fontCatalog, value) ? value : '';
  const object = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  function contrast(bg) {
    const linear = n => { const x = n / 255; return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; };
    const [r,g,b] = bg.slice(1).match(/../g).map(v => linear(parseInt(v,16)));
    return .2126*r + .7152*g + .0722*b > .179 ? '#000000' : '#FFFFFF';
  }
  function applyDesign(data) {
    const page = document.body.dataset.cmsPage;
    const global = object(data.global), local = object(data[page]);
    const globalPalette = object(global.palette), localPalette = object(local.palette);
    const globalType = object(global.typography), localType = object(local.typography);
    const palette = {};
    const root = document.documentElement;
    const set = (key, value) => root.style.setProperty(key, value);
    // Clear previous overrides so inheriting/resetting also works in the visual editor.
    [...Object.values(colorVars), '--navy-mid', '--gold-light', '--gray-400', '--cms-nav-active-bg', '--font-serif', '--font-sans'].forEach(key => root.style.removeProperty(key));
    for (const [key, variable] of Object.entries(colorVars)) {
      const value = validColor(localPalette[key]) || validColor(globalPalette[key]);
      if (value) { palette[key] = value; set(variable, value); }
    }
    // Preserve original colors with an empty configuration; compute readable defaults for changed colors.
    if (palette.primary) {
      set('--navy-mid', `color-mix(in srgb, ${palette.primary}, white 12%)`);
      if (!palette.on_primary) set('--cms-on-primary', contrast(palette.primary));
    }
    if (palette.accent) {
      set('--gold-light', `color-mix(in srgb, ${palette.accent}, white 12%)`);
      if (!palette.on_accent) set('--cms-on-accent', contrast(palette.accent));
    }
    if (palette.muted) set('--gray-400', palette.muted);
    if (palette.header_background || palette.primary) {
      if (!palette.header_text) set('--cms-header-text', contrast(palette.header_background || palette.primary));
    }
    if (palette.footer_background || palette.primary) {
      if (!palette.footer_text) set('--cms-footer-text', contrast(palette.footer_background || palette.primary));
    }
    if (palette.nav_background && !palette.nav_text) set('--cms-nav-text', contrast(palette.nav_background));
    if (palette.nav_background) set('--cms-nav-active-bg', `color-mix(in srgb, ${palette.nav_background}, ${palette.nav_text || contrast(palette.nav_background)} 10%)`);
    const heading = validFont(localType.heading_font) || validFont(globalType.heading_font);
    const body = validFont(localType.body_font) || validFont(globalType.body_font);
    if (heading) set('--font-serif', `"${heading}", ${fontCatalog[heading].family === 'serif' ? 'Georgia, serif' : 'system-ui, sans-serif'}`);
    if (body) set('--font-sans', `"${body}", ${fontCatalog[body].family === 'serif' ? 'Georgia, serif' : 'system-ui, sans-serif'}`);
    // Load only selected families, including real italic faces, not the entire catalog.
    const selected = [...new Set([heading, body].filter(Boolean))];
    if (selected.length) {
      const link = document.getElementById('cms-selected-fonts') || document.createElement('link'); link.rel = 'stylesheet'; link.id = 'cms-selected-fonts';
      const href = 'https://fonts.googleapis.com/css2?' + selected.map(name => {
        const weights = fontCatalog[name].weights.split(';');
        const tuples = [0,1].flatMap(i => weights.map(w => `${i},${w}`)).join(';');
        return `family=${encodeURIComponent(name).replace(/%20/g,'+')}:ital,wght@${tuples}`;
      }).join('&') + '&display=swap';
      if (link.href !== href) link.href = href;
      if (!link.isConnected) document.head.append(link);
    } else { document.getElementById('cms-selected-fonts')?.remove(); }
    // Background focal position is homepage-only; old design files retain their exact defaults.
    const framing = object(object(data.home).hero_framing);
    const percent = (value, fallback) => Number.isInteger(value) && value >= 0 && value <= 100 ? value : fallback;
    if (page === 'home') {
      const x = percent(framing.desktop_x, 50), y = percent(framing.desktop_y, 20);
      set('--cms-hero-x', `${x}%`); set('--cms-hero-y', `${y}%`);
      set('--cms-hero-mobile-x', `${percent(framing.mobile_x, x)}%`);
      set('--cms-hero-mobile-y', `${percent(framing.mobile_y, y)}%`);
      set('--cms-hero-fit', framing.fit === 'contain' ? 'contain' : 'cover');
    }
    root.dataset.designReady = 'true';
  }
  let editorOverride = false;
  if (location.hostname === 'preview.shannonyardley.com' && window.parent !== window) {
    window.addEventListener('message', event => {
      if (event.origin !== location.origin || event.source !== window.parent || event.data?.type !== 'shannon-design-preview') return;
      editorOverride = true;
      applyDesign(object(event.data.design));
    });
    // The preview frame is for visual inspection, not sending contact forms or leaving the site.
    document.addEventListener('submit', event => { event.preventDefault(); event.stopImmediatePropagation(); }, true);
    document.addEventListener('click', event => {
      const link = event.target.closest?.('a[href]');
      if (link) { event.preventDefault(); }
    }, true);
    window.parent.postMessage({type:'shannon-design-ready', page: document.body.dataset.cmsPage}, location.origin);
  }
  fetch('/content/design.json', { cache: 'no-store', credentials: 'same-origin' })
    .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
    .then(data => { if (!editorOverride) applyDesign(object(data)); })
    .catch(error => { if (!editorOverride) { console.warn('Design settings unavailable; using original style.', error); document.documentElement.dataset.designReady = 'fallback'; } });
})();
