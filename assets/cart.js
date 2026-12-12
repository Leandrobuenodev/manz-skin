// Agrupa edições da mesma linha e serializa as gravações que substituem seções do Dawn.
const cartWrites = {
  pending: new Map(),
  version: 0,
  needsReview: false,

  schedule(key, write, immediate = false) {
    this.version++;
    this.pending.set(key, write);
    clearTimeout(this.timer);
    if (immediate) this.flush();
    else this.timer = setTimeout(() => this.flush(), ON_CHANGE_DEBOUNCE_TIMER);
  },

  async flush() {
    clearTimeout(this.timer);
    while (this.running || this.pending.size) {
      if (!this.running) {
        const [key, write] = this.pending.entries().next().value;
        this.pending.delete(key);
        this.running = Promise.resolve()
          .then(write)
          .catch(() => {
            if (key !== 'note') this.needsReview = true;
            else if (!this.pending.has(key)) this.retryNote = write;
            const errors = document.getElementById('cart-errors') || document.getElementById('CartDrawer-CartErrors');
            if (errors) errors.textContent = window.cartStrings.error;
          })
          .finally(() => { this.running = null; });
      }
      await this.running;
    }
  },

  async prepareCheckout() {
    // Também dispara o change se a finalização partiu do teclado ou de outro script.
    if (document.activeElement?.matches('.quantity__input')) document.activeElement.blur();
    if (this.retryNote) {
      this.schedule('note', this.retryNote);
      this.retryNote = null;
    }
    await this.flush();
    const ready = !this.needsReview && !this.retryNote;
    this.needsReview = false;
    return ready;
  },
};

class CartRemoveButton extends HTMLElement {
  constructor() {
    super();

    this.addEventListener('click', (event) => {
      event.preventDefault();
      const cartItems = this.closest('cart-items') || this.closest('cart-drawer-items');
      cartItems.updateQuantity(this.dataset.index, 0);
    });
  }
}

customElements.define('cart-remove-button', CartRemoveButton);

class CartItems extends HTMLElement {
  constructor() {
    super();
    this.lineItemStatusElement =
      document.getElementById('shopping-cart-line-item-status') || document.getElementById('CartDrawer-LineItemStatus');

    this.addEventListener('change', (event) => {
      if (event.target.matches('.quantity__input[data-index]')) this.onChange(event);
    });
  }

  cartUpdateUnsubscriber = undefined;

  connectedCallback() {
    this.cartUpdateUnsubscriber = subscribe(PUB_SUB_EVENTS.cartUpdate, (event) => {
      if (event.source === 'cart-items') {
        return;
      }
      this.onCartUpdate();
    });
  }

  disconnectedCallback() {
    if (this.cartUpdateUnsubscriber) {
      this.cartUpdateUnsubscriber();
    }
  }

  onChange(event) {
    const { index, quantityVariantId } = event.target.dataset;
    this.updateQuantity(index, event.target.value, document.activeElement.getAttribute('name'), quantityVariantId);
  }

  onCartUpdate() {
    if (this.tagName === 'CART-DRAWER-ITEMS') {
      fetch(`${routes.cart_url}?section_id=cart-drawer`)
        .then((response) => response.text())
        .then((responseText) => {
          const html = new DOMParser().parseFromString(responseText, 'text/html');
          const selectors = ['cart-drawer-items', '.cart-drawer__footer'];
          for (const selector of selectors) {
            const targetElement = document.querySelector(selector);
            const sourceElement = html.querySelector(selector);
            if (targetElement && sourceElement) {
              targetElement.replaceWith(sourceElement);
            }
          }
        })
        .catch((e) => {
          console.error(e);
        });
    } else {
      fetch(`${routes.cart_url}?section_id=main-cart-items`)
        .then((response) => response.text())
        .then((responseText) => {
          const html = new DOMParser().parseFromString(responseText, 'text/html');
          const sourceQty = html.querySelector('cart-items');
          this.innerHTML = sourceQty.innerHTML;
        })
        .catch((e) => {
          console.error(e);
        });
    }
  }

  getSectionsToRender() {
    return [
      {
        id: 'main-cart-items',
        section: document.getElementById('main-cart-items').dataset.id,
        selector: '.js-contents',
      },
      {
        id: 'cart-icon-bubble',
        section: 'cart-icon-bubble',
        selector: '.shopify-section',
      },
      {
        id: 'cart-live-region-text',
        section: 'cart-live-region-text',
        selector: '.shopify-section',
      },
      {
        id: 'main-cart-footer',
        section: document.getElementById('main-cart-footer').dataset.id,
        selector: '.js-contents',
      },
    ];
  }

  updateQuantity(line, quantity, name, variantId) {
    const input = this.querySelector(`.quantity__input[data-index="${line}"]`);
    const key = input.dataset.lineKey;
    const amount = Number(quantity);
    cartWrites.schedule(key || line, () => {
      // Uma remoção anterior pode ter mudado a posição, inclusive entre variantes iguais.
      const current = key
        ? Array.from(this.querySelectorAll('[data-line-key]')).find((item) => item.dataset.lineKey === key)
        : this.querySelector(`.quantity__input[data-index="${line}"]`);
      if (!current || quantity === '' || !Number.isSafeInteger(amount) || amount < 0) {
        if (current) current.value = current.defaultValue;
        throw new Error('Invalid cart change');
      }
      return this.changeLine(current, amount, name, variantId);
    }, quantity === 0);
  }

  changeLine(quantityElement, quantity, name, variantId) {
    const { index: line, lineKey } = quantityElement.dataset;
    this.enableLoading(line);

    const body = JSON.stringify({
      ...(lineKey ? { id: lineKey } : { line }),
      quantity,
      sections: this.getSectionsToRender().map((section) => section.section),
      sections_url: window.location.pathname,
    });

    return fetch(routes.cart_change_url, { ...fetchConfig(), body, signal: AbortSignal.timeout?.(15000) })
      .then(async (response) => {
        const parsedState = await response.json();
        const items = this.querySelectorAll('.cart-item');

        if (parsedState.errors) {
          cartWrites.needsReview = true;
          quantityElement.value = quantityElement.getAttribute('value');
          this.updateLiveRegions(line, parsedState.errors);
          return;
        }
        if (!response.ok || !Array.isArray(parsedState.items) || !parsedState.sections)
          throw new Error('Invalid cart response');

        this.classList.toggle('is-empty', parsedState.item_count === 0);
        const cartDrawerWrapper = document.querySelector('cart-drawer');
        const cartFooter = document.getElementById('main-cart-footer');

        if (cartFooter) cartFooter.classList.toggle('is-empty', parsedState.item_count === 0);
        if (cartDrawerWrapper) cartDrawerWrapper.classList.toggle('is-empty', parsedState.item_count === 0);

        this.getSectionsToRender().forEach((section) => {
          const elementToReplace =
            document.getElementById(section.id).querySelector(section.selector) || document.getElementById(section.id);
          elementToReplace.innerHTML = this.getSectionInnerHTML(
            parsedState.sections[section.section],
            section.selector
          );
        });
        const updatedItem = parsedState.items[line - 1];
        const updatedValue = updatedItem?.quantity;
        let message = '';
        const removed = items.length > parsedState.items.length && !parsedState.items.some((item) => item.key === lineKey);
        const matched = updatedValue === quantity && String(updatedItem?.variant_id) === quantityElement.dataset.quantityVariantId;
        if (quantity === 0 ? !removed : !matched) {
          cartWrites.needsReview = true;
          if (typeof updatedValue === 'undefined') {
            message = window.cartStrings.error;
          } else {
            message = window.cartStrings.quantityError.replace('[quantity]', updatedValue);
          }
        }
        this.updateLiveRegions(line, message);

        const lineItem =
          document.getElementById(`CartItem-${line}`) || document.getElementById(`CartDrawer-Item-${line}`);
        if (lineItem && lineItem.querySelector(`[name="${name}"]`)) {
          cartDrawerWrapper
            ? trapFocus(cartDrawerWrapper, lineItem.querySelector(`[name="${name}"]`))
            : lineItem.querySelector(`[name="${name}"]`).focus();
        } else if (parsedState.item_count === 0 && cartDrawerWrapper) {
          trapFocus(cartDrawerWrapper.querySelector('.drawer__inner-empty'), cartDrawerWrapper.querySelector('a'));
        } else if (document.querySelector('.cart-item') && cartDrawerWrapper) {
          trapFocus(cartDrawerWrapper, document.querySelector('.cart-item__name'));
        }

        publish(PUB_SUB_EVENTS.cartUpdate, { source: 'cart-items', cartData: parsedState, variantId: variantId });
      })
      .catch((error) => {
        quantityElement.value = quantityElement.defaultValue;
        throw error;
      })
      .finally(() => {
        this.disableLoading(line);
      });
  }

  updateLiveRegions(line, message) {
    const lineItemError =
      document.getElementById(`Line-item-error-${line}`) || document.getElementById(`CartDrawer-LineItemError-${line}`);
    if (lineItemError) lineItemError.querySelector('.cart-item__error-text').textContent = message;

    this.lineItemStatusElement.setAttribute('aria-hidden', true);

    const cartStatus =
      document.getElementById('cart-live-region-text') || document.getElementById('CartDrawer-LiveRegionText');
    cartStatus.setAttribute('aria-hidden', false);

    setTimeout(() => {
      cartStatus.setAttribute('aria-hidden', true);
    }, 1000);
  }

  getSectionInnerHTML(html, selector) {
    return new DOMParser().parseFromString(html, 'text/html').querySelector(selector).innerHTML;
  }

  enableLoading(line) {
    const mainCartItems = document.getElementById('main-cart-items') || document.getElementById('CartDrawer-CartItems');
    mainCartItems.classList.add('cart__items--disabled');

    const cartItemElements = this.querySelectorAll(`#CartItem-${line} .loading__spinner`);
    const cartDrawerItemElements = this.querySelectorAll(`#CartDrawer-Item-${line} .loading__spinner`);

    [...cartItemElements, ...cartDrawerItemElements].forEach((overlay) => overlay.classList.remove('hidden'));

    document.activeElement.blur();
    this.lineItemStatusElement.setAttribute('aria-hidden', false);
  }

  disableLoading(line) {
    const mainCartItems = document.getElementById('main-cart-items') || document.getElementById('CartDrawer-CartItems');
    mainCartItems.classList.remove('cart__items--disabled');

    const cartItemElements = this.querySelectorAll(`#CartItem-${line} .loading__spinner`);
    const cartDrawerItemElements = this.querySelectorAll(`#CartDrawer-Item-${line} .loading__spinner`);

    cartItemElements.forEach((overlay) => overlay.classList.add('hidden'));
    cartDrawerItemElements.forEach((overlay) => overlay.classList.add('hidden'));
  }
}

customElements.define('cart-items', CartItems);

if (!customElements.get('cart-note')) {
  customElements.define(
    'cart-note',
    class CartNote extends HTMLElement {
      constructor() {
        super();

        const queueNote = (event) => {
          const note = event.target.value;
          if (this.lastNote === note) return;
          this.lastNote = note;
          cartWrites.retryNote = null;
          cartWrites.schedule('note', async () => {
            const response = await fetch(routes.cart_update_url, {
              ...fetchConfig(), body: JSON.stringify({ note }), signal: AbortSignal.timeout?.(15000),
            });
            const cart = await response.json();
            if (!response.ok || cart.errors || !('note' in cart) || (cart.note ?? '').replace(/\r\n/g, '\n') !== note) {
              throw new Error('Cart note not saved');
            }
          });
        };
        this.addEventListener('input', queueNote);
        this.addEventListener('change', queueNote);
      }
    }
  );
}
