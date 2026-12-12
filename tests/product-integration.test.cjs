// npm run preview:build && node --test tests/product-integration.test.cjs
// LiquidJS com objetos e filtros simulados. Os scripts Dawn rodam no Chrome.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { Liquid } = require('liquidjs');
const { chromium, expect } = require('@playwright/test');
const read = (file) => fs.readFileSync(file, 'utf8');
const catalog = require('../local-preview/catalog/catalog-data.json').products;
const template = JSON.parse(read('templates/product.json').replace(/^\/\*[\s\S]*?\*\//, '')).sections.main;
const locale = JSON.parse(read('locales/pt-BR.json').replace(/^\/\*[\s\S]*?\*\//, ''));
const cssVariables = '<style>body{margin:0}:root{--font-body-scale:1;--font-heading-scale:1;--font-body-family:Arial;--font-heading-family:Georgia;--color-foreground:50,40,31;--color-background:248,244,235;--media-border-width:0px;--grid-desktop-horizontal-spacing:8px;--grid-mobile-horizontal-spacing:4px;--inputs-border-width:1px}</style>';
const productSection = read('sections/main-product.liquid').split('{% schema %}')[0];
const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const price = (value) => money.format(Number(value) || 0);
const initialScripts = ['constants', 'pubsub', 'global', 'details-disclosure'].map((name) => '<script defer src="/assets/' + name + '.js"></script>').join('');
const htmlConfig = '<script>window.routes={cart_add_url:"/cart/add.js",cart_url:"/cart"};window.accessibilityStrings={imageAvailable:"Imagem [index]"};window.variantStrings={soldOut:"Esgotado",unavailable:"Indisponível",addToCart:"Adicionar ao carrinho"};window.cartStrings={error:"Erro no carrinho"};</script>';
let browser;
before(async () => { browser = await chromium.launch({ channel: 'chrome' }); });
after(async () => { await browser?.close(); });

function shopifyObject(data, selected, overrides) {
  const media = data.images.map(({ width, height }, i) => ({
    id: i + 1, media_type: 'image', aspect_ratio: width / height,
    preview_image: { src: '/imagem/' + (i + 1), aspect_ratio: width / height, width, height },
  }));
  const variants = data.variants.map((v, i) => ({
    ...v, option1: v.title, options: [v.title], price: Number(v.price) * 100,
    compare_at_price: v.compare_at_price ? Number(v.compare_at_price) * 100 : null,
    quantity_rule: { min: 1, increment: 1, max: i === 0 && data.variants.length > 1 ? 5 : null },
    featured_media: data.variants.length > 1 ? media[i % media.length] ?? null : null,
  }));
  const variant = variants.find(({ id }) => id === selected) || variants.find((v) => v.available) || variants[0];
  return {
    ...data, vendor: 'Manzskin', url: '/products/' + data.handle,
    media, variants, featured_media: media[0],
    has_only_default_variant: variants.length === 1,
    options_with_values: [{ name: data.handle === 'faixa-de-skincare' ? 'Cor' : 'Valor', position: 1,
      selected_value: variant.title, values: variants.map(({ title }) => title) }],
    selected_or_first_available_variant: variant, description: '', ...overrides,
  };
}

async function renderProduct(data, variant, options = {}) {
  const product = shopifyObject(data, variant, options.product);
  const blocks = template.block_order.map((id) => {
    const block = structuredClone(template.blocks[id]);
    if (id === 'vendor') block.settings.text = product.vendor;
    if (id === '57760057-defb-4f57-a1dc-64ecaed16584') block.settings.content = options.ingredients ?? '<p>&nbsp;</p>';
    return { id, ...block };
  });
  const engine = new Liquid({ root: ['snippets'], extname: '.liquid', globals: {
    product,
    section: { id: 'main', settings: { ...template.settings, ...options.settings }, blocks },
    settings: { page_width: 1200 }, shop: { enabled_payment_types: [] }, routes: { cart_url: '/cart' },
    cart: { currency: { iso_code: 'BRL' } }, request: { origin: 'https://loja.test' },
  } });
  for (const [tag, start, end] of [['style', '<style>', '</style>'], ['form', '', '</form>']]) {
    engine.registerTag(tag, {
      parse(token, tokens) {
        this.id = token.args.match(/\bid:\s*([^,\s]+)/)?.[1];
        this.body = [];
        this.liquid.parser.parseStream(tokens)
          .on('template', (item) => this.body.push(item))
          .on('tag:end' + tag, function () { this.stop(); }).start();
      },
      *render(ctx, emitter) {
        const id = this.id ? ctx.get([this.id]) : '';
        emitter.write(tag === 'form' ? '<form id="' + id + '" action="/cart/add" method="post">' : start);
        yield this.liquid.renderer.renderTemplates(this.body, ctx, emitter);
        emitter.write(end);
      },
    });
  }
  const filters = {
    t: (key) => key.split('.').reduce((value, item) => value?.[item], locale) ?? key,
    asset_url: (name) => '/assets/' + name,
    stylesheet_tag: (url) => '<link rel="stylesheet" href="' + url + '">',
    item_count_for_variant: () => 0,
    image_url: (image) => image?.src || image?.preview_image?.src || '',
    image_tag: (src, ...args) => {
      const options = Object.fromEntries(args);
      return '<img src="' + src + '" alt=""' + (options.id ? ' id="' + options.id + '"' : '') + '>';
    },
    money: (cents) => price(Number(cents) / 100),
    money_with_currency: (cents) => price(Number(cents) / 100),
  };
  for (const [filter, fn] of Object.entries(filters)) engine.registerFilter(filter, fn);
  return engine.parseAndRender(productSection, { product });
}

async function setup(t, product, options = {}) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(5000);
  const errors = [];
  const posts = [];
  page.on('pageerror', (error) => errors.push(error.stack));
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === 'cdn.shopify.com' || url.pathname.startsWith('/imagem/')) {
      return route.fulfill({ path: 'assets/manz-soap-photo-pink-clay-lavender.jpg' });
    }
    if (url.hostname === 'previa.test') {
      const file = url.pathname.slice(1) + (url.pathname.endsWith('/') ? 'index.html' : '');
      const path = 'preview-dist/' + file;
      return fs.existsSync(path) ? route.fulfill({ path }) : route.abort();
    }
    if (url.hostname !== 'loja.test') return route.abort();
    if (url.pathname.startsWith('/variants/')) {
      if (options.failPickup) return route.fulfill({ status: 503 });
      return route.fulfill({ contentType: 'text/html', body: '<div class="shopify-section"></div>' });
    }
    if (url.pathname === '/cart/add.js') {
      const body = route.request().postData();
      posts.push({ id: /name="id"\r\n\r\n(\d+)/.exec(body)?.[1], quantity: /name="quantity"\r\n\r\n(\d+)/.exec(body)?.[1] });
      return options.rejectAdd
        ? route.fulfill({ status: 422, json: { status: 422, description: 'Estoque insuficiente' } })
        : route.fulfill({ json: { id: Number(posts.at(-1).id) } });
    }
    if (url.pathname === '/cart') return route.fulfill({ body: 'Carrinho simulado' });
    if (url.pathname.startsWith('/products/')) {
      if (url.searchParams.has('section_id')) await options.delayVariant?.(Number(url.searchParams.get('variant')));
      if (options.failVariant?.() && url.searchParams.has('section_id')) return route.fulfill({ status: 503 });
      const section = await renderProduct(product, Number(url.searchParams.get('variant')), options);
      const styles = '<link rel="stylesheet" href="/assets/base.css"><link rel="stylesheet" href="/assets/manz-liquid-glass-header.css">';
      const header = read('local-preview/shared/header.html').replace(/<a[^>]+data-local-account[^>]*>[\s\S]*?<\/a>/, '');
      return route.fulfill({ contentType: 'text/html; charset=utf-8', body: '<!doctype html><html lang="pt-BR" class="js"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' + cssVariables + styles + htmlConfig + initialScripts
        + '<body class="manz-global-header-active">' + header + '<main id="MainContent">' + section + '</main></body></html>' });
    }
    const file = url.pathname.slice(1);
    return file.startsWith('assets/') && fs.existsSync(file) ? route.fulfill({ path: file }) : route.abort();
  });
  return { page, posts, errors };
}
const submit = '[id="ProductSubmitButton-main"]';
const productUrl = (data) => 'https://loja.test/products/' + data.handle;

test('renderiza o catálogo de 14 produtos e 22 variantes com mídia e dados próprios', async () => {
  assert.equal(catalog.length, 14);
  assert.equal(new Set(catalog.flatMap((p) => p.variants.map((v) => v.id))).size, 22);
  assert.equal(catalog.filter((p) => p.images.length > 1).length, 5);
  for (const data of catalog) {
    for (const variant of data.variants) {
      const html = await renderProduct(data, variant.id);
      assert.match(html, new RegExp('class="product-variant-id"[^>]+value="' + variant.id + '"|value="' + variant.id + '"[^>]+class="product-variant-id"'));
      assert.equal([...html.matchAll(/data-target="main-\d+"/g)].length, data.images.length);
      assert.ok(html.includes(price(variant.price)), data.handle);
      assert.doesNotMatch(html, /class="(?:product__accordion|product__description) /);
      if (data.variants.length > 1) assert.match(html, /<variant-radios/);
    }
  }
});

test('renderiza conteúdo do produto e esconde painéis vazios e galeria sem mídias', async () => {
  const html = await renderProduct({ ...catalog[0], images: [] }, undefined, {
    product: { description: '<p>Descrição de teste</p>' },
    ingredients: '<div><p>Ingredientes de teste</p></div>',
  });
  assert.match(html, /class="product__description[^]*?Descrição de teste/);
  assert.match(html, /class="product__accordion[^]*?Ingredientes de teste/);
  assert.equal([...html.matchAll(/class="product__accordion /g)].length, 1);
  assert.doesNotMatch(html, /id="GalleryThumbnails-/);
});

test('Dawn seleciona as quatro cores e os seis valores e envia variante e quantidade', async (t) => {
  const moneyProduct = catalog.find(({ variants }) => variants.length === 6);
  const headband = catalog.find(({ variants }) => variants.length === 4);
  for (const data of [headband, moneyProduct]) {
    const { page, posts, errors } = await setup(t, data);
    await page.goto(productUrl(data));
    if (data === headband) await expect(page.locator('#price-main .price__sale s:visible')).toHaveText(price(19));
    for (const [i, variant] of data.variants.entries()) {
      await page.locator('variant-radios label').nth(i).click();
      assert.deepEqual(errors, []);
      await expect(page.locator('.product-variant-id')).toHaveValue(String(variant.id));
      await expect(page.locator('#price-main .price-item:visible').last()).toHaveText(price(variant.price));
      await expect(page.locator(submit)).toBeEnabled();
    }
    await expect(page.locator('#Quantity-main')).not.toHaveAttribute('max');
    await page.locator('quantity-input button[name="plus"]').click();
    await expect(page.locator('#Quantity-main')).toHaveValue('2');
    await page.click(submit);
    await page.waitForURL('https://loja.test/cart');
    assert.deepEqual(posts, [{ id: String(data.variants.at(-1).id), quantity: '2' }]);
  }
});

test('Dawn mantém indisponibilidade e recupera erros da seção e do estoque', async (t) => {
  const source = catalog.find(({ variants }) => variants.length === 4);
  const variants = source.variants.map((v, i) => ({ ...v, available: i !== 1 }));
  let omitSection = false;
  const { page, posts, errors } = await setup(t, { ...source, variants }, {
    rejectAdd: true, failVariant: () => omitSection, failPickup: true,
  });
  await page.goto(productUrl(source) + '?variant=' + variants[1].id);
  await expect(page.locator(submit)).toBeDisabled();
  await expect(page.locator('.product-variant-id')).toHaveValue(String(variants[1].id));
  omitSection = true;
  await page.locator('variant-radios label').nth(2).click();
  await expect(page.locator('.product-form__error-message')).toHaveText('Erro no carrinho');
  await expect(page.locator(submit)).toBeDisabled();
  omitSection = false;
  await page.locator('variant-radios label').nth(3).click();
  assert.deepEqual(errors, []);
  await page.click(submit);
  await expect(page.locator('.product-form__error-message')).toHaveText('Estoque insuficiente');
  await expect(page.locator(submit)).toBeEnabled();
  await expect(page.locator(submit + ' .loading__spinner')).toBeHidden();
  assert.deepEqual(posts, [{ id: String(variants[3].id), quantity: '1' }]);
});

test('resposta atrasada de uma variante não altera o preço nem a seleção mais recente', async (t) => {
  const data = catalog.find(({ variants }) => variants.length === 6);
  let releaseVariant;
  let requestStarted;
  const wait = new Promise((resolve) => { releaseVariant = resolve; });
  const started = new Promise((resolve) => { requestStarted = resolve; });
  const { page } = await setup(t, data, {
    delayVariant: (id) => {
      if (id !== data.variants[1].id) return;
      requestStarted();
      return wait;
    },
  });
  await page.goto(productUrl(data));
  const labels = page.locator('variant-radios label');
  await labels.nth(1).click();
  try {
    await started;
    await labels.nth(5).click();
    await expect(page.locator('#price-main .price-item:visible').last()).toHaveText(price(300));
    const older = page.waitForResponse((r) => r.url().includes('variant=' + data.variants[1].id));
    releaseVariant();
    await older;
    await expect(page.locator('.product-variant-id')).toHaveValue(String(data.variants[5].id));
    await expect(page.locator('#price-main .price-item:visible').last()).toHaveText(price(300));
  } finally {
    releaseVariant();
  }
});

test('Dawn alterna fotos reais da galeria simulada e recorta sem transbordar em desktop e mobile', async (t) => {
  const data = catalog.find(({ images }) => images.length === 3);
  const { page } = await setup(t, data);
  for (const width of [390, 749, 750, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(productUrl(data));
    const thumbs = page.locator('.thumbnail-slider button.thumbnail');
    await expect(thumbs).toHaveCount(data.images.length);
    await thumbs.nth(1).click();
    await expect(thumbs.nth(1)).toHaveAttribute('aria-current', 'true');
    await expect(page.locator('.product__media-item.is-active')).toHaveAttribute('data-media-id', 'main-2');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
});

test('compara a composição com a referência estática em 1440 px e 390 px', async (t) => {
  const data = catalog.find(({ handle }) => handle === 'argila-rosa-manteiga-de-cacau-lavanda');
  const { page } = await setup(t, data);
  fs.mkdirSync('audit-results/sprint02', { recursive: true });
  const measure = (selectors) => page.evaluate((selectors) => selectors.map((selector) => {
    const el = document.querySelector(selector);
    const { x, y, width, height } = el.getBoundingClientRect();
    return { x, y, width, height, font: getComputedStyle(el).fontFamily };
  }), selectors);
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('https://previa.test/products/' + data.handle + '/');
    await expect(page.locator('#ManzProductTitle')).toHaveText(data.title);
    const reference = await measure(['.manz-product-preview__hero', '.manz-product-preview__media', '#ManzProductTitle']);
    await page.screenshot({ path: 'audit-results/sprint02/referencia-' + width + '.png' });
    await page.goto(productUrl(data));
    await expect(page.locator('h1')).toHaveText(data.title);
    const commercial = await measure(['.manz-product__banner', '.product__media-item.is-active .product__media', '.product__title h1']);
    await page.screenshot({ path: 'audit-results/sprint02/tema-simulado-' + width + '.png' });
    assert.equal(commercial[0].height, reference[0].height);
    assert.ok(Math.abs(commercial[1].width - reference[1].width) <= 1, JSON.stringify({ width, commercial, reference }));
    assert.ok(Math.abs(commercial[1].height - reference[1].height) <= 1, JSON.stringify({ width, commercial, reference }));
    assert.match(commercial[2].font, /Manz Bodoni/);
  }
});

test('prévia mostra imagens distintas e variante selecionada no carrinho de demonstração', async (t) => {
  const data = catalog.find(({ variants }) => variants.length === 4);
  const { page } = await setup(t, data);
  await page.goto('https://previa.test/products/' + data.handle + '/');
  await expect(page.locator('#ManzProductTitle')).toHaveText(data.title);
  const thumbs = page.locator('#ManzProductThumbs button');
  await expect(thumbs).toHaveCount(data.images.length);
  await thumbs.nth(1).click();
  await expect(page.locator('#ManzProductImage')).toHaveAttribute('src', data.images[1].src);
  await page.locator('#ManzProductVariants label').nth(2).click();
  await page.click('#ManzAddToCart');
  await expect(page.locator('#ManzProductFeedback')).toContainText('demonstração');
  await page.goto('https://previa.test/cart/');
  await expect(page.locator('.cart-item')).toContainText(data.variants[2].title);
  await expect(page.locator('.cart__checkout-button')).toBeDisabled();
  await page.locator('#Cart-note').fill('Nota da demonstração');
  await page.locator('.cart-item [data-action="remove"]').click();
  await expect(page.locator('.cart-item')).toHaveCount(0);
  assert.equal(await page.evaluate(() => localStorage.getItem('manz-local-preview-cart-note-v1')), null);
});
