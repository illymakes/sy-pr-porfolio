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
  let currentGallery = [], currentIndex = 0, opener = null, cards = [], activeCategory = '';

  const text = value => typeof value === 'string' ? value : '';
  const array = value => Array.isArray(value) ? value.filter(v => v && typeof v === 'object') : [];
  const el = (tag, className, value) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (value !== undefined) node.textContent = value;
    return node;
  };
  const ref = value => text(value).replace(/^\/+/, '');
  const safeExternal = value => {
    try {
      const url = new URL(text(value));
      return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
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
    currentIndex = index;
    const item = currentGallery[index];
    dialogImage.alt = text(item.alt);
    dialogImage.src = item.src;
    byId('gallery-dialog-title').textContent = text(item.title) || 'Portfolio image';
    rich(byId('gallery-dialog-description'), text(item.description));
    byId('gallery-counter').textContent = `Image ${index + 1} of ${currentGallery.length}`;
    const link = byId('gallery-dialog-link');
    const url = safeExternal(item.url);
    link.hidden = !url;
    if (url) link.href = url;
    else link.removeAttribute('href');
    previous.disabled = index === 0;
    next.disabled = index === currentGallery.length - 1;
  }
  function openGallery(items, index, button) {
    currentGallery = items;
    opener = button;
    showGalleryImage(index);
    dialog.showModal();
    document.body.classList.add('gallery-open');
    byId('gallery-close').focus();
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
    document.body.classList.remove('gallery-open');
    dialogImage.removeAttribute('src');
    if (opener && opener.isConnected) opener.focus();
    opener = null;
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

  function gallery(project) {
    const items = array(project.gallery).map(item => ({ ...item, src: safeMedia(item.image, 'image') })).filter(item => item.src);
    if (!items.length) return null;
    const section = el('section', 'project-gallery');
    section.append(el('h3', '', 'Image Gallery'));
    const grid = el('div', 'gallery-grid');
    items.forEach((item, index) => {
      const figure = el('figure', 'gallery-card');
      const button = el('button', 'gallery-thumb');
      button.type = 'button';
      button.setAttribute('aria-label', `Enlarge ${text(item.title) || `image ${index + 1}`}`);
      if (item.alt) button.setAttribute('aria-description', text(item.alt));
      const image = el('img');
      image.src = item.src;
      image.alt = text(item.alt);
      image.loading = 'lazy';
      image.decoding = 'async';
      button.append(image);
      button.addEventListener('click', () => openGallery(items, index, button));
      const caption = el('figcaption');
      caption.append(el('strong', '', text(item.title) || 'Portfolio image'));
      if (item.description) caption.append(rich(el('div'), text(item.description)));
      figure.append(button, caption);
      grid.append(figure);
    });
    section.append(grid);
    return section;
  }
  // The original portfolio used SVG download/external-link icons.
  function linkIcon(external) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    for (const [key, value] of Object.entries({ width: '14', height: '14', viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '2.5', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', focusable: 'false' })) svg.setAttribute(key, value);
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', external ? 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6 M15 3h6v6 M10 14 21 3' : 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4 M7 10l5 5 5-5 M12 15V3');
    svg.append(path);
    return svg;
  }
  function downloads(project) {
    const wrapper = el('div', 'project-downloads');
    for (const item of array(project.documents)) {
      const url = safeMedia(item.file, 'document');
      if (!url) continue;
      const a = el('a', 'download-btn'); a.href = url; a.download = '';
      a.append(linkIcon(false), document.createTextNode(text(item.label) || 'Download PDF'));
      wrapper.append(a);
    }
    for (const item of array(project.links)) {
      const url = safeExternal(item.url);
      if (!url) continue;
      const a = el('a', 'download-btn'); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer';
      const label = text(item.label) || 'View work sample';
      a.setAttribute('aria-label', `${label} (opens in a new tab)`);
      a.append(linkIcon(true), document.createTextNode(label));
      wrapper.append(a);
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
    } catch (error) {
      console.error('Could not load portfolio:', error);
      status.hidden = false;
      status.textContent = 'Portfolio projects are temporarily unavailable. Please refresh the page or try again later.';
    }
  }
  init();
})();
