/* Portfolio renderer. Formatted prose is rendered through the shared allowlist. */
(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const rich = (node, value) => window.ShannonRichText.render(node, value);
  const list = byId('portfolio-projects');
  if (!list) return;
  const status = byId('portfolio-status');
  const categoryBar = byId('category-filters');
  const companyFilter = byId('company-filter');
  const dialog = byId('gallery-dialog');
  const dialogImage = byId('gallery-dialog-image');
  const previous = byId('gallery-prev');
  const next = byId('gallery-next');
  let currentGallery = [], currentIndex = 0, opener = null, openerFallback = null, cards = [], activeCategory = '';

  const text = value => typeof value === 'string' ? value : '';
  const array = value => Array.isArray(value) ? value.filter(v => v && typeof v === 'object') : [];
  const el = (tag, className, value) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (value !== undefined) node.textContent = value;
    return node;
  };
  // Social captions and writing summaries use the same word-aware preview length.
  const EXCERPT_LIMIT = 120;
  const excerptBlocks = new Set(['P','BR','DIV','H1','H2','H3','H4','H5','H6','UL','OL','LI','BLOCKQUOTE','PRE','HR','TABLE','THEAD','TBODY','TFOOT','TR','TH','TD']);
  const graphemeSegmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined, {granularity: 'grapheme'}) : null;
  function plainDescription(node) {
    function visit(child) {
      if (child.nodeType === Node.TEXT_NODE) return child.nodeValue || '';
      if (child.nodeType !== Node.ELEMENT_NODE) return '';
      const value = Array.from(child.childNodes, visit).join('');
      return excerptBlocks.has(child.tagName) ? ` ${value} ` : value;
    }
    return visit(node).replace(/\s+/gu, ' ').trim();
  }
  function shortExcerpt(plain) {
    const chars = graphemeSegmenter ? Array.from(graphemeSegmenter.segment(plain), part => part.segment) : Array.from(plain);
    if (chars.length <= EXCERPT_LIMIT) return plain;
    const clipped = chars.slice(0, EXCERPT_LIMIT - 1).join('');
    const boundary = clipped.lastIndexOf(' ');
    // Prefer whole words, but still cap very long URLs, hashtags or unspaced text.
    const excerpt = chars[EXCERPT_LIMIT - 1] !== ' ' && boundary > clipped.length * .7 ? clipped.slice(0, boundary) : clipped;
    return excerpt.trimEnd() + '…';
  }
  function cardDescription(value, onReadMore, accessibleLabel) {
    // Extract visible text from the existing sanitized rich-text renderer, not raw HTML.
    const node = rich(el('div', 'gallery-card-description'), text(value));
    const plain = plainDescription(node);
    if (!plain) return null;
    const excerpt = shortExcerpt(plain);
    if (excerpt === plain) return node;
    node.replaceChildren(el('p', 'gallery-excerpt', excerpt));
    const readMore = el('button', 'gallery-read-more', 'Read more');
    readMore.type = 'button';
    readMore.setAttribute('aria-label', `Read more: ${accessibleLabel}`);
    readMore.setAttribute('aria-haspopup', 'dialog');
    readMore.addEventListener('click', () => onReadMore(readMore));
    node.append(readMore);
    return node;
  }
  const ref = value => text(value).replace(/^\/+/, '');
  const safeExternal = value => {
    try {
      const url = new URL(text(value));
      return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : '';
    } catch { return ''; }
  };
  const safeMedia = (value, type) => {
    const path = text(value);
    const base = type === 'image' ? '/assets/images/' : '/assets/downloads/';
    const extensions = type === 'image' ? /\.(jpe?g|png|webp|gif|avif)$/i : /\.pdf$/i;
    if (!path.startsWith(base) || !extensions.test(path)) return '';
    try {
      const origin = new URL(document.baseURI).origin;
      const url = new URL(path, origin);
      if (url.origin !== origin || !url.pathname.startsWith(base) || url.search || url.hash) return '';
      const decoded = decodeURIComponent(url.pathname);
      if (!decoded.startsWith(base) || decoded.split('/').some(segment => segment === '..' || segment === '.') || /[\\\x00-\x1f]/.test(decoded)) return '';
      return url.pathname;
    } catch { return ''; }
  };
  const mapEntries = entries => new Map(array(entries).map(entry => [entry.id, entry]));
  const setText = (id, value) => { if (typeof value === 'string' && value.trim()) byId(id).textContent = value; };

  function closeProject(card) {
    card.article.classList.remove('open');
    card.button.setAttribute('aria-expanded', 'false');
    card.body.hidden = true;
  }
  function openProject(card) {
    cards.forEach(closeProject);
    card.article.classList.add('open');
    card.button.setAttribute('aria-expanded', 'true');
    card.body.hidden = false;
  }
  function applyFilters() {
    const company = companyFilter.value;
    let count = 0;
    cards.forEach(card => {
      const show = (!activeCategory || card.category === activeCategory) && (!company || card.company === company);
      card.article.hidden = !show;
      if (!show) closeProject(card);
      else count++;
    });
    categoryBar.querySelectorAll('button').forEach(button => {
      const selected = button.dataset.filter === activeCategory;
      button.classList.toggle('active', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
    status.hidden = false;
    status.textContent = count === 0 ? 'No projects match these filters.' : `${count} ${count === 1 ? 'project' : 'projects'}`;
  }
  function filterButton(id, label) {
    const button = el('button', 'filter-btn', label);
    button.type = 'button';
    button.dataset.filter = id;
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => { activeCategory = id; applyFilters(); });
    return button;
  }
  function showGalleryImage(index) {
    if (index < 0 || index >= currentGallery.length) return;
    const restoreVersionFocus = byId('gallery-dialog-versions').contains(document.activeElement);
    currentIndex = index;
    const item = currentGallery[index];
    const title = text(item.title).trim();
    const dialogTitle = byId('gallery-dialog-title');
    dialogTitle.textContent = title || `Portfolio image ${index + 1}`;
    // Keep an accessible dialog name without displaying an invented post title.
    dialogTitle.classList.toggle('visually-hidden', !title);
    rich(byId('gallery-dialog-description'), text(item.description));
    byId('gallery-counter').textContent = `Item ${index + 1} of ${currentGallery.length}`;
    fillPostLinks(byId('gallery-dialog-links'), item);
    byId('gallery-dialog-links-label').hidden = !item.hasVersions || byId('gallery-dialog-links').hidden;
    const controls = byId('gallery-dialog-versions');
    buildVersionControls(controls, item, choice => {
      item.active = choice;
      item.refreshCard?.();
      refreshDialogVersion(item);
    });
    refreshDialogVersion(item);
    previous.disabled = index === 0;
    next.disabled = index === currentGallery.length - 1;
    if (restoreVersionFocus) (controls.querySelector('[aria-pressed="true"]') || byId('gallery-close')).focus();
  }
  // Only Read more requests a reading position; thumbnail opens stay at the image.
  let pendingDescriptionAlignment = null;
  const cancelDescriptionAlignment = () => { pendingDescriptionAlignment = null; };
  function alignDescription(target) {
    if (!dialog.open || !target.isConnected || target.hidden) return;
    const header = dialog.querySelector('.gallery-dialog-top');
    const bounds = dialog.getBoundingClientRect();
    const inset = (parseFloat(getComputedStyle(dialog).paddingTop) || 0)
      + (header?.getBoundingClientRect().height || 0) + 12;
    const rect = target.getBoundingClientRect();
    const visibleTop = bounds.top + dialog.clientTop + inset;
    const visibleBottom = bounds.top + dialog.clientTop + dialog.clientHeight - 12;
    if (rect.top < visibleTop || rect.bottom > visibleBottom) {
      dialog.scrollTo({ top: dialog.scrollTop + rect.top - visibleTop, behavior: 'instant' });
    }
  }
  function focusGalleryDescription(kind) {
    const target = kind === 'version'
      ? byId('gallery-dialog-version-details').querySelector('.gallery-dialog-version-description')
      : byId('gallery-dialog-description');
    if (!target || !target.textContent.trim() || !target.getClientRects().length) return false;
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
    alignDescription(target);
    // A newly downloaded screenshot may change the layout above the description.
    // Correct that once it settles, but never pull a visitor away after interaction.
    const request = { target };
    pendingDescriptionAlignment = request;
    const imageSettled = typeof dialogImage.decode === 'function'
      ? dialogImage.decode().catch(() => {})
      : (dialogImage.complete ? Promise.resolve() : new Promise(resolve => {
          const finish = () => {
            dialogImage.removeEventListener('load', finish);
            dialogImage.removeEventListener('error', finish);
            resolve();
          };
          dialogImage.addEventListener('load', finish, { once: true });
          dialogImage.addEventListener('error', finish, { once: true });
        }));
    imageSettled.then(() => requestAnimationFrame(() => {
      if (pendingDescriptionAlignment !== request) return;
      pendingDescriptionAlignment = null;
      if (dialog.open && document.activeElement === target) alignDescription(target);
    }));
    return true;
  }
  for (const event of ['pointerdown', 'wheel', 'touchstart', 'keydown']) {
    dialog.addEventListener(event, cancelDescriptionAlignment, { passive: true, capture: true });
  }
  function openGallery(items, index, button, fallback = button, readTarget = null) {
    cancelDescriptionAlignment();
    currentGallery = items;
    opener = button;
    openerFallback = fallback;
    showGalleryImage(index);
    dialog.showModal();
    updateLinkContrast();
    document.body.classList.add('gallery-open');
    dialog.scrollTo({ top: 0, behavior: 'instant' });
    if (!readTarget || !focusGalleryDescription(readTarget)) byId('gallery-close').focus({ preventScroll: true });
  }
  byId('gallery-close').addEventListener('click', () => dialog.close());
  previous.addEventListener('click', () => { showGalleryImage(currentIndex - 1); if (previous.disabled) next.disabled ? byId('gallery-close').focus() : next.focus(); });
  next.addEventListener('click', () => { showGalleryImage(currentIndex + 1); if (next.disabled) previous.disabled ? byId('gallery-close').focus() : previous.focus(); });
  dialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      showGalleryImage(currentIndex + (event.key === 'ArrowLeft' ? -1 : 1));
      if (document.activeElement === previous && previous.disabled) next.disabled ? byId('gallery-close').focus() : next.focus();
      if (document.activeElement === next && next.disabled) previous.disabled ? byId('gallery-close').focus() : previous.focus();
    }
  });
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => {
    cancelDescriptionAlignment();
    document.body.classList.remove('gallery-open');
    dialogImage.removeAttribute('src');
    if (opener && opener.isConnected) opener.focus();
    else if (openerFallback && openerFallback.isConnected) openerFallback.focus();
    opener = openerFallback = null;
  });
  let touchStart = null;
  dialogImage.addEventListener('touchstart', event => { touchStart = event.changedTouches[0]?.clientX ?? null; }, { passive: true });
  dialogImage.addEventListener('touchend', event => {
    if (touchStart === null) return;
    const delta = event.changedTouches[0].clientX - touchStart;
    if (Math.abs(delta) > 55) showGalleryImage(currentIndex + (delta < 0 ? 1 : -1));
    touchStart = null;
  }, { passive: true });
  dialogImage.addEventListener('touchcancel', () => { touchStart = null; });

  // A gallery item is one work sample. Its versions share the title and context,
  // but each version owns its screenshot, alternative text, caption and URL.
  function normalizeGalleryItem(item) {
    const cover = safeMedia(item.image, 'image');
    const versions = array(item.versions).map((version, index) => {
      const src = safeMedia(version.image, 'image');
      if (!src) return null;
      const url = safeExternal(version.url);
      const platform = platformFor(url, text(version.platform));
      return {src, alt: text(version.alt), description: text(version.description),
        label: text(version.label).trim() || (platform === platforms.get('website') ? `Version ${index + 1}` : platform[0]),
        glyph: platform[1], url, platform: text(version.platform), isCover: false};
    }).filter(Boolean);
    const hasVersions = versions.length > 0;
    if (cover) versions.unshift({src: cover, alt: text(item.alt), label: text(item.image_label).trim() || 'Original graphic', glyph: 'image', isCover: true});
    if (!versions.length) return null;
    return {...item, versions, hasVersions, active: 0};
  }
  function buildVersionControls(container, item, onChange) {
    container.replaceChildren();
    container.hidden = !item.hasVersions;
    if (!item.hasVersions) return;
    item.versions.forEach((version, index) => {
      const button = el('button', 'portfolio-platform-link gallery-version-option');
      button.type = 'button';
      button.dataset.version = String(index);
      const icon = el('i', 'bi bi-' + version.glyph);
      icon.setAttribute('aria-hidden', 'true');
      const check = el('i', 'bi bi-check2 gallery-version-check');
      check.setAttribute('aria-hidden', 'true');
      button.append(icon, el('span', '', version.label), check);
      button.addEventListener('click', () => onChange(index));
      container.append(button);
    });
    syncVersionControls(container, item);
  }
  function syncVersionControls(container, item) {
    container.querySelectorAll('button').forEach(button => {
      const selected = Number(button.dataset.version) === item.active;
      button.setAttribute('aria-pressed', String(selected));
      if (button.isConnected) ensureLinkContrast(button);
    });
  }
  function setVersionImage(image, item) {
    const version = item.versions[item.active];
    if (image.getAttribute('src') !== version.src) image.src = version.src;
    image.alt = version.alt || text(item.title).trim() || 'Portfolio image';
  }
  function fillVersionDetails(container, item, onReadMore = null, accessibleLabel = '') {
    const version = item.versions[item.active];
    container.replaceChildren();
    container.hidden = !item.hasVersions || version.isCover;
    if (container.hidden) return;
    container.append(el('strong', 'gallery-version-label', version.label));
    if (version.description) {
      const description = onReadMore
        ? cardDescription(version.description, onReadMore, `${accessibleLabel} — ${version.label}`)
        : rich(el('div', 'gallery-dialog-version-description'), version.description);
      if (description) container.append(description);
    }
    if (version.url) {
      const links = el('div', 'portfolio-post-links');
      const button = externalButton({platform: version.platform, label: 'View original post — ' + version.label}, version.url);
      links.append(button);
      container.append(links);
      if (button.isConnected) ensureLinkContrast(button);
    }
  }
  function refreshDialogVersion(item) {
    setVersionImage(dialogImage, item);
    byId('gallery-full-size').href = item.versions[item.active].src;
    syncVersionControls(byId('gallery-dialog-versions'), item);
    fillVersionDetails(byId('gallery-dialog-version-details'), item);
  }
  function gallery(project) {
    const items = array(project.gallery).map(normalizeGalleryItem).filter(Boolean);
    if (!items.length) return null;
    const section = el('section', 'project-gallery');
    section.append(el('h3', '', items.some(item => item.hasVersions) ? 'Work Samples & Social Posts' : 'Image Gallery'));
    const grid = el('div', 'gallery-grid' + (items.some(item => item.hasVersions) ? ' gallery-grid--versions' : ''));
    items.forEach((item, index) => {
      const figure = el('figure', 'gallery-card' + (item.hasVersions ? ' gallery-card--versions' : ''));
      const button = el('button', 'gallery-thumb');
      button.type = 'button';
      const image = el('img');
      image.loading = 'lazy';
      image.decoding = 'async';
      button.append(image);
      button.addEventListener('click', () => openGallery(items, index, button));
      const caption = el('figcaption');
      const postTitle = text(item.title).trim();
      if (postTitle) caption.append(el('strong', '', postTitle));
      const accessibleTitle = postTitle || `portfolio image ${index + 1}`;
      const readFullPost = control => openGallery(items, index, control, button, 'shared');
      const readFullVersion = control => openGallery(items, index, control, button, 'version');
      if (item.description) {
        const description = cardDescription(item.description, readFullPost, accessibleTitle);
        if (description) caption.append(description);
      }
      const label = el('div', 'gallery-version-picker-label', 'View version');
      label.hidden = !item.hasVersions;
      const controls = el('div', 'gallery-versions');
      controls.setAttribute('role','group');
      controls.setAttribute('aria-label', 'View version of ' + (postTitle || 'portfolio image'));
      const details = el('div', 'gallery-version-details');
      item.refreshCard = () => {
        setVersionImage(image, item);
        const title = postTitle || `image ${index + 1}`;
        button.setAttribute('aria-label', `Enlarge ${title}${item.hasVersions ? ' — ' + item.versions[item.active].label : ''}`);
        syncVersionControls(controls, item);
        fillVersionDetails(details, item, readFullVersion, accessibleTitle);
      };
      buildVersionControls(controls, item, choice => {item.active = choice; item.refreshCard();});
      caption.append(label, controls, details);
      item.refreshCard();
      const links = el('div', 'portfolio-post-links');
      fillPostLinks(links, item);
      if (!links.hidden) {
        if (item.hasVersions) caption.append(el('div', 'gallery-version-picker-label', 'Shared / related links'));
        caption.append(links);
      }
      figure.append(button);
      if (postTitle || text(item.description).trim() || item.hasVersions || !links.hidden) figure.append(caption);
      grid.append(figure);
    });
    section.append(grid);
    return section;
  }
  // Platform matching uses the parsed hostname, never substring searches of the URL.
  const platforms = new Map([
    ['instagram', ['Instagram', 'instagram', ['instagram.com','instagr.am','ig.me']]],
    ['facebook', ['Facebook', 'facebook', ['facebook.com','fb.com','fb.me','fb.watch']]],
    ['linkedin', ['LinkedIn', 'linkedin', ['linkedin.com','lnkd.in']]],
    ['tiktok', ['TikTok', 'tiktok', ['tiktok.com']]],
    ['youtube', ['YouTube', 'youtube', ['youtube.com','youtu.be','youtube-nocookie.com']]],
    ['twitter-x', ['X / Twitter', 'twitter-x', ['x.com','twitter.com','t.co']]],
    ['threads', ['Threads', 'threads', ['threads.net','threads.com']]],
    ['bluesky', ['Bluesky', 'bluesky', ['bsky.app','bsky.social']]],
    ['pinterest', ['Pinterest', 'pinterest', ['pinterest.com','pinterest.co.uk','pinterest.ca','pinterest.de','pinterest.fr','pinterest.com.au','pin.it']]],
    ['reddit', ['Reddit', 'reddit', ['reddit.com','redd.it']]],
    ['snapchat', ['Snapchat', 'snapchat', ['snapchat.com']]],
    ['vimeo', ['Vimeo', 'vimeo', ['vimeo.com']]],
    ['twitch', ['Twitch', 'twitch', ['twitch.tv']]],
    ['medium', ['Medium', 'medium', ['medium.com']]],
    ['substack', ['Substack', 'substack', ['substack.com']]],
    ['github', ['GitHub', 'github', ['github.com','github.io']]],
    ['website', ['View link', 'box-arrow-up-right', []]]
  ]);
  function platformFor(url, selected) {
    if (platforms.has(selected)) return platforms.get(selected);
    if (!url) return platforms.get('website');
    const host = new URL(url).hostname.toLowerCase().replace(/\.$/, '');
    for (const entry of platforms.values()) {
      if (entry[2].some(domain => host === domain || host.endsWith('.' + domain))) return entry;
    }
    return platforms.get('website');
  }
  const linear = n => { const x = n / 255; return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; };
  function ensureLinkContrast(node) {
    // Read the actual opaque button background after CSS variables resolve.
    const channels = getComputedStyle(node).backgroundColor.match(/[\d.]+/g)?.map(Number);
    if (!channels || channels.length < 3) return;
    const l = .2126*linear(channels[0]) + .7152*linear(channels[1]) + .0722*linear(channels[2]);
    const black = (l + .05) / .05, white = 1.05 / (l + .05);
    node.style.color = white > black ? '#FFFFFF' : '#000000';
  }
  function updateLinkContrast() {
    document.querySelectorAll('.portfolio-platform-link').forEach(ensureLinkContrast);
  }
  new MutationObserver(updateLinkContrast).observe(document.documentElement, {attributes:true, attributeFilter:['style','data-design-ready']});
  function externalButton(item, url) {
    const [platformLabel, glyph] = platformFor(url, text(item.platform));
    const label = text(item.label).trim() || platformLabel;
    const a = el('a', 'portfolio-platform-link');
    a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer';
    const icon = el('i', 'bi bi-' + glyph); icon.setAttribute('aria-hidden', 'true');
    const accessible = platformLabel !== 'View link' && label !== platformLabel ? `${label} — ${platformLabel}` : label;
    a.setAttribute('aria-label', `${accessible} (opens in a new tab)`);
    a.append(icon, el('span', '', label));
    return a;
  }
  function fillPostLinks(container, item) {
    const seen = new Set(), buttons = [];
    // Preserve older single-URL entries, but prefer the new list's label and override for duplicates.
    for (const link of [...array(item.links), {url: item.url}]) {
      const url = safeExternal(link.url);
      if (!url || seen.has(url)) continue;
      seen.add(url);
      buttons.push(externalButton(link, url));
    }
    container.replaceChildren(...buttons);
    container.hidden = buttons.length === 0;
    // The thumbnail container may still be detached; init recalculates after insertion.
    if (container.isConnected) buttons.forEach(ensureLinkContrast);
  }
  // The original portfolio used SVG download icons.
  function linkIcon(external) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    for (const [key, value] of Object.entries({ width: '14', height: '14', viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '2.5', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', focusable: 'false' })) svg.setAttribute(key, value);
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', external ? 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6 M15 3h6v6 M10 14 21 3' : 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4 M7 10l5 5 5-5 M12 15V3');
    svg.append(path);
    return svg;
  }
  function downloadButton(file, label = 'Download PDF') {
    const a = el('a', 'download-btn');
    a.href = file;
    a.download = '';
    a.append(linkIcon(false), document.createTextNode(label));
    return a;
  }
  function appendSummary(container, summary, title, id) {
    if (!summary) return;
    const plain = summary.replace(/\s+/gu, ' ');
    const excerpt = shortExcerpt(plain);
    const description = el('p', 'writing-summary', summary);
    container.append(description);
    if (excerpt === plain) return;
    description.id = id;
    const toggle = el('button', 'writing-read-more');
    toggle.type = 'button';
    toggle.setAttribute('aria-controls', id);
    const show = expanded => {
      description.textContent = expanded ? summary : excerpt;
      toggle.textContent = expanded ? 'Show less' : 'Read more';
      toggle.setAttribute('aria-expanded', String(expanded));
      toggle.setAttribute('aria-label', `${toggle.textContent} — ${title}`);
    };
    toggle.addEventListener('click', () => show(toggle.getAttribute('aria-expanded') !== 'true'));
    show(false);
    container.append(toggle);
  }
  function writingSamples(project, projectIndex) {
    const samples = el('ul', 'writing-samples');
    samples.setAttribute('aria-label', 'Writing samples');
    array(project.writing_samples).forEach((item, index) => {
      const title = text(item.title).trim();
      const category = text(item.category).trim();
      const url = safeExternal(item.url);
      const file = safeMedia(item.file, 'document');
      if (!title || (!url && !file)) return;

      const row = el('li', 'writing-sample');
      const details = el('div', 'writing-details');
      if (category) details.append(el('div', 'writing-category', category));
      details.append(el('h3', 'writing-title', title));
      appendSummary(details, text(item.summary).trim(), title, `writing-summary-${projectIndex}-${index}`);

      // A local copy stays available independently of the external site's status.
      const actions = el('div', 'writing-actions');
      if (url) {
        const article = externalButton({label: 'View live article', platform: 'website'}, url);
        article.setAttribute('aria-label', `View live article — ${title} (opens in a new tab)`);
        actions.append(article);
      }
      if (file) {
        const pdf = downloadButton(file);
        pdf.setAttribute('aria-label', `Download PDF — ${title}`);
        actions.append(pdf);
      }
      row.append(details, actions);
      samples.append(row);
    });
    return samples.childElementCount ? samples : null;
  }
  function downloads(project) {
    const wrapper = el('div', 'project-downloads');
    for (const item of array(project.documents)) {
      const url = safeMedia(item.file, 'document');
      if (!url) continue;
      wrapper.append(downloadButton(url, text(item.label) || 'Download PDF'));
    }
    for (const item of array(project.links)) {
      const url = safeExternal(item.url);
      if (!url) continue;
      wrapper.append(externalButton(item, url));
    }
    return wrapper.childElementCount ? wrapper : null;
  }
  function renderProject(project, index, categories, companies) {
    const category = categories.get(ref(project.category));
    const company = companies.get(ref(project.company));
    const article = el('article', 'project-item');
    const heading = el('h2', 'project-heading');
    const button = el('button', 'project-toggle'); button.type = 'button';
    button.id = `project-toggle-${index}`; button.setAttribute('aria-expanded', 'false'); button.setAttribute('aria-controls', `project-body-${index}`);
    const left = el('span', 'toggle-left');
    const meta = el('span', 'toggle-meta');
    const accent = ['writing', 'social', 'photography'].includes(category?.accent) ? category.accent : 'neutral';
    meta.append(el('span', `portfolio-card-tag tag-${accent}`, text(category?.name) || 'Uncategorized'));
    if (project.date_range) meta.append(el('span', '', text(project.date_range)));
    left.append(meta, el('span', 'toggle-title', text(project.title) || 'Untitled project'));
    if (project.role) left.append(el('span', 'toggle-meta', text(project.role)));
    const chevron = el('span', 'toggle-chevron', '▼'); chevron.setAttribute('aria-hidden', 'true');
    button.append(left, chevron); heading.append(button);
    const body = el('div', 'project-body'); body.id = `project-body-${index}`; body.hidden = true;
    body.setAttribute('role', 'region'); body.setAttribute('aria-labelledby', button.id);
    const inner = el('div', 'project-body-inner');
    if (text(project.description)) inner.append(rich(el('div'), project.description));
    const images = gallery(project); if (images) inner.append(images);
    const samples = writingSamples(project, index); if (samples) inner.append(samples);
    const links = downloads(project); if (links) inner.append(links);
    body.append(inner); article.append(heading, body);
    const card = { article, button, body, company: company?.id || '', category: category?.id || '' };
    button.addEventListener('click', () => { if (body.hidden) openProject(card); else closeProject(card); });
    return card;
  }
  companyFilter.addEventListener('change', applyFilters);
  async function init() {
    try {
      const response = await fetch('../api/portfolio.php', { cache: 'no-store' });
      if (!response.ok) throw new Error(`Portfolio request failed (${response.status})`);
      const data = await response.json();
      if (!Array.isArray(data.projects) || !Array.isArray(data.categories) || !Array.isArray(data.companies)) throw new Error('Invalid portfolio response');
      setText('portfolio-heading', data.page?.heading); rich(byId('portfolio-intro'), data.page?.intro);
      const categories = mapEntries(data.categories), companies = mapEntries(data.companies);
      cards = array(data.projects).map((project, index) => renderProject(project, index, categories, companies));
      const usedCompanies = new Set(cards.map(card => card.company));
      const usedCategories = new Set(cards.map(card => card.category));
      categoryBar.append(filterButton('', 'All Projects'));
      for (const category of categories.values()) if (usedCategories.has(category.id)) categoryBar.append(filterButton(category.id, text(category.name)));
      for (const company of [...companies.values()].sort((a, b) => text(a.name).localeCompare(text(b.name)))) {
        if (!usedCompanies.has(company.id)) continue;
        const option = el('option', '', text(company.name)); option.value = company.id; companyFilter.append(option);
      }
      list.replaceChildren(...cards.map(card => card.article));
      byId('portfolio-controls').hidden = false;
      applyFilters();
      updateLinkContrast();
    } catch (error) {
      console.error('Could not load portfolio:', error);
      status.hidden = false;
      status.textContent = 'Portfolio projects are temporarily unavailable. Please refresh the page or try again later.';
    }
  }
  init();
})();
