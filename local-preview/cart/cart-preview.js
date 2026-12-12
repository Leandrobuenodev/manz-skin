(() => {
  const CART_KEY = 'manz-local-preview-cart-v1';
  const NOTE_KEY = 'manz-local-preview-cart-note-v1';
  const root = document.querySelector('#ManzPreviewCart');
  const rows = document.querySelector('#ManzPreviewCartItems');
  const recommendations = document.querySelector('#ManzPreviewRecommendations');
  const total = document.querySelector('#ManzPreviewCartTotal');
  const note = document.querySelector('#Cart-note');
  const footer = document.querySelector('#main-cart-footer');
  const clearCartButton = document.querySelector('#ManzPreviewClearCart');
  if (!root || !rows || !total || !note || !footer) return;

  const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  const readCart = () => {
    try {
      const value = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
      return Array.isArray(value) ? value : [];
    } catch {
      return [];
    }
  };
  const writeCart = (items) => localStorage.setItem(CART_KEY, JSON.stringify(items));
  const makeCell = (className) => {
    const cell = document.createElement('td');
    cell.className = className;
    return cell;
  };

  const updateCartBubble = (count) => {
    const bubble = document.querySelector('#cart-icon-bubble, .header__icon--cart');
    if (!bubble) return;
    let countBubble = bubble.querySelector('.cart-count-bubble');
    if (!count) {
      countBubble?.remove();
      return;
    }
    if (!countBubble) {
      countBubble = document.createElement('div');
      countBubble.className = 'cart-count-bubble';
      bubble.append(countBubble);
    }
    countBubble.replaceChildren();
    if (count < 100) {
      const visible = document.createElement('span');
      visible.setAttribute('aria-hidden', 'true');
      visible.textContent = String(count);
      countBubble.append(visible);
    }
    const accessible = document.createElement('span');
    accessible.className = 'visually-hidden';
    accessible.textContent = `${count} produtos no carrinho`;
    countBubble.append(accessible);
  };

  note.value = localStorage.getItem(NOTE_KEY) || '';
  note.addEventListener('input', () => localStorage.setItem(NOTE_KEY, note.value));

  Promise.all([
    fetch('/local-preview/catalog/catalog-data.json').then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    }),
    fetch('/local-preview/catalog/catalog-settings.json').then((response) => response.ok ? response.json() : {})
  ]).then(([catalog, settings]) => {
    const products = catalog.products || [];
    const recommendationHandles = [
      'argila-vermelha-manteiga-de-karite-laranja-doce',
      'argila-rosa-manteiga-de-cacau-lavanda',
      'sabonete-verde',
      'sabonete-preto'
    ];
    const editorialPhotos = {
      'argila-vermelha-manteiga-de-karite-laranja-doce': 'manz-soap-editorial-red-clay.png',
      'argila-rosa-manteiga-de-cacau-lavanda': 'manz-soap-editorial-pink-clay.png',
      'sabonete-verde': 'manz-soap-editorial-green-clay.png',
      'sabonete-preto': 'manz-soap-photo-black-charcoal-rosemary.jpg'
    };
    const renderRecommendations = () => {
      if (!recommendations) return;
      const cards = recommendationHandles.map((handle) => {
        const product = products.find((candidate) => candidate.handle === handle);
        const variant = product?.variants?.find((candidate) => candidate.available);
        if (!product || !variant) return null;
        const card = document.createElement('article');
        card.className = 'manz-cart-recommendation-card';
        card.dataset.productId = product.id;
        card.dataset.variantId = variant.id;

        const imageLink = document.createElement('a');
        imageLink.className = 'manz-cart-recommendation-card__image';
        imageLink.href = `/products/${product.handle}/`;
        imageLink.tabIndex = -1;
        imageLink.setAttribute('aria-hidden', 'true');
        const image = document.createElement('img');
        image.src = `/assets/${editorialPhotos[handle] || settings.editorialImages?.[handle] || product.images?.[0]?.src || ''}`;
        image.alt = product.title;
        image.loading = 'lazy';
        imageLink.append(image);

        const details = document.createElement('div');
        details.className = 'manz-cart-recommendation-card__details';
        const title = document.createElement('a');
        title.className = 'manz-cart-recommendation-card__title';
        title.href = `/products/${product.handle}/`;
        title.textContent = product.title;
        const price = document.createElement('div');
        price.className = 'manz-cart-recommendation-card__price';
        price.textContent = money.format(Number(variant.price) || 0);
        const button = document.createElement('button');
        button.className = 'manz-cart-recommendation-card__add';
        button.type = 'button';
        button.dataset.action = 'add-recommendation';
        button.textContent = 'Adicionar';
        button.setAttribute('aria-label', `Adicionar ${product.title} ao carrinho`);
        details.append(title, price, button);
        card.append(imageLink, details);
        return card;
      }).filter(Boolean);
      recommendations.replaceChildren(...cards);
    };

    recommendations?.addEventListener('click', (event) => {
      const button = event.target.closest('[data-action="add-recommendation"]');
      if (!button) return;
      const card = button.closest('.manz-cart-recommendation-card');
      const variantId = card?.dataset.variantId;
      const productId = card?.dataset.productId;
      const items = readCart();
      const line = items.find((item) => String(item.variantId) === String(variantId));
      if (line) line.quantity = (Number(line.quantity) || 1) + 1;
      else items.push({ productId, variantId, quantity: 1 });
      writeCart(items);
      render();
    });

    const render = () => {
      const items = readCart().map((line) => {
        const product = products.find((candidate) => String(candidate.id) === String(line.productId))
          || products.find((candidate) => candidate.variants?.some((variant) => String(variant.id) === String(line.variantId)));
        const variant = product?.variants?.find((candidate) => String(candidate.id) === String(line.variantId));
        const quantity = Math.max(1, Number.parseInt(line.quantity, 10) || 1);
        if (!product || !variant || !variant.available) return null;
        return { product, variant, quantity, price: Number(variant.price) || 0 };
      }).filter(Boolean);

      rows.replaceChildren();
      let subtotal = 0;
      items.forEach(({ product, variant, quantity, price }, index) => {
        const lineTotal = price * quantity;
        subtotal += lineTotal;
        const image = product.images?.find((candidate) => candidate?.src)?.src;
        const localImage = settings.editorialImages?.[product.handle] || settings.newSoapImages?.[product.handle];
        const row = document.createElement('tr');
        row.className = 'cart-item';
        row.id = `ManzPreviewCartItem-${index + 1}`;
        row.dataset.variantId = variant.id;

        const media = makeCell('cart-item__media');
        const mediaBox = document.createElement('div');
        mediaBox.className = 'cart-item__image-container';
        const photo = document.createElement('img');
        photo.className = 'cart-item__image';
        photo.alt = product.title;
        photo.loading = 'lazy';
        photo.src = localImage ? `/assets/${localImage}` : (image || '');
        mediaBox.append(photo);
        media.append(mediaBox);

        const details = makeCell('cart-item__details');
        const name = document.createElement('a');
        name.className = 'cart-item__name h4 break';
        name.href = `/products/${product.handle}/`;
        name.textContent = product.title;
        const unit = document.createElement('div');
        unit.className = 'product-option';
        unit.textContent = money.format(price);
        details.append(name, unit);
        if (variant.title && variant.title !== 'Default Title') {
          const option = document.createElement('div');
          option.className = 'product-option';
          option.textContent = variant.title;
          details.append(option);
        }

        const mobileTotal = makeCell('cart-item__totals right medium-hide large-up-hide');
        const mobilePrice = document.createElement('span');
        mobilePrice.className = 'price price--end';
        mobilePrice.textContent = money.format(lineTotal);
        mobileTotal.append(mobilePrice);

        const quantityCell = makeCell('cart-item__quantity');
        const quantityWrapper = document.createElement('div');
        quantityWrapper.className = 'cart-item__quantity-wrapper';
        const quantityControl = document.createElement('div');
        quantityControl.className = 'quantity cart-quantity';
        const minus = document.createElement('button');
        minus.className = 'quantity__button';
        minus.type = 'button';
        minus.dataset.action = 'decrease';
        minus.setAttribute('aria-label', `Diminuir quantidade de ${product.title}`);
        minus.textContent = '−';
        minus.disabled = false;
        const input = document.createElement('input');
        input.className = 'quantity__input';
        input.type = 'number';
        input.min = '1';
        input.step = '1';
        input.value = String(items[index].quantity);
        input.dataset.quantityVariantId = variant.id;
        input.dataset.action = 'set-quantity';
        input.setAttribute('aria-label', `Quantidade de ${product.title}`);
        const plus = document.createElement('button');
        plus.className = 'quantity__button';
        plus.type = 'button';
        plus.dataset.action = 'increase';
        plus.setAttribute('aria-label', `Aumentar quantidade de ${product.title}`);
        plus.textContent = '+';
        quantityControl.append(minus, input, plus);

        const remove = document.createElement('button');
        remove.className = 'button button--tertiary';
        remove.type = 'button';
        remove.dataset.action = 'remove';
        remove.setAttribute('aria-label', `Remover ${product.title}`);
        remove.textContent = '×';
        const removeElement = document.createElement('cart-remove-button');
        removeElement.append(remove);
        quantityWrapper.append(quantityControl, removeElement);
        quantityCell.append(quantityWrapper);

        const totalCell = makeCell('cart-item__totals right small-hide');
        const totalPrice = document.createElement('span');
        totalPrice.className = 'price price--end';
        totalPrice.textContent = money.format(lineTotal);
        totalCell.append(totalPrice);

        row.append(media, details, mobileTotal, quantityCell, totalCell);
        rows.append(row);
      });

      const empty = items.length === 0;
      root.classList.toggle('is-empty', empty);
      footer.classList.toggle('is-empty', empty);
      document.querySelector('#cart')?.classList.toggle('critical-hidden', empty);
      if (empty) {
        note.value = '';
        localStorage.removeItem(NOTE_KEY);
      }
      total.textContent = money.format(subtotal);
      if (clearCartButton) clearCartButton.hidden = empty;
      updateCartBubble(items.reduce((count, item) => count + item.quantity, 0));
    };

    rows.addEventListener('click', (event) => {
      const button = event.target.closest('[data-action]');
      if (!button) return;
      const action = button.dataset.action;
      const variantId = button.closest('.cart-item')?.dataset.variantId;
      const items = readCart();
      const line = items.find((item) => String(item.variantId) === String(variantId));
      if (!line) return;
      if (action === 'remove') writeCart(items.filter((item) => String(item.variantId) !== String(variantId)));
      if (action === 'increase') line.quantity = (Number(line.quantity) || 1) + 1;
      if (action === 'decrease') {
        line.quantity = (Number(line.quantity) || 1) - 1;
        if (line.quantity <= 0) {
          writeCart(items.filter((item) => String(item.variantId) !== String(variantId)));
          render();
          return;
        }
      }
      if (action !== 'remove') writeCart(items);
      render();
    });

    rows.addEventListener('change', (event) => {
      if (event.target.dataset.action !== 'set-quantity') return;
      const variantId = event.target.dataset.quantityVariantId;
      const line = readCart().find((item) => String(item.variantId) === String(variantId));
      if (!line) return;
      line.quantity = Math.max(1, Number.parseInt(event.target.value, 10) || 1);
      const items = readCart();
      const updated = items.find((item) => String(item.variantId) === String(variantId));
      if (updated) updated.quantity = line.quantity;
      writeCart(items);
      render();
    });

    clearCartButton?.addEventListener('click', () => {
      writeCart([]);
      render();
    });

    renderRecommendations();
    render();
    root.setAttribute('aria-busy', 'false');
  }).catch(() => {
    root.setAttribute('aria-busy', 'false');
  });
})();
