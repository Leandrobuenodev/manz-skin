(() => {
  const previewRoutes = {
    home: '/',
    soaps: '/sabonetes/',
    'all-products': '/todos-os-produtos/',
    cart: '/cart/',
    tracking: '/pages/rastreamento-de-pedidos/',
    about: '/quem-somos/'
  };

  const pendingDescriptions = {
    'product-details': 'As páginas individuais de produto ainda não têm prévia HTML local. Os templates Liquid não são renderizados pelo servidor estático.',
    accessories: 'A página local de acessórios ainda está pendente.',
    treatments: 'A página local de tratamentos ainda está pendente.',
    tracking: 'A página de rastreamento existe no tema Liquid, mas ainda não tem prévia renderizada neste servidor estático.',
    'privacy-policy': 'A política de privacidade é conteúdo nativo da Shopify e não tem prévia local. O conteúdo arquivado contém campos pendentes e não foi duplicado aqui.',
    'refund-policy': 'A política de devolução e trocas é conteúdo nativo da Shopify e não tem prévia local.',
    'shipping-policy': 'A política de frete é conteúdo nativo da Shopify e não tem prévia local; o inventário registra campos pendentes de revisão.',
    'terms-of-service': 'Os termos são conteúdo nativo da Shopify e não têm prévia local. Nenhum texto legal foi copiado para esta demonstração.',
    'personal-data': 'A página de dados pessoais depende de uma página e de um formulário Shopify; não existe uma prévia local segura.'
  };

  const status = document.createElement('div');
  status.className = 'local-preview-status';
  status.id = 'LocalPreviewStatus';
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  status.hidden = true;
  document.body.append(status);

  function showStatus(message) {
    status.textContent = message;
    status.hidden = false;
    window.clearTimeout(status.hideTimer);
    status.hideTimer = window.setTimeout(() => { status.hidden = true; }, 8000);
  }

  document.querySelectorAll('[data-local-route]').forEach((link) => {
    const route = link.dataset.localRoute;
    if (previewRoutes[route]) {
      link.href = previewRoutes[route];
      return;
    }
    link.href = '#local-preview-pending';
    link.setAttribute('aria-disabled', 'true');
    link.setAttribute('title', 'Prévia local pendente');
    link.dataset.localPreviewPending = 'true';
  });

  document.querySelectorAll('.header__icon--cart').forEach((link) => {
    link.href = previewRoutes.cart;
  });

  document.querySelectorAll('.header__icon--account, [data-local-account]').forEach((link) => {
    link.href = '#local-account-pending';
    link.dataset.localAccount = 'true';
    link.setAttribute('aria-label', 'Conta: acesso a validar na Shopify');
  });

  document.addEventListener('click', (event) => {
    const back = event.target.closest('[data-local-back]');
    if (back && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey && event.button === 0) {
      let previous;
      try {
        previous = document.referrer ? new URL(document.referrer) : null;
      } catch {
        previous = null;
      }
      if (previous && previous.origin === location.origin && previous.href !== location.href && history.length > 1) {
        event.preventDefault();
        history.back();
        return;
      }
    }

    const account = event.target.closest('[data-local-account]');
    if (account) {
      event.preventDefault();
      showStatus('O acesso à conta precisa ser validado na Shopify.');
      return;
    }

    const link = event.target.closest('[data-local-preview-pending="true"]');
    if (!link) return;
    event.preventDefault();
    const destination = link.dataset.localRoute;
    showStatus(`Prévia pendente — ${pendingDescriptions[destination] || 'este destino ainda não está disponível localmente.'}`);
  });

  const searchForms = Array.from(document.querySelectorAll('.header__search form[role="search"]'));
  if (!searchForms.length) return;

  const snapshotPromise = fetch('/local-preview/catalog/catalog-data.json')
    .then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    })
    .then((snapshot) => snapshot.products || [])
    .catch(() => null);

  const normalize = (value) => String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('pt-BR');

  function catalogSearchUrl(query) {
    const url = new URL(previewRoutes['all-products'], window.location.origin);
    if (query.trim()) url.searchParams.set('q', query.trim());
    return `${url.pathname}${url.search}`;
  }

  searchForms.forEach((form, index) => {
    form.action = previewRoutes['all-products'];
    const input = form.querySelector('input[name="q"]');
    const field = form.querySelector('.field');
    if (!input || !field) return;

    const currentQuery = new URLSearchParams(window.location.search).get('q');
    if (currentQuery && window.location.pathname === previewRoutes['all-products']) input.value = currentQuery;

    const suggestions = document.createElement('div');
    suggestions.className = 'manz-local-search-suggestions';
    suggestions.id = `ManzLocalSearchSuggestions-${index + 1}`;
    suggestions.setAttribute('role', 'region');
    suggestions.setAttribute('aria-label', 'Sugestões de produtos');
    suggestions.hidden = true;
    form.append(suggestions);
    input.setAttribute('aria-controls', suggestions.id);
    input.setAttribute('aria-expanded', 'false');
    input.setAttribute('aria-autocomplete', 'list');
    input.autocomplete = 'off';

    let requestId = 0;
    const closeSuggestions = () => {
      suggestions.hidden = true;
      suggestions.replaceChildren();
      input.setAttribute('aria-expanded', 'false');
    };

    const renderSuggestions = (products, query) => {
      suggestions.replaceChildren();
      if (products === null) {
        suggestions.textContent = 'Não foi possível carregar as sugestões nesta prévia.';
        suggestions.setAttribute('role', 'status');
      } else if (!products.length) {
        suggestions.textContent = `Nenhum produto encontrado para “${query}”.`;
        suggestions.setAttribute('role', 'status');
      } else {
        suggestions.setAttribute('role', 'region');
        const heading = document.createElement('p');
        heading.className = 'manz-local-search-suggestions__heading';
        heading.textContent = 'Sugestões';
        suggestions.append(heading);

        products.forEach((product) => {
          const link = document.createElement('a');
          link.className = 'manz-local-search-suggestion';
          link.href = catalogSearchUrl(product.title);
          link.setAttribute('aria-label', `Ver resultados para ${product.title}`);

          const imageSource = product.images?.find((image) => image?.src)?.src;
          if (imageSource) {
            const image = document.createElement('img');
            image.src = imageSource;
            image.alt = '';
            image.loading = 'eager';
            image.decoding = 'async';
            link.append(image);
          }

          const title = document.createElement('span');
          title.className = 'manz-local-search-suggestion__title';
          title.textContent = product.title;
          link.append(title);
          suggestions.append(link);
        });
      }
      suggestions.hidden = false;
      input.setAttribute('aria-expanded', 'true');
    };

    const updateSuggestions = async () => {
      const query = input.value.trim();
      const thisRequest = ++requestId;
      if (!query) {
        closeSuggestions();
        return;
      }

      const products = await snapshotPromise;
      if (thisRequest !== requestId || !input.value.trim()) return;
      if (!products) {
        renderSuggestions(null, query);
        return;
      }

      const normalizedQuery = normalize(query);
      const matches = products
        .filter((product) => {
          const searchable = [
            product.title,
            product.handle,
            ...(product.variants || []).map((variant) => variant.title)
          ].map(normalize).join(' ');
          return normalizedQuery.split(/\s+/).every((term) => searchable.includes(term));
        })
        .sort((first, second) => {
          const score = (product) => normalize(product.title).startsWith(normalizedQuery) ? 0 : 1;
          return score(first) - score(second) || first.title.localeCompare(second.title, 'pt-BR');
        })
        .slice(0, 6);

      renderSuggestions(matches, query);
    };

    input.addEventListener('input', updateSuggestions);
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') closeSuggestions();
    });
    form.addEventListener('submit', (event) => {
      if (!input.value.trim()) event.preventDefault();
    });

    const details = form.closest('.header__search')?.querySelector('details');
    details?.addEventListener('toggle', () => {
      if (!details.open) closeSuggestions();
    });
    form.closest('.header__search')?.querySelector('.search-modal__close-button')?.addEventListener('click', closeSuggestions);
  });
})();
