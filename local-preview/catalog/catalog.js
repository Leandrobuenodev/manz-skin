(() => {
  const dataUrl = new URL('./catalog-data.json', document.currentScript.src);
  const grid = document.querySelector('[data-storefront-catalog]');
  if (!grid) return;
  let scope = grid.dataset.storefrontCatalog;
  const editorial = grid.hasAttribute('data-editorial-catalog');
  let editorialSettings;
  const status = document.querySelector('[data-catalog-status]');
  const existing = new Map(Array.from(grid.children, card => [card.dataset.productHandle, card]));
  const queryMessage = document.querySelector('[data-catalog-query]');
  const emptyMessage = document.querySelector('[data-catalog-empty]');

  const normalize = value => String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('pt-BR');

  const matchesQuery = (product, query) => {
    const searchable = [
      product.title,
      product.handle,
      ...(product.variants || []).map(variant => variant.title)
    ].map(normalize).join(' ');
    return normalize(query).split(/\s+/).filter(Boolean).every(term => searchable.includes(term));
  };

  function element(tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function renderCard(product, snapshot, index) {
    const item = element('li', 'grid__item');
    item.dataset.productHandle = product.handle;
    const wrapper = element('div', 'card-wrapper product-card-wrapper underline-links-hover');
    const card = element('div', 'card card--standard card--media card--extend-height');
    const inner = element('div', 'card__inner ratio');
    inner.style.setProperty('--ratio-percent', '100%');
    const media = element('div', 'card__media');
    const imageBox = element('div', 'media media--transparent');
    const originalImage = scope === 'body' && existing.get(product.handle)?.querySelector('img');
    const metafieldImage = product.metafields?.custom?.catalog_image?.value
      ?? product.metafields?.custom?.catalog_image
      ?? product.catalog_image;
    const metafieldImageUrl = typeof metafieldImage === 'string'
      ? metafieldImage
      : metafieldImage?.src || metafieldImage?.url;
    const editorialAsset = editorial
      ? editorialSettings?.editorialImages?.[product.handle]
      : scope === 'body'
        ? editorialSettings?.newSoapImages?.[product.handle]
        : null;
    const pending = editorial && editorialSettings?.pendingImages?.includes(product.handle);
    const fallback = () => {
      const placeholder = element('div', 'manz-catalog-photo-pending', pending ? 'Fotografia em atualização' : '');
      placeholder.setAttribute('role', 'img');
      placeholder.setAttribute('aria-label', pending ? `Fotografia de ${product.title} em atualização` : `Sem fotografia para ${product.title}`);
      return placeholder;
    };
    const candidates = [];
    if (metafieldImageUrl) candidates.push({ src: metafieldImageUrl, width: metafieldImage.width, height: metafieldImage.height });
    if (editorialAsset) {
      const isPhoto = editorialAsset.endsWith('.jpg');
      candidates.push({
        src: new URL('../../assets/' + editorialAsset, dataUrl).href,
        width: isPhoto ? 1448 : 380,
        height: isPhoto ? 1086 : 208,
        isPhoto
      });
    }
    for (const source of product.images || []) {
      if (!source?.src) continue;
      const url = new URL(source.src, dataUrl);
      url.searchParams.set('width', '720');
      candidates.push({ ...source, src: url.href });
    }
    if (originalImage) candidates.push({ src: originalImage.currentSrc || originalImage.src, width: originalImage.width, height: originalImage.height });

    if (candidates.length) {
      const image = document.createElement('img');
      const loadNextImage = () => {
        const next = candidates.shift();
        if (!next) {
          image.replaceWith(fallback());
          return;
        }
        image.classList.toggle('manz-catalog-editorial-image', Boolean(next.isPhoto));
        image.width = next.width || 720;
        image.height = next.height || 720;
        image.src = next.src;
      };
      image.alt = product.title;
      image.loading = index < 4 ? 'eager' : 'lazy';
      image.decoding = 'async';
      image.addEventListener('error', loadNextImage);
      imageBox.append(image);
      loadNextImage();
    } else {
      imageBox.append(fallback());
    }
    media.append(imageBox);
    inner.append(media);

    const content = element('div', 'card__content');
    const info = element('div', 'card__information');
    const heading = element('h3', 'card__heading h5');
    const link = element('a', 'full-unstyled-link', product.title);
    link.href = `/products/${encodeURIComponent(product.handle)}/`;
    heading.append(link);
    const prices = product.variants.map(v => Number(v.price));
    const price = Math.min(...prices);
    const varies = Math.max(...prices) !== price;
    const formatted = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: snapshot.currency }).format(price);
    const details = element('div', 'card-information');
    details.append(element('div', 'price', (varies ? 'A partir de ' : '') + formatted));
    const available = product.variants.some(v => v.available);
    details.append(element('p', 'card__availability', available ? 'Disponível' : 'Esgotado'));
    info.append(heading, details);
    const action = element('div', 'quick-add');
    const linkClass = scope === 'body' && !editorial
      ? 'manz-catalog-card__link'
      : 'quick-add__submit button button--full-width button--secondary';
    const productLink = element('a', linkClass, 'Ver produto');
    if (editorial || scope === 'body') productLink.append(element('span', '', '→'));
    productLink.href = link.href;
    productLink.setAttribute('aria-label', `Ver produto: ${product.title}`);
    action.append(productLink);
    content.append(info, action);
    card.append(inner, content);
    wrapper.append(card);
    item.append(wrapper);
    return item;
  }

  fetch(dataUrl)
    .then(response => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    })
    .then(async snapshot => {
      let collections = snapshot.collections;
      if (editorial || grid.dataset.storefrontCatalog === 'body') {
        const response = await fetch(new URL('./catalog-settings.json', dataUrl));
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        editorialSettings = await response.json();
        if (editorial) collections = { ...editorialSettings.collections, ...collections };
      }
      const published = new Map(snapshot.products.map(product => [product.handle, product]));
      const sort = editorial && document.querySelector('[data-local-catalog-sort]');

      function render() {
        const params = new URLSearchParams(location.search);
        if (editorial) {
          const selected = params.get('collection');
          scope = selected && collections[selected] ? selected : grid.dataset.storefrontCatalog;
          document.querySelectorAll('[data-catalog-collection]').forEach(link => {
            if (link.dataset.catalogCollection === scope) link.setAttribute('aria-current', 'page');
            else link.removeAttribute('aria-current');
          });
        }
        const handles = collections[scope];
        if (!handles || !snapshot.currency) throw new Error('Catálogo indisponível');
        let order = scope === 'body' && !editorial
          ? [...existing.keys()].filter(handle => handles.includes(handle)).concat(handles.filter(handle => !existing.has(handle)))
          : handles;
        const query = params.get('q')?.trim() || '';
        let products = order.map(handle => published.get(handle)).filter(Boolean);
        if (query) products = products.filter(product => matchesQuery(product, query));
        if (editorial) {
          const selectedSort = params.get('sort_by') || 'soap-first';
          sort.value = [...sort.options].some(option => option.value === selectedSort) ? selectedSort : 'soap-first';
          if (scope === 'all' && sort.value === 'soap-first') {
            const soapHandles = new Set(collections.body || []);
            order = [...handles.filter(handle => soapHandles.has(handle)), ...handles.filter(handle => !soapHandles.has(handle))];
            products = order.map(handle => published.get(handle)).filter(Boolean);
            if (query) products = products.filter(product => matchesQuery(product, query));
          }
          const price = product => Math.min(...product.variants.map(variant => Number(variant.price)));
          if (sort.value === 'price-ascending') products.sort((a, b) => price(a) - price(b));
          if (sort.value === 'price-descending') products.sort((a, b) => price(b) - price(a));
          if (sort.value === 'title-ascending') products.sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'));
          if (sort.value === 'title-descending') products.sort((a, b) => b.title.localeCompare(a.title, 'pt-BR'));
        }
        grid.replaceChildren(...products.map((product, index) => renderCard(product, snapshot, index)));
        grid.setAttribute('aria-busy', 'false');
        const countText = products.length === 1 ? '1 produto' : `${products.length} produtos`;
        if (status) status.textContent = countText;
        const count = document.querySelector('[data-catalog-count]');
        if (count) count.textContent = countText;
        if (queryMessage) {
          queryMessage.hidden = !query;
          queryMessage.textContent = query ? `Resultados para “${query}”` : '';
        }
        if (emptyMessage) {
          emptyMessage.hidden = products.length > 0;
          emptyMessage.textContent = query
            ? `Nenhum produto encontrado para “${query}”.`
            : 'Nenhum produto encontrado nesta categoria.';
        }
      }

      if (editorial) {
        const navigateSort = event => {
          event.preventDefault();
          const url = new URL(location.href);
          if (sort.value === 'soap-first') url.searchParams.delete('sort_by');
          else url.searchParams.set('sort_by', sort.value);
          url.searchParams.delete('page');
          history.pushState(null, '', url.href);
          render();
        };
        sort.addEventListener('change', navigateSort);
        sort.form.addEventListener('submit', navigateSort);
        document.querySelector('.manz-catalog-categories').addEventListener('click', event => {
          const link = event.target.closest('[data-catalog-collection]');
          if (!link || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
          const url = new URL(location.href);
          if (link.dataset.catalogCollection === 'all') url.searchParams.delete('collection');
          else url.searchParams.set('collection', link.dataset.catalogCollection);
          if (sort.value === 'soap-first') url.searchParams.delete('sort_by');
          else url.searchParams.set('sort_by', sort.value);
          url.searchParams.delete('page');
          event.preventDefault();
          history.pushState(null, '', url.href);
          render();
        });
        window.addEventListener('popstate', render);
      }
      render();
    })
    .catch(error => {
      grid.replaceChildren();
      grid.setAttribute('aria-busy', 'false');
      if (status) status.textContent = 'Não foi possível carregar o catálogo nesta prévia. Acesse a loja pelo link abaixo.';
      console.error('Catálogo da prévia:', error.message);
    });
})();
