(() => {
  const page = document.querySelector('.manz-product-preview__layout');
  if (!page) return;
  const handle = decodeURIComponent(location.pathname.replace(/\/+$/, '').split('/').pop() || '');
  const title = document.querySelector('#ManzProductTitle');
  const image = document.querySelector('#ManzProductImage');
  const price = document.querySelector('#ManzProductPrice');
  const feedback = document.querySelector('#ManzProductFeedback');
  const quantityOutput = document.querySelector('#ManzProductQuantity');
  const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  const cartKey = 'manz-local-preview-cart-v1';
  let productData;
  let selectedVariant;
  let quantity = 1;

  const updateBubble = (count) => {
    const cart = document.querySelector('.header__icon--cart');
    if (!cart) return;
    let bubble = cart.querySelector('.cart-count-bubble');
    if (!count) { bubble?.remove(); return; }
    if (!bubble) { bubble = document.createElement('div'); bubble.className = 'cart-count-bubble'; cart.append(bubble); }
    bubble.innerHTML = `<span aria-hidden="true">${count}</span><span class="visually-hidden">${count} produtos no carrinho</span>`;
  };

  document.querySelectorAll('[data-quantity]').forEach((button) => button.addEventListener('click', () => {
    quantity = Math.max(1, quantity + (button.dataset.quantity === 'plus' ? 1 : -1));
    quantityOutput.value = String(quantity);
    quantityOutput.textContent = String(quantity);
  }));

  document.querySelector('#ManzAddToCart').addEventListener('click', () => {
    if (!selectedVariant?.available) return;
    let items = [];
    try { items = JSON.parse(localStorage.getItem(cartKey) || '[]'); } catch { items = []; }
    const line = items.find((item) => String(item.variantId) === String(selectedVariant.id));
    if (line) line.quantity = (Number(line.quantity) || 0) + quantity;
    else items.push({ variantId: selectedVariant.id, productId: productData.id, quantity });
    localStorage.setItem(cartKey, JSON.stringify(items));
    updateBubble(items.reduce((sum, item) => sum + Number(item.quantity || 0), 0));
    feedback.textContent = `${quantity} ${quantity === 1 ? 'unidade adicionada' : 'unidades adicionadas'} ao carrinho de demonstração.`;
  });

  Promise.all([
    fetch('/local-preview/catalog/catalog-data.json').then((response) => { if (!response.ok) throw new Error(); return response.json(); }),
    fetch('/local-preview/catalog/catalog-settings.json').then((response) => response.ok ? response.json() : {})
  ]).then(([catalog, settings]) => {
    productData = catalog.products?.find((item) => item.handle === handle);
    if (!productData) throw new Error('Produto não encontrado');
    title.textContent = productData.title;
    document.querySelector('#ManzBreadcrumbProduct').textContent = productData.title;
    document.title = `${productData.title} | Manz Skin`;
    const editorialImage = settings.editorialImages?.[handle] || settings.newSoapImages?.[handle];
    const localEditorialImage = editorialImage === 'manz-soap-photo-pink-clay-lavender.jpg'
      ? '/local-preview/soaps/assets/manz-soap-product-lavender-clay.jpg'
      : editorialImage ? `/assets/${editorialImage}` : null;
    const originalPhotos = (productData.images || []).map((item) => item?.src).filter(Boolean);
    const sources = localEditorialImage ? [localEditorialImage, ...originalPhotos.slice(1)] : originalPhotos;
    if (sources.length) image.src = sources[0];
    else image.closest('.manz-product-preview__gallery').hidden = true;
    image.alt = productData.title;
    const thumbs = document.querySelector('#ManzProductThumbs');
    thumbs.replaceChildren(...sources.map((src, index) => {
      const button = document.createElement('button'); button.type = 'button'; button.className = 'manz-product-preview__thumb'; button.setAttribute('aria-label', `Ver imagem ${index + 1}`); button.setAttribute('aria-current', index === 0 ? 'true' : 'false');
      const thumb = document.createElement('img'); thumb.src = src; thumb.alt = ''; button.append(thumb);
      button.addEventListener('click', () => { image.src = src; thumbs.querySelectorAll('button').forEach((item) => item.setAttribute('aria-current', item === button ? 'true' : 'false')); });
      return button;
    }));
    const addButton = document.querySelector('#ManzAddToCart');
    const selectVariant = (variant) => {
      selectedVariant = variant;
      price.textContent = variant ? money.format(Number(variant.price)) : '';
      addButton.disabled = !variant?.available;
      addButton.textContent = variant?.available ? 'Adicionar ao carrinho' : 'Indisponível no momento';
      feedback.textContent = '';
    };
    selectVariant(productData.variants?.find((variant) => variant.available) || productData.variants?.[0]);
    const variantsFieldset = document.querySelector('#ManzProductVariants');
    const realVariants = (productData.variants || []).filter((variant) => variant.title && variant.title !== 'Default Title');
    if (realVariants.length > 1) {
      variantsFieldset.hidden = false;
      variantsFieldset.replaceChildren(Object.assign(document.createElement('legend'), { textContent: 'Selecione uma variação' }));
      realVariants.forEach((variant) => {
        const label = document.createElement('label');
        const input = document.createElement('input'); input.type = 'radio'; input.name = 'product-variant'; input.value = variant.id; input.checked = variant.id === selectedVariant?.id;
        input.addEventListener('change', () => selectVariant(variant));
        const text = document.createElement('span'); text.textContent = variant.title;
        label.append(input, text); variantsFieldset.append(label);
      });
    }
    let count = 0;
    try { count = JSON.parse(localStorage.getItem(cartKey) || '[]').reduce((sum, item) => sum + Number(item.quantity || 0), 0); } catch { count = 0; }
    updateBubble(count);
    page.setAttribute('aria-busy', 'false');
  }).catch(() => {
    title.textContent = 'Produto não encontrado';
    feedback.textContent = 'Volte ao catálogo para escolher outro produto.';
    page.setAttribute('aria-busy', 'false');
  });
})();
