const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { Liquid } = require('liquidjs');
const { chromium, expect } = require('@playwright/test');

const read = (file) => fs.readFileSync(file, 'utf8');
const json = (file) => JSON.parse(read(file).replace(/^\/\*[\s\S]*?\*\//, ''));
const section = (name) => read(`sections/${name}.liquid`).split('{% schema %}')[0];
const locale = json('locales/pt-BR.json');
const routes = { root_url: '/', all_products_collection_url: '/collections/all', search_url: '/search', predictive_search_url: '/search/suggest' };
const settings = { card_style: 'standard', predictive_search_enabled: true };
const engine = new Liquid({ root: ['snippets'], extname: '.liquid', globals: { routes, settings } });
engine.registerFilter('t', (key, ...args) => {
  const entry = key.split('.').reduce((object, property) => object?.[property], locale);
  const count = args.find(([name]) => name === 'count')?.[1];
  const text = typeof entry === 'string' ? entry : entry?.[count === 1 ? 'one' : 'other'] ?? key;
  return args.reduce((copy, [name, value]) => copy.replaceAll(`{{ ${name} }}`, () => String(value)), text);
});
engine.registerFilter('asset_url', (file) => `/assets/${file}`);
engine.registerFilter('stylesheet_tag', (href) => `<link rel="stylesheet" href="${href}">`);
engine.registerFilter('image_url', (image) => image?.src || '');
engine.registerFilter('placeholder_svg_tag', () => '<svg class="placeholder-svg"></svg>');
for (const tag of ['style', 'paginate', 'form']) {
  engine.registerTag(tag, {
    parse(_token, tokens) {
      this.body = [];
      this.liquid.parser.parseStream(tokens).on('template', (item) => this.body.push(item))
        .on(`tag:end${tag}`, function () { this.stop(); }).start();
    },
    *render(context, emitter) {
      if (tag === 'style') emitter.write('<style>');
      if (tag === 'form') emitter.write('<form>');
      yield this.liquid.renderer.renderTemplates(this.body, context, emitter);
      if (tag === 'style') emitter.write('</style>');
      if (tag === 'form') emitter.write('</form>');
    }
  });
}

const photo = (name) => ({ src: `/media/${name}.jpg`, width: 100, height: 100, aspect_ratio: 1, media_type: 'image' });
const soap = {
  id: 1, handle: 'sabonete-de-calendula', title: 'Sabonete de calêndula', object_type: 'product',
  url: '/products/sabonete-de-calendula', available: true, featured_media: photo('cadastro')
};
const soapSort = [{ value: 'title-ascending', name: 'Alfabética' }, { value: 'price-ascending', name: 'Preço' }];
const collection = {
  id: 1, handle: 'body', url: '/collections/body', products: [soap], products_count: 1,
  all_products_count: 1, sort_options: soapSort, default_sort_by: 'title-ascending', filters: []
};

function grid(suffix, handle, product, blockSettings, sectionSettings = {}) {
  const file = suffix ? `templates/collection.${suffix}.json` : 'templates/collection.json';
  const template = json(file);
  const id = suffix === 'catalogo' || handle === 'all' ? 'main-collection-product-grid' : 'manz-soaps-products';
  const config = template.sections[id] || Object.values(template.sections).find((item) => item.type === 'main-collection-product-grid');
  const blocks = blockSettings ? [{ type: 'catalog_image', settings: { product, ...blockSettings } }] : [];
  return engine.parseAndRender(section('main-collection-product-grid'), {
    collection: { ...collection, handle, products: [product] },
    template: { name: 'collection', suffix },
    section: { id, settings: { ...config.settings, ...sectionSettings }, blocks }
  });
}

test('Liquid de catálogo usa imagem do bloco, metafield, editorial e mídia nativa antes do placeholder', async () => {
  const editorial = { ...soap, handle: 'sabonete-verde' };
  const custom = { custom: { catalog_image: { value: photo('metafield') } } };
  const marked = { waiting_photo: true, use_theme_editorial: true };
  for (const [product, block, image] of [
    [{ ...editorial, metafields: custom }, { ...marked, image: photo('editor') }, '/media/editor.jpg'],
    [{ ...editorial, metafields: custom }, marked, '/media/metafield.jpg'],
    [editorial, marked, '/assets/manz-soap-photo-green-clay-calendula.jpg'],
    [soap, marked, '/media/cadastro.jpg'],
    [{ ...soap, metafields: { custom: { catalog_image: { value: { media_type: 'generic_file' } } } } }, marked, '/media/cadastro.jpg'],
    [{ ...soap, featured_media: null }, marked, null]
  ]) {
    const html = await grid('catalogo', 'all', product, block);
    if (image) {
      assert.ok(html.includes(`src="${image}"`), `${image} · ${html.match(/src="[^"]*"/g)}`);
      assert.doesNotMatch(html, /manz-catalog-photo-pending/);
    } else {
      assert.match(html, /manz-catalog-photo-pending/);
    }
  }
});

test('Liquid de Sabonetes resolve a âncora e o URL do produto nos dois templates', async () => {
  for (const suffix of ['', 'sabonetes']) {
    const html = await grid(suffix, 'body', soap);
    const cta = await engine.parseAndRender(section('manz-soaps-how-to'), {
      collection, template: { name: 'collection', suffix },
      section: { id: 'instructions', settings: { button_label: 'Ver todos os sabonetes' }, blocks: [] }
    });
    assert.match(cta, /href="#manz-soaps-products"/);
    assert.match(html, /id="manz-soaps-products"/);
    assert.match(html, /class="manz-catalog-card__link" href="\/products\/sabonete-de-calendula">Ver produto/);
    assert.doesNotMatch(html, /<product-form|id="FacetFiltersForm"/);
    const withFacets = await grid(suffix, 'body', soap, null, { enable_sorting: true, enable_filtering: true, filter_type: 'horizontal' });
    assert.match(withFacets, /<facet-filters-form/);
    assert.match(withFacets, /name="sort_by"/);
  }
});

let browser;
before(async () => { browser = await chromium.launch({ channel: 'chrome' }); });
after(async () => { await browser?.close(); });

test('busca nativa renderizada em LiquidJS usa o endpoint e abre produto por sugestão ou resultado', async (t) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(5000);
  t.after(() => page.close());
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const termsRequested = [];
  const filterParam = 'filter.v.availability';
  const sectionRequests = [];
  const searchSettings = json('templates/search.json').sections.main.settings;
  await page.route('https://loja.test/**', async (requestRoute) => {
    const url = new URL(requestRoute.request().url());
    if (url.pathname.startsWith('/assets/') && fs.existsSync(url.pathname.slice(1))) {
      return requestRoute.fulfill({ path: url.pathname.slice(1) });
    }
    if (url.pathname === routes.predictive_search_url) {
      termsRequested.push(url.searchParams.get('q'));
      assert.equal(url.searchParams.get('section_id'), 'predictive-search');
      const rendered = await engine.parseAndRender(section('predictive-search'), {
        predictive_search: {
          performed: true, terms: url.searchParams.get('q'),
          resources: { products: [soap], queries: [], collections: [], pages: [], articles: [] }
        }
      });
      return requestRoute.fulfill({ contentType: 'text/html', body: `<div id="shopify-section-predictive-search">${rendered}</div>` });
    }
    if (url.pathname === soap.url) return requestRoute.fulfill({ body: soap.title });
    const q = url.searchParams.get('q') || '';
    const hasAvailability = url.searchParams.has(filterParam);
    const availability = { param_name: filterParam, label: 'Em estoque', count: 1, value: '1', active: hasAvailability };
    const filters = [{ type: 'list', param_name: filterParam, label: 'Disponibilidade',
      values: [availability], active_values: hasAvailability ? [availability] : [], url_to_remove: '/search?q=cal%C3%AAndula' }];
    const results = q.startsWith('sem resultado') ? [] : [soap];
    if (url.searchParams.has('section_id')) sectionRequests.push(url.searchParams);
    const body = await engine.parseAndRender(section('main-search'), {
      search: { performed: Boolean(q), terms: q, results, results_count: results.length, filters,
        sort_options: soapSort, default_sort_by: 'title-ascending', sort_by: url.searchParams.get('sort_by') },
      section: { id: 'main', settings: searchSettings }
    });
    const search = await engine.parseAndRender("{% render 'header-search', input_id: 'HeaderSearch' %}");
    const scripts = ['global', 'details-modal', 'search-form', 'predictive-search'].map(
      (file) => `<script defer src="/assets/${file}.js"></script>`
    ).join('');
    return requestRoute.fulfill({ contentType: 'text/html; charset=utf-8', body:
      `<!doctype html><html class="js" lang="pt-BR"><meta name="viewport" content="width=device-width,initial-scale=1">
      <link rel="stylesheet" href="/assets/base.css"><link rel="stylesheet" href="/assets/manz-liquid-glass-header.css">
      <link rel="stylesheet" href="/assets/component-predictive-search.css">
      <script>window.routes = ${JSON.stringify(routes)};</script>${scripts}
      <body class="manz-global-header-active"><div class="section-header"><div class="header-wrapper">
      <header class="header"><div class="header__icons">${search}</div></header></div></div>
      <main id="MainContent" class="manz-header-clearance">${body}</main></body></html>`
    });
  });
  await page.goto('https://loja.test/search');
  await page.locator('.header__search summary').click();
  const input = page.locator('.header__search input[name="q"]');
  const suggestion = page.locator('.header__search [data-predictive-search] a').first();
  await input.fill('[');
  await expect(suggestion).toBeVisible();
  await input.fill('[& calêndula');
  await expect.poll(() => termsRequested.at(-1)).toBe('[& calêndula');
  await input.press('ArrowDown');
  await input.press('Enter');
  await expect(page).toHaveURL(`https://loja.test${soap.url}`);
  await page.goto('https://loja.test/search');
  const mainSearch = page.locator('#Search-In-Template');
  await mainSearch.fill('calêndula');
  await mainSearch.press('Enter');
  assert.equal(new URL(page.url()).searchParams.get('q'), 'calêndula');
  await expect(page.locator('#product-grid a').first()).toHaveAttribute('href', soap.url);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.locator('#FacetFiltersForm select[name="sort_by"]').selectOption('price-ascending');
  await expect.poll(() => sectionRequests.at(-1)?.get('sort_by')).toBe('price-ascending');
  await expect(page.locator('#ProductGridContainer .collection')).not.toHaveClass(/\bloading\b/);
  const facet = page.locator('#FacetFiltersForm .js-filter summary').first();
  const available = page.locator(`#FacetFiltersForm .no-js-hidden input[name="${filterParam}"]`);
  await facet.click();
  await page.locator('#FacetFiltersForm .no-js-hidden label.facet-checkbox').first().click();
  await expect(available).toBeChecked();
  await expect.poll(() => sectionRequests.at(-1)?.get(filterParam)).toBe('1');
  await expect(page.locator('#ProductGridContainer .collection')).not.toHaveClass(/\bloading\b/);
  await expect(page).toHaveURL(/filter\.v\.availability=1/);
  await page.goBack();
  await expect(page).not.toHaveURL(/filter\.v\.availability=1/);
  await expect(available).not.toBeChecked();
  await page.goto('https://loja.test/search?q=sem+resultado');
  await expect(page.locator('.template-search--empty')).toBeVisible();
  assert.deepEqual(errors, []);
});

test('404 habilitada e políticas nativas preservam navegação e largura de 320 a 1440 px', async (t) => {
  const notFound = json('templates/404.json').sections.main;
  assert.equal(notFound.type, 'main-404');
  assert.notEqual(notFound.disabled, true);
  const content = await engine.parseAndRender(section(notFound.type));
  const page = await browser.newPage();
  t.after(() => page.close());
  const routeTest = 'https://loja.test/';
  await page.route(`${routeTest}**`, (requestRoute) => {
    const pathname = new URL(requestRoute.request().url()).pathname;
    if (pathname.startsWith('/assets/') && fs.existsSync(pathname.slice(1))) {
      return requestRoute.fulfill({ path: pathname.slice(1) });
    }
    const missing = pathname === '/pagina-inexistente';
    const policyText = 'https://loja.test/' + 'endereco'.repeat(30);
    const nativePolicy = `<div class="shopify-policy__container"><div class="shopify-policy__title"><h1>Política</h1></div>
      <div class="shopify-policy__body"><p><a href="/">${policyText}</a></p>
      <pre>${policyText}</pre><table><tr><td style="min-width:650px">Tabela</td></tr></table></div></div>`;
    return requestRoute.fulfill({ status: missing ? 404 : 200, contentType: 'text/html; charset=utf-8',
      body: `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
        <link rel="stylesheet" href="/assets/base.css"><link rel="stylesheet" href="/assets/manz-liquid-glass-header.css">
        <link rel="stylesheet" href="/assets/manz-policy.css"><main id="MainContent">${missing ? content : nativePolicy}</main>`
    });
  });
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    const response = await page.goto(routeTest + 'pagina-inexistente');
    assert.equal(response.status(), 404);
    await expect(page.locator('main .template-404 h1')).toBeVisible();
    await expect(page.locator('.template-404__links a').first()).toHaveAttribute('href', '/collections/all');
    await expect(page.locator('.template-404__links a').last()).toHaveAttribute('href', '/');
    await page.goto(routeTest + 'policies/privacy-policy');
    await expect(page.locator('.shopify-policy__title h1')).toBeVisible();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    const nativeBody = await page.locator('.shopify-policy__body').boundingBox();
    const oversizedTable = await page.locator('.shopify-policy__body table').boundingBox();
    assert.ok(oversizedTable.width <= nativeBody.width);
  }
});
