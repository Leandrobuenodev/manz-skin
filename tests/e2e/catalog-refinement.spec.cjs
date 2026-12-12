const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const snapshot = require('../../local-preview/catalog/catalog-data.json');
const settings = require('../../local-preview/catalog/catalog-settings.json');

const catalog = '/todos-os-produtos/';
const captureDir = path.resolve('audit-results/sprint05/catalog');

async function ready(page) {
  await expect(page.locator('#product-grid')).toHaveAttribute('aria-busy', 'false');
}

test.beforeEach(async ({ page }) => {
  page.on('pageerror', error => page.testErrors.push(error.message));
  page.testErrors = [];
  await page.route('**/*', async route => {
    const request = route.request();
    const hostname = new URL(request.url()).hostname;
    if (request.isNavigationRequest() && !['127.0.0.1', 'localhost'].includes(hostname)) {
      return route.fulfill({ contentType: 'text/html', body: '<title>External route captured</title>' });
    }
    return route.continue();
  });
});

test.afterEach(async ({ page }) => {
  expect(page.testErrors).toEqual([]);
});

test('header and sort control fit the viewport, and header actions remain usable', async ({ page }, info) => {
  await page.goto(catalog);
  await ready(page);
  await expect(page.locator('.manz-catalog-categories a')).toHaveText(['Todos', 'Sabonetes', 'Skincare']);
  await expect(page.locator('[data-catalog-count]')).toHaveText('14 produtos');
  for (const handle of settings.collections.acessorios) {
    await expect(page.locator(`[data-product-handle="${handle}"]`)).toHaveCount(1);
  }

  const header = page.locator('.section-header .header');
  const logo = header.locator('.header__heading-link');
  const search = header.locator('.header__search summary');
  const cart = header.locator('.header__icon--cart');
  const menu = header.locator('header-drawer summary');
  const sort = page.locator('.manz-catalog-sort select');
  const { width } = info.project.use.viewport;
  const mobile = width < 1024;
  const bounds = await header.boundingBox();
  expect(bounds.height).toBe(mobile ? 42 : 53);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  const sortBox = await sort.boundingBox();
  expect(sortBox.x).toBeGreaterThanOrEqual(0);
  expect(sortBox.x + sortBox.width).toBeLessThanOrEqual(width);
  await expect(header.locator('.header__icon--account')).toBeHidden();

  if (mobile) {
    const brand = await logo.boundingBox();
    expect(Math.abs(brand.x + brand.width / 2 - width / 2)).toBeLessThanOrEqual(1);
    await menu.click();
    await expect(menu).toHaveAttribute('aria-expanded', 'true');
    await expect(header.locator('.manz-hero-nav--mobile [aria-current="page"]')).toHaveText('Todos os produtos');
    await page.keyboard.press('Escape');
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
  }

  for (const control of [logo, search, cart, sort]) await control.click({ trial: true });
  await search.click();
  const input = header.locator('.header__search input[name="q"]');
  await expect(input).toBeFocused();
  await input.fill('sabonete');
  await expect(header.locator('.manz-local-search-suggestion').first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(header.locator('.header__search details')).not.toHaveAttribute('open', '');
  await expect(search).toBeFocused();
  expect(await header.boundingBox()).toEqual(bounds);
  await cart.click();
  await expect(page).toHaveURL('/cart/');
  await expect(page.locator('#ManzPreviewCart')).toHaveAttribute('aria-busy', 'false');
  await expect(page.getByRole('heading', { name: 'O carrinho está vazio' })).toBeVisible();
  await page.goBack();
  await ready(page);

  await page.evaluate(async () => {
    const images = [...document.querySelectorAll('#product-grid img')];
    images.forEach(image => { image.loading = 'eager'; });
    await Promise.all(images.map(image => image.decode().catch(() => undefined)));
  });
  fs.mkdirSync(captureDir, { recursive: true });
  await page.screenshot({ path: path.join(captureDir, `after-top-${info.project.name}.png`) });
});

test('all four sort orders change the product order using the local catalog data', async ({ page }) => {
  await page.goto(catalog);
  await ready(page);
  const select = page.locator('[data-local-catalog-sort]');
  for (const sort of ['price-ascending', 'price-descending', 'title-ascending', 'title-descending']) {
    await select.selectOption(sort);
    const handles = await page.locator('#product-grid > li').evaluateAll(items => items.map(item => item.dataset.productHandle));
    const products = handles.map(handle => snapshot.products.find(product => product.handle === handle));
    const values = products.map(product => sort.startsWith('price')
      ? Math.min(...product.variants.map(variant => Number(variant.price)))
      : product.title);
    for (let index = 1; index < values.length; index += 1) {
      const comparison = typeof values[index] === 'number'
        ? values[index] - values[index - 1]
        : values[index].localeCompare(values[index - 1], 'pt-BR');
      expect(sort.endsWith('ascending') ? comparison >= 0 : comparison <= 0).toBeTruthy();
    }
    expect(new URL(page.url()).searchParams.get('sort_by')).toBe(sort);
  }
});

test('calendula and wheat-germ use valid catalog photos instead of pending placeholders', async ({ page }) => {
  await page.goto(catalog);
  await ready(page);
  for (const [handle, titlePart] of [
    ['sabonete-de-calendula', 'calêndula'],
    ['sabonete-de-germe-de-trigo', 'germe de trigo'],
  ]) {
    const card = page.locator(`[data-product-handle="${handle}"]`);
    await card.scrollIntoViewIfNeeded();
    await expect(card.locator('img')).toHaveCount(1);
    await expect(card.locator('.manz-catalog-photo-pending')).toHaveCount(0);
    const photo = await card.locator('img').evaluate(async image => {
      image.loading = 'eager';
      await image.decode();
      return { src: image.currentSrc, alt: image.alt, width: image.naturalWidth, height: image.naturalHeight };
    });
    expect(photo.alt.toLocaleLowerCase('pt-BR')).toContain(titlePart);
    expect(photo.width).toBeGreaterThan(0);
    expect(photo.height).toBeGreaterThan(0);
    expect(photo.src).toContain(handle === 'sabonete-de-calendula' ? 'cura.png' : 'cura_505fbac1-139f-4665-9bbb-15a41139f426.png');
  }

  await page.goto(catalog);
  await ready(page);
  await page.evaluate(() => {
    document.querySelectorAll('#product-grid img').forEach(image => { image.loading = 'eager'; });
  });
  for (const image of await page.locator('#product-grid img').all()) {
    await image.evaluate(element => element.decode());
  }
  await expect(page.locator('#product-grid img')).toHaveCount(14);
  const broken = await page.locator('#product-grid img').evaluateAll(images => images.filter(image => !image.complete || image.naturalWidth === 0).map(image => image.currentSrc || image.src));
  expect(broken).toEqual([]);
  if (page.viewportSize().width === 390) {
    fs.mkdirSync(captureDir, { recursive: true });
    await page.screenshot({ path: path.join(captureDir, 'after-catalog-full-390x844.png'), fullPage: true });
  }
});

test('theme catalog source applies selected editorial card images before native media', async () => {
  const liquid = fs.readFileSync(path.resolve(__dirname, '../../sections/main-collection-product-grid.liquid'), 'utf8');
  const card = fs.readFileSync(path.resolve(__dirname, '../../snippets/card-product.liquid'), 'utf8');
  expect(liquid).toContain('product.metafields.custom.catalog_image.value');
  expect(liquid).toContain('if manz_editorial_catalog or manz_soaps_collection');
  expect(liquid).toContain('image_block.settings.use_theme_editorial');
  expect(liquid).not.toContain('product.featured_media == blank');
  expect(card).toContain('assign card_media = card_image | default: card_product.featured_media');
  expect(card.indexOf('{%- if catalog_asset != blank -%}')).toBeLessThan(card.indexOf('{%- elsif card_media -%}'));
  expect(card.indexOf('{%- elsif card_media -%}')).toBeLessThan(card.indexOf('{%- if catalog_photo_pending -%}'));
});
