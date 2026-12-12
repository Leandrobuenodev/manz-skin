// Runs the real Dawn source with DOM/network boundaries stubbed; not a Shopify session.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
function harness(response, reject = false) {
  const types = new Map(), calls = [], classes = [], messages = [];
  const quantity = {
    value: '3', defaultValue: '1', getAttribute: () => '1',
    dataset: { index: '1', lineKey: '123:abc', quantityVariantId: '123' },
  };
  const errors = { textContent: '' };
  const footer = { classList: { toggle: (...args) => classes.push(args) } };
  const document = {
    getElementById: id => id === 'Quantity-1' ? quantity : id === 'cart-errors' ? errors : id === 'main-cart-footer' ? footer : null,
    querySelectorAll: () => [], querySelector: () => null,
  };
  const context = { HTMLElement: class {}, customElements: { define: (n, c) => types.set(n, c), get: n => types.get(n) },
    document, window: { location: { pathname: '/pt/cart' }, cartStrings: { error: 'Falha de rede', quantityError: 'Limite: [quantity]' } },
    routes: { cart_change_url: '/pt/cart/change.js' }, fetchConfig: () => ({ method: 'POST' }),
    fetch: async (url, config) => {
      calls.push({ url, body: JSON.parse(config.body) });
      if (reject) throw Error('network');
      return { ok: !response.errors, json: async () => response };
    },
    AbortSignal, setTimeout, clearTimeout, ON_CHANGE_DEBOUNCE_TIMER: 300,
    publish: () => {}, PUB_SUB_EVENTS: { cartUpdate: 'cartUpdate' } };
  vm.runInNewContext(fs.readFileSync('assets/cart.js', 'utf8'), context);
  const cart = Object.create(types.get('cart-items').prototype);
  Object.assign(cart, { enableLoading() {}, disableLoading() {}, getSectionsToRender: () => [],
    updateLiveRegions: (line, message) => messages.push({ line, message }),
    classList: { toggle: (...args) => classes.push(args) }, querySelector: () => quantity,
    querySelectorAll: () => [quantity] });
  return { cart, calls, classes, messages, quantity, errors, settle: () => vm.runInNewContext('cartWrites.flush()', context) };
}
test('Dawn uses the configured localized change route and sends quantity and section URL', async () => {
  const h = harness({ item_count: 3, items: [{ quantity: 3, variant_id: 123 }], sections: {} });
  h.cart.updateQuantity(1, 3, 'updates[]'); await h.settle();
  assert.equal(h.calls[0].url, '/pt/cart/change.js');
  assert.equal(h.calls[0].body.id, '123:abc');
  assert.equal(h.calls[0].body.quantity, 3);
  assert.equal(h.calls[0].body.sections_url, '/pt/cart');
});
test('Dawn restores quantity and exposes a server inventory error', async () => {
  const h = harness({ errors: 'Estoque insuficiente' });
  h.cart.updateQuantity(1, 3); await h.settle();
  assert.equal(h.quantity.value, '1');
  assert.equal(h.messages[0].message, 'Estoque insuficiente');
});
test('Dawn marks both cart and summary empty after removal response', async () => {
  const h = harness({ item_count: 0, items: [], sections: {} });
  h.cart.updateQuantity(1, 0); await h.settle();
  assert.equal(h.calls[0].body.quantity, 0);
  assert.equal(h.classes.length, 2);
  for (const [name, value] of h.classes) { assert.equal(name, 'is-empty'); assert.equal(value, true); }
});
test('Dawn reports a rejected network request', async () => {
  const h = harness(null, true);
  h.cart.updateQuantity(1, 2); await h.settle();
  assert.equal(h.errors.textContent, 'Falha de rede');
});
