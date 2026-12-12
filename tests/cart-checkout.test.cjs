// node --test tests/cart-checkout.test.cjs
// Chrome executa o JS do tema. O HTML de seções e todos os serviços são simulados.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { chromium, expect } = require('@playwright/test');
const read = (file) => readFileSync(file, 'utf8');
const yampi = read('snippets/YampiSnippet.liquid').split("<script type='text/javascript'>")[1].split('</script>')[0]
  .replace('{{ template.name }}', 'cart').replace('{{ shop.permanent_domain }}', 'loja.myshopify.com');
const recommendation = read('snippets/manz-cart-recommendations.liquid').match(/<product-form[\s\S]*?<\/product-form>/)[0]
  .replace(/{%- form .*?-%}/, '<form action="/cart/add" method="post">').replace('{%- endform -%}', '</form>')
  .replace('{{ recommendation_variant.id }}', '907')
  .replace("{% render 'loading-spinner' %}", read('snippets/loading-spinner.liquid').split('<div class="').at(-1)
    .replace(/^.*?">/, '<div class="loading__spinner hidden">'));
const scripts = ['constants', 'pubsub', 'global', 'cart', 'product-form']
  .map((name) => '<script>' + read('assets/' + name + '.js') + '</script>').join('\n');
const css = ['base', 'component-loading-spinner', 'component-cart', 'manz-cart']
  .map((name) => read('assets/' + name + '.css')).join('\n');

let browser;
before(async () => { browser = await chromium.launch({ channel: 'chrome' }); });
after(async () => { await browser?.close(); });

const line = (variant, key = String(variant)) => ({
  key: variant + ':' + key, product_id: 33, variant_id: variant, quantity: 1, properties: { tipo: key },
  price: 1000, discounts: [{ title: 'Oferta', amount: 100 }],
});
function snapshot(state) {
  const items = state.items.map((item) => ({ ...item, final_line_price: item.quantity * 900 }));
  const count = items.reduce((n, item) => n + item.quantity, 0);
  return { items, item_count: count, note: state.note, currency: 'BRL', total_price: count * 900,
    total_discount: count * 100, cart_level_discount_applications: [{ title: 'Oferta' }] };
}
function sections(cart) {
  return {
    items: `<div class="js-contents">${cart.items.map((item, i) => `
      <div id="CartItem-${i+1}" class="cart-item">
        <input type="number" class="quantity__input" id="Quantity-${i+1}" name="updates[]" data-index="${i+1}"
          data-line-key="${item.key}" data-quantity-variant-id="${item.variant_id}" value="${item.quantity}"
          data-product-id="${item.product_id}" data-line-price="${item.final_line_price}">
        <cart-remove-button data-index="${i+1}"><a href="/remove">Remover</a></cart-remove-button>
        <div id="Line-item-error-${i+1}"><span class="cart-item__error-text"></span></div>
      </div>`).join('')}</div>`,
    footer: `<div class="js-contents"><span data-cart-total="${cart.total_price}" data-cart-discount="${cart.total_discount}">${cart.total_price}</span></div>`,
    'cart-icon-bubble': `<div class="shopify-section">${cart.item_count}</div>`,
    'cart-live-region-text': '<div class="shopify-section"></div>',
  };
}
function html(cart) {
  const parts = sections(cart);
  const empty = cart.item_count ? '' : 'is-empty';
  return `<!doctype html><style>${css}</style><body class="manz-cart-page">
    <div id="cart-icon-bubble"></div><main id="MainContent">
    <cart-items class="${empty}">
      <div class="cart__warnings"><section class="manz-cart-recommendations">
        <div class="manz-cart-recommendation-card">${recommendation}</div>
      </section></div>
      <form id="cart"><div id="main-cart-items" data-id="items">${parts.items}</div>
      <p id="shopping-cart-line-item-status"></p><p id="cart-live-region-text"></p></form>
    </cart-items>
    <div id="main-cart-footer" class="${empty}" data-id="footer"><div class="cart__footer">
      <cart-note><textarea id="Cart-note">${cart.note ?? ''}</textarea></cart-note>${parts.footer}
      <button class="cart__checkout-button" type="button" onclick="yampiClick()" ${empty ? 'disabled' : ''}>Finalizar</button>
      <div id="cart-errors" role="alert"></div>
    </div></div></main><div class="yampi-loader" style="display:none">Aguarde</div>
    <div id="yampiPurchaseConfirmationWrapper"><button id="yampiPurchaseConfirmationButton" onclick="yampiClick()"></button></div>
    <script>window.routes={cart_change_url:'/cart/change.js',cart_update_url:'/cart/update.js',cart_add_url:'/cart/add.js',cart_url:'/cart'};
    window.cartStrings={error:'Erro no carrinho',quantityError:'Limite: [quantity]'}</script>
    <script>${yampi}</script>${scripts}</body>`;
}
const endpoint = 'https://api.dooki.com.br/v2/public/shopify/cart';
const checkout = '.cart__checkout-button';
const ok = (suffix, extra = {}) => ({ active: true, checkout_direct_url: 'https://destino.test/' + suffix, ...extra });

async function openCart(t, items = [line(901)], options = {}) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, ...options.browser });
  const state = { page, items, note: null, posts: [], adds: [], writes: [], redirects: [], unexpected: [], errors: [], ...options };
  page.on('pageerror', (error) => state.errors.push(error.message));
  t.after(async () => {
    await page.close();
    assert.deepEqual(state.errors, []);
    assert.deepEqual(state.unexpected, []); // Inclui qualquer clear.js ou checkout nativo.
  });
  await page.route('**/*', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.host === 'destino.test') {
      state.redirects.push(url.href);
      return route.fulfill({ body: 'Checkout simulado', contentType: 'text/html' });
    }
    if (req.url() === endpoint) {
      state.posts.push(req.postDataJSON());
      if (state.yampi) return state.yampi(route, state);
      return route.fulfill({ json: ok('sessao-' + state.posts.length) });
    }
    if (url.host === 'loja.test') {
      if (url.pathname === '/products/teste' && state.variantProduct) {
        return route.fulfill({ contentType: 'text/html', body: `<!doctype html>
          <product-form>
            <form>
              <label for="variant">Cor</label>
              <select id="variant" name="id"><option value="901">Verde</option><option value="902">Rosa</option></select>
              <label for="quantity">Quantidade</label>
              <input id="quantity" name="quantity" type="number" min="1" value="1">
              <button type="submit">Adicionar ao carrinho</button>
            </form>
          </product-form>
          <script>window.routes = { cart_add_url: '/cart/add.js', cart_url: '/cart' };</script>
          ${scripts}` });
      }
      if (url.pathname === '/cart') return route.fulfill({ contentType: 'text/html', body: html(snapshot(state)) });
      if (url.pathname === '/cart.json') {
        if (state.readCart) return state.readCart(route);
        return route.fulfill({ json: snapshot(state) });
      }
      if (url.pathname === '/cart/add.js') {
        state.adds.push(req.postDataBuffer().toString());
        if (state.add) return state.add(route);
        state.items.push(line(907));
        return route.fulfill({ json: { id: 907, variant_id: 907, quantity: 1 } });
      }
      if (['/cart/change.js', '/cart/update.js'].includes(url.pathname)) {
        const body = req.postDataJSON();
        state.writes.push(body);
        if (state.write) await state.write(route, body);
        if (state.failWrite) return route.fulfill({ status: 422, json: { errors: 'Estoque insuficiente' } });
        if ('note' in body) state.note = body.note || null;
        else {
          const item = state.items.find((item) => item.key === body.id);
          if (!item) return route.fulfill({ status: 400, json: { errors: 'Linha inválida' } });
          item.quantity = Math.min(state.limit ?? Infinity, body.quantity);
          state.items = state.items.filter((item) => item.quantity > 0);
        }
        const cart = snapshot(state);
        return route.fulfill({ json: { ...cart, sections: sections(cart) } });
      }
      if (['image', 'font'].includes(req.resourceType())) return route.abort();
    }
    state.unexpected.push(req.url());
    return route.abort();
  });
  await page.goto('https://loja.test/cart?utm_source=teste');
  await expect(page.locator('.yampi-loader')).toBeHidden();
  return state;
}

async function recovered(page) {
  await expect(page.locator('#cart-errors')).not.toBeEmpty();
  await expect(page.locator(checkout)).toBeEnabled();
  await expect(page.locator('.yampi-loader')).toBeHidden();
}

test('aguarda remoção, edições agrupadas e nota antes de um único redirecionamento', async (t) => {
  const s = await openCart(t, [line(901, 'a'), line(901, 'b'), line(902)]);
  const { page } = s;
  assert.equal(s.posts.length, 1);
  const gate = Promise.withResolvers();
  s.write = () => gate.promise;
  await page.locator('cart-remove-button a').first().click();
  await expect.poll(() => s.writes.length).toBe(1);
  await page.evaluate(() => {
    for (const [index, quantity] of [[2, 2], [2, 3], [3, 2]]) {
      const input = document.querySelector('#Quantity-' + index);
      input.value = quantity;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }
    const note = document.querySelector('#Cart-note');
    note.value = 'Presente & cartão\nSem preço';
    note.dispatchEvent(new Event('input', { bubbles: true }));
    document.querySelector('.cart__checkout-button').click();
    yampiClick();
    yampiClick();
  });
  assert.equal(s.posts.length, 1);
  assert.equal(s.writes.length, 1);
  gate.resolve();
  await page.waitForURL('https://destino.test/**', { timeout: 4000 });
  assert.deepEqual(s.redirects, ['https://destino.test/sessao-2?utm_source=teste']);
  assert.equal(s.posts.length, 2);
  assert.deepEqual(s.writes.map(({ id, quantity, note }) => note ?? [id, quantity]),
    [['901:a', 0], ['901:b', 3], ['902:902', 2], 'Presente & cartão\nSem preço']);
  assert.deepEqual(s.posts[1], { shop: 'loja.test', shopify_internal_domain: 'loja.myshopify.com', cart_payload: snapshot(s) });
  assert.equal(s.posts[1].cart_payload.total_price, 4500);
});

test('falhas HTTP, rede, JSON, destino e integração inativa liberam nova tentativa', async (t) => {
  const s = await openCart(t, [line(901)], { yampi: (r) => r.fulfill({ status: 503 }) });
  await recovered(s.page);
  for (const fail of [
    (r) => r.abort(), (r) => r.fulfill({ status: 502 }), (r) => r.fulfill({ body: '{' }),
    (r) => r.fulfill({ json: { active: false } }), (r) => r.fulfill({ json: { active: true } }),
    (r) => r.fulfill({ json: { active: true, checkout_direct_url: 'javascript:alert(1)' } }),
    (r) => r.fulfill({ json: { active: true, checkout_direct_url: 'inválido' } }),
    (r) => r.fulfill({ json: { active: true, checkout_direct_url: 'https://loja.test/cart' } }),
  ]) {
    s.yampi = fail;
    await s.page.click(checkout);
    await recovered(s.page);
    assert.equal(s.items.length, 1);
    assert.equal(s.redirects.length, 0);
  }
  s.yampi = null;
  await s.page.click(checkout);
  await s.page.waitForURL('https://destino.test/**', { timeout: 4000 });
  assert.equal(s.redirects.length, 1);
});

test('invalida resposta após edição local ou desconto alterado em outra aba', async (t) => {
  const s = await openCart(t);
  const gate = Promise.withResolvers();
  s.yampi = async (route) => {
    await gate.promise;
    await route.fulfill({ json: ok('antiga') });
  };
  await s.page.click(checkout);
  await expect.poll(() => s.posts.length).toBe(2);
  await s.page.fill('#Cart-note', 'Mudou');
  gate.resolve();
  await recovered(s.page);
  s.yampi = (route) => {
    s.items[0].discounts[0].title = 'Outro desconto';
    return route.fulfill({ json: ok('desconto-antigo') });
  };
  await s.page.click(checkout);
  await recovered(s.page);
  assert.equal(s.posts[2].cart_payload.note, 'Mudou');
  assert.deepEqual(s.redirects, []);
});

test('nota rejeitada bloqueia checkout e é reenviada na próxima tentativa', async (t) => {
  const s = await openCart(t);
  s.failWrite = true;
  await s.page.fill('#Cart-note', 'Sem embalagem');
  await s.page.click(checkout);
  await recovered(s.page);
  assert.equal(s.posts.length, 1);
  s.failWrite = false;
  await s.page.click(checkout);
  await s.page.waitForURL('https://destino.test/**', { timeout: 4000 });
  assert.equal(s.posts[1].cart_payload.note, 'Sem embalagem');
});

test('limite de estoque e erro de alteração impedem checkout silencioso', async (t) => {
  const s = await openCart(t);
  for (const fail of [true, false]) {
    s.failWrite = fail;
    s.limit = 2;
    await s.page.fill('#Quantity-1', '5');
    await s.page.click(checkout);
    await recovered(s.page);
    await expect(s.page.locator('#Quantity-1')).toHaveValue(fail ? '1' : '2');
    assert.equal(s.posts.length, 1);
  }
});

test('skip_cart ativo preserva o carrinho e redireciona apenas uma vez', async (t) => {
  const s = await openCart(t, [line(901)], {
    yampi: (route) => route.fulfill({ json: ok('direto', { skip_cart: true }) }),
  });
  await s.page.waitForURL('https://destino.test/**', { timeout: 4000 });
  assert.deepEqual(s.redirects, ['https://destino.test/direto?utm_source=teste']);
  assert.equal(s.items.length, 1);
});

test('tempo limite da Yampi e retorno simulado pelo histórico liberam o botão', async (t) => {
  const s = await openCart(t);
  const { page } = s;
  await page.evaluate(() => {
    const timeout = AbortSignal.timeout.bind(AbortSignal);
    AbortSignal.timeout = (ms) => timeout(ms / 100);
  });
  const gate = Promise.withResolvers();
  s.yampi = async (route) => {
    await gate.promise;
    return route.fulfill({ json: ok('atrasado') });
  };
  await page.click(checkout);
  await recovered(page);
  assert.equal(s.posts.length, 2);
  gate.resolve();
  await page.evaluate(() => {
    ympSetBusy(true);
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
  });
  await expect(page.locator(checkout)).toBeEnabled();
  assert.deepEqual(s.redirects, []);
});

test('bloqueia carrinho inválido ou divergente do que a página exibe antes do POST', async (t) => {
  const s = await openCart(t);
  for (const read of [
    (r) => r.fulfill({ status: 503 }), (r) => r.fulfill({ body: '<html>' }),
    (r) => r.fulfill({ json: { items: [] } }),
    (r) => r.fulfill({ json: { ...snapshot(s), total_discount: 0 } }),
    (r) => r.fulfill({ json: { ...snapshot(s), total_price: 1 } }),
    (r) => r.fulfill({ json: { ...snapshot(s), note: 'Outra aba' } }),
  ]) {
    s.readCart = read;
    await s.page.click(checkout);
    await recovered(s.page);
  }
  assert.equal(s.posts.length, 1);
  assert.deepEqual(s.redirects, []);
});

test('mobile respeita nota apagada e remoção que substitui uma edição pendente', async (t) => {
  const s = await openCart(t, [line(901), line(902)], {
    note: 'Apagar', browser: { viewport: { width: 390, height: 844 } },
  });
  await s.page.fill('#Cart-note', '');
  await s.page.fill('#Quantity-1', '3');
  await s.page.locator('cart-remove-button a').first().click();
  await s.page.click(checkout);
  await s.page.waitForURL('https://destino.test/**', { timeout: 4000 });
  assert.deepEqual(s.writes.map((write) => write.note ?? write.quantity), ['', 0]);
  assert.equal(s.posts[1].cart_payload.note, null);
  assert.equal(s.posts[1].cart_payload.items[0].variant_id, 902);
});

test('remoção da última linha cancela checkout e habilita sugestão sem recarga inicial', async (t) => {
  const s = await openCart(t);
  const { page } = s;
  await page.evaluate(() => {
    document.querySelector('cart-remove-button a').click();
    yampiClick();
  });
  const button = page.locator('product-form button');
  await expect(button).toBeVisible();
  assert.equal(s.posts.length, 1);
  const gate = Promise.withResolvers();
  s.add = async (route) => {
    await gate.promise;
    return route.fulfill({ status: 422, json: { status: 422, description: 'Estoque insuficiente' } });
  };
  await button.click();
  await expect(button.locator('.loading__spinner')).toBeVisible();
  await button.evaluate((element) => element.click());
  gate.resolve();
  await expect(page.locator('.product-form__error-message')).toHaveText('Estoque insuficiente');
  assert.equal(s.adds.length, 1);
  assert.match(s.adds[0], /name="id"\r\n\r\n907\r\n/);
  await expect(button.locator('.loading__spinner')).toBeHidden();
  for (const fail of [(r) => r.abort(), (r) => r.fulfill({ status: 503, body: 'error' }),
    (r) => r.fulfill({ json: { id: 999 } })]) {
    s.add = fail;
    await button.click();
    await expect(page.locator('.product-form__error-message')).toHaveText('Erro no carrinho');
    await expect(button).toBeEnabled();
  }
  s.add = null;
  await button.click();
  await expect(page.locator('#Quantity-1')).toHaveAttribute('data-quantity-variant-id', '907');
  await expect(page.locator(checkout)).toBeEnabled();
  await expect(page.locator('[data-cart-total]')).toHaveText('900');
  assert.equal(s.adds.length, 5);
});

test('carrinho inicialmente vazio não inicia checkout e mantém o corte responsivo', async (t) => {
  const { page, posts } = await openCart(t, []);
  const button = page.locator('product-form button');
  for (const width of [390, 989, 990, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    assert.equal(await button.isVisible(), width >= 990);
  }
  assert.equal(posts.length, 0);
  const liquid = read('sections/main-cart-items.liquid');
  assert.match(liquid, /data-line-key="{{ item.key \| escape }}"/);
  assert.doesNotMatch(liquid, /if cart == empty -%}\s*<script src="{{ 'product-form.js'/);
  assert.doesNotMatch(read('sections/main-cart-footer.liquid'), /content_for_additional_checkout_buttons/);
});

test('a variante adicionada pelo formulário segue para o checkout Yampi simulado', async (t) => {
  const state = await openCart(t, [], { variantProduct: true });
  state.add = async (route) => {
    const request = route.request();
    const fields = await new Response(request.postDataBuffer(), {
      headers: { 'content-type': request.headers()['content-type'] },
    }).formData();
    const item = { ...line(Number(fields.get('id'))), quantity: Number(fields.get('quantity')) };
    state.items.push(item);
    return route.fulfill({ json: { id: item.variant_id, quantity: item.quantity } });
  };
  const { page } = state;
  await page.goto('https://loja.test/products/teste');
  await page.getByLabel('Cor', { exact: true }).selectOption('902');
  await page.getByLabel('Quantidade', { exact: true }).fill('2');
  await page.getByRole('button', { name: 'Adicionar ao carrinho' }).click();
  await expect(page).toHaveURL('https://loja.test/cart');
  await expect(page.locator('#Quantity-1')).toHaveAttribute('data-quantity-variant-id', '902');
  await expect(page.locator('#Quantity-1')).toHaveValue('2');
  await expect(page.locator('[data-cart-total]')).toHaveText('1800');
  await page.locator(checkout).click();
  await expect(page).toHaveURL(/^https:\/\/destino\.test\/sessao-/);
  await expect(page.locator('body')).toHaveText('Checkout simulado');
  assert.equal(state.adds.length, 1);
  assert.equal(state.redirects.length, 1);
  const items = state.posts.at(-1).cart_payload.items;
  assert.deepEqual(items.map(({ variant_id, quantity }) => [variant_id, quantity]), [[902, 2]]);
});
