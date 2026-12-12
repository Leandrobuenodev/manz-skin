const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');

const home = '/local-preview/hero-v2/';
const catalog = '/local-preview/all-products/';
const cart = '/local-preview/cart/';
const evidenceDir = path.resolve('local-preview/validation-integrated-navigation-20261103');
const snapshot = require('../../local-preview/catalog/catalog-data.json');

async function waitForCatalog(page) {
  await expect(page.locator('#product-grid')).toHaveAttribute('aria-busy', 'false');
}

async function saveScreenshot(page, name) {
  fs.mkdirSync(evidenceDir, { recursive: true });
  await page.screenshot({ path: path.join(evidenceDir, name), fullPage: false });
}

test('Flow A: Home and catalog cart icons load the new local cart document', async ({ page }, info) => {
  const clicks = [];
  await page.goto(home);
  let cartIcon = page.locator('.header__icon--cart');
  await expect(cartIcon).toHaveAttribute('href', cart);
  await cartIcon.click();
  await expect(page).toHaveURL(new RegExp(`${cart.replaceAll('/', '\\/')}$`));
  await expect(page.locator('main cart-items')).toBeAttached();
  await expect(page.locator('.cart__empty-text')).toBeVisible();
  expect(await page.title()).toBe('Seu carrinho | Manz Skin');
  clicks.push({ from: home, href: cart, finalUrl: new URL(page.url()).pathname, title: await page.title(), document: 'main cart-items; layout Manz Skin novo' });
  await saveScreenshot(page, `cart-from-home-${info.project.name}.png`);

  await page.goto(home);
  await page.locator('a[data-local-route="all-products"]:visible').first().click();
  await waitForCatalog(page);
  await expect(page).toHaveURL(new RegExp(`${catalog.replaceAll('/', '\\/')}$`));
  cartIcon = page.locator('.header__icon--cart');
  await cartIcon.click();
  await expect(page).toHaveURL(new RegExp(`${cart.replaceAll('/', '\\/')}$`));
  await expect(page.locator('main cart-items')).toBeAttached();
  await expect(page.locator('.cart__empty-text')).toBeVisible();
  clicks.push({ from: catalog, href: cart, finalUrl: new URL(page.url()).pathname, title: await page.title(), document: 'main cart-items; layout Manz Skin novo' });

  await page.goto('/local-preview/cart/filled.html');
  await page.locator('.header__icon--cart').click();
  await expect(page).toHaveURL(new RegExp(`${cart.replaceAll('/', '\\/')}$`));
  await expect(page.locator('.cart__empty-text')).toBeVisible();
  clicks.push({ from: '/local-preview/cart/filled.html', href: cart, finalUrl: new URL(page.url()).pathname, title: await page.title(), document: 'fixture visual preenchida abre o carrinho vazio da prévia; não é sessão comercial' });

  expect(clicks.every(click => click.finalUrl === cart)).toBe(true);
  await info.attach('cart-click-destinations', { body: JSON.stringify(clicks, null, 2), contentType: 'application/json' });
});

test('Flow B: Home search suggests snapshot products and returns local filtered results', async ({ page }, info) => {
  await page.goto(home);
  const searchSummary = page.locator('.header__search summary');
  await searchSummary.click();
  const input = page.locator('.header__search input[name="q"]');
  await input.fill('argila');
  const suggestions = page.locator('.manz-local-search-suggestion');
  await expect(suggestions.first()).toBeVisible();
  const titles = await page.locator('.manz-local-search-suggestion__title').allTextContents();
  expect(titles.length).toBeGreaterThan(0);
  const firstTitle = titles[0];
  const expectedImage = snapshot.products.find(product => product.title === firstTitle).images[0].src;
  const firstImage = suggestions.first().locator('img');
  await expect(firstImage).toHaveAttribute('src', expectedImage);
  await expect.poll(() => suggestions.locator('img').evaluateAll(images => images.length > 0 && images.every(image => image.complete && image.naturalWidth > 0)), { timeout: 30000 }).toBe(true);
  await saveScreenshot(page, `search-suggestions-argila-${info.project.name}.png`);
  await info.attach('argila-suggestions', {
    body: JSON.stringify({ query: 'argila', titles, firstImage: await firstImage.getAttribute('src') }, null, 2),
    contentType: 'application/json'
  });

  const suggestionHref = await suggestions.first().getAttribute('href');
  await suggestions.first().click();
  await expect(page).toHaveURL(/\/local-preview\/all-products\//);
  await waitForCatalog(page);
  const selectedUrl = new URL(page.url());
  expect(selectedUrl.pathname).toBe(catalog);
  expect(selectedUrl.searchParams.get('q')).toBe(firstTitle);
  await expect(page.locator(`[data-product-handle="${snapshot.products.find(product => product.title === firstTitle).handle}"]`)).toBeVisible();
  const selectionEvidence = {
    suggestionHref,
    finalUrl: `${selectedUrl.pathname}${selectedUrl.search}`,
    selectedProduct: firstTitle,
    visibleResultCount: await page.locator('#product-grid > li').count()
  };

  await page.goto(home);
  await page.locator('.header__search summary').click();
  await page.locator('.header__search input[name="q"]').fill('argila');
  await page.locator('.header__search input[name="q"]').press('Enter');
  await expect(page).toHaveURL(/\/local-preview\/all-products\//);
  await waitForCatalog(page);
  const enterUrl = new URL(page.url());
  expect(enterUrl.searchParams.get('q')).toBe('argila');
  await expect(page.locator('[data-catalog-query]')).toHaveText('Resultados para “argila”');
  const argilaRows = page.locator('#product-grid > li');
  expect(await argilaRows.count()).toBeGreaterThan(0);
  const rowHandles = await argilaRows.evaluateAll(rows => rows.map(row => row.dataset.productHandle));
  expect(rowHandles.every(handle => {
    const product = snapshot.products.find(item => item.handle === handle);
    return [product.title, product.handle].join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().includes('argila');
  })).toBe(true);
  selectionEvidence.enterFinalUrl = `${enterUrl.pathname}${enterUrl.search}`;
  selectionEvidence.enterResultCount = rowHandles.length;

  await page.locator('[data-catalog-collection="body"]').click();
  await waitForCatalog(page);
  const bodySearchUrl = new URL(page.url());
  expect(bodySearchUrl.searchParams.get('q')).toBe('argila');
  expect(bodySearchUrl.searchParams.get('collection')).toBe('body');
  expect(await page.locator('#product-grid > li').count()).toBe(6);
  await page.locator('[data-catalog-collection="all"]').click();
  await waitForCatalog(page);
  const allSearchUrl = new URL(page.url());
  expect(allSearchUrl.searchParams.get('q')).toBe('argila');
  expect(allSearchUrl.searchParams.has('collection')).toBe(false);
  await page.locator('.header__search summary').click();
  await expect(page.locator('.header__search input[name="q"]')).toHaveValue('argila');
  await page.locator('.search-modal__close-button').click();

  const queryCases = [
    { query: 'sabonete', expectsResults: true },
    { query: 'calêndula', expectsResults: true },
    { query: 'termo inexistente', expectsResults: false }
  ];
  const resultEvidence = [];
  for (const scenario of queryCases) {
    await page.goto(home);
    await page.locator('.header__search summary').click();
    const searchInput = page.locator('.header__search input[name="q"]');
    await searchInput.fill(scenario.query);
    const panel = page.locator('.manz-local-search-suggestions');
    if (scenario.expectsResults) {
      await expect(panel.locator('.manz-local-search-suggestion').first()).toBeVisible();
      await expect(panel.locator('img').first()).toHaveAttribute('src', /^https:\/\/cdn\.shopify\.com\//);
    } else {
      await expect(panel).toContainText('Nenhum produto encontrado');
    }
    await searchInput.press('Enter');
    await expect(page).toHaveURL(/\/local-preview\/all-products\//);
    await waitForCatalog(page);
    const resultsUrl = new URL(page.url());
    expect(resultsUrl.searchParams.get('q')).toBe(scenario.query);
    const count = await page.locator('#product-grid > li').count();
    if (scenario.expectsResults) expect(count).toBeGreaterThan(0);
    else {
      expect(count).toBe(0);
      await expect(page.locator('[data-catalog-empty]')).toContainText(scenario.query);
    }
    resultEvidence.push({ query: scenario.query, finalUrl: `${resultsUrl.pathname}${resultsUrl.search}`, count });
  }
  await info.attach('local-search-results', { body: JSON.stringify(resultEvidence, null, 2), contentType: 'application/json' });

  await page.goto(home);
  await page.locator('.header__search summary').click();
  await page.locator('.header__search input[name="q"]').fill('argila');
  await expect(page.locator('.manz-local-search-suggestion').first()).toBeVisible();
  await page.locator('.search-modal__close-button').click();
  await expect(page.locator('.header__search details')).not.toHaveAttribute('open', '');
  await info.attach('search-click-destinations', { body: JSON.stringify(selectionEvidence, null, 2), contentType: 'application/json' });
  await page.locator('.header__search summary').click();
  await page.keyboard.press('Escape');
  await expect(page.locator('.header__search details')).not.toHaveAttribute('open', '');
});

test('Flow C: Home catalog filters keep accessories and product cards retain their external Shopify destination', async ({ page }, info) => {
  const clickDestinations = [];
  await page.goto(home);
  const allProductsLink = page.locator('a[data-local-route="all-products"]:visible').first();
  const allProductsHref = await allProductsLink.getAttribute('href');
  await allProductsLink.click();
  await expect(page).toHaveURL(/\/local-preview\/all-products\//);
  await waitForCatalog(page);
  clickDestinations.push({ control: 'Ver todos os produtos', href: allProductsHref, finalUrl: `${new URL(page.url()).pathname}${new URL(page.url()).search}` });
  await expect(page.locator('#product-grid > li')).toHaveCount(14);
  const soapsFilter = page.locator('[data-catalog-collection="body"]');
  const soapsFilterHref = await soapsFilter.getAttribute('href');
  await soapsFilter.click();
  await expect(page).toHaveURL(/collection=body/);
  await waitForCatalog(page);
  clickDestinations.push({ control: 'Filtro Sabonetes', href: soapsFilterHref, finalUrl: `${new URL(page.url()).pathname}${new URL(page.url()).search}` });
  await expect(page.locator('#product-grid > li')).toHaveCount(6);
  const allFilter = page.locator('[data-catalog-collection="all"]');
  const allFilterHref = await allFilter.getAttribute('href');
  await allFilter.click();
  await waitForCatalog(page);
  clickDestinations.push({ control: 'Filtro Todos', href: allFilterHref, finalUrl: `${new URL(page.url()).pathname}${new URL(page.url()).search}` });
  await expect(page.locator('#product-grid > li')).toHaveCount(14);
  await expect(page.locator('.manz-catalog-categories a')).toHaveText(['Todos', 'Sabonetes', 'Skincare']);
  for (const handle of ['faixa-de-skincare', 'vale-presente-manzskin']) {
    await expect(page.locator(`[data-product-handle="${handle}"]`)).toBeVisible();
  }

  const productLink = page.locator('#product-grid .card__heading a').first();
  const productHref = await productLink.getAttribute('href');
  expect(productHref).toMatch(/^https:\/\/manz\.skin\/products\//);
  const [response] = await Promise.all([
    page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 45000 }),
    productLink.click()
  ]);
  const destination = {
    href: productHref,
    finalUrl: page.url(),
    status: response?.status() ?? null,
    title: await page.title()
  };
  expect(new URL(destination.finalUrl).hostname).toBe('manz.skin');
  expect(new URL(destination.finalUrl).pathname).toContain('/products/');
  await info.attach('product-card-external-destination', { body: JSON.stringify(destination, null, 2), contentType: 'application/json' });
  clickDestinations.push({ control: 'Card de produto', href: destination.href, finalUrl: destination.finalUrl, status: destination.status, title: destination.title });
  await info.attach('catalog-click-destinations', { body: JSON.stringify(clickDestinations, null, 2), contentType: 'application/json' });
});

test('Flow D: the homepage header and mobile drawer omit Accessories and keep local menu destinations', async ({ page }, info) => {
  const clickDestinations = [];
  await page.goto(home);
  const desktopNav = page.locator('.manz-hero-nav:not(.manz-hero-nav--mobile)');
  await expect(page.locator('header')).not.toContainText('ACESSÓRIOS');
  if (page.viewportSize().width >= 750) {
    await expect(desktopNav.locator('a')).toHaveText(['INÍCIO', 'SABONETES', 'RASTREAMENTO DE PEDIDOS']);
    const homeLink = desktopNav.getByRole('link', { name: 'INÍCIO', exact: true });
    const homeHref = await homeLink.getAttribute('href');
    await homeLink.click();
    await expect(page).toHaveURL(/\/local-preview\/hero-v2\/$/);
    clickDestinations.push({ control: 'Início', href: homeHref, finalUrl: new URL(page.url()).pathname });
    const soapsLink = desktopNav.getByRole('link', { name: 'SABONETES', exact: true });
    const soapsHref = await soapsLink.getAttribute('href');
    await soapsLink.click();
    await expect(page).toHaveURL(/\/local-preview\/soaps\//);
    clickDestinations.push({ control: 'Sabonetes', href: soapsHref, finalUrl: new URL(page.url()).pathname });
    const backLink = page.locator('.manz-soaps-header__back');
    const backHref = await backLink.getAttribute('href');
    await backLink.click();
    await expect(page).toHaveURL(/\/local-preview\/hero-v2\/$/);
    clickDestinations.push({ control: 'Voltar', href: backHref, finalUrl: new URL(page.url()).pathname });
    const trackingLink = desktopNav.getByRole('link', { name: 'RASTREAMENTO DE PEDIDOS', exact: true });
    const trackingHref = await trackingLink.getAttribute('href');
    await trackingLink.click({ force: true });
    await expect(page).toHaveURL(/\/local-preview\/hero-v2\/$/);
    await expect(page.locator('#LocalPreviewStatus')).toContainText('pendente');
    clickDestinations.push({ control: 'Rastreamento de pedidos', href: trackingHref, finalUrl: new URL(page.url()).pathname, result: 'aviso de prévia pendente' });
    const logo = page.locator('.header__heading-link').first();
    const logoHref = await logo.getAttribute('href');
    await logo.click();
    await expect(page).toHaveURL(/\/local-preview\/hero-v2\/$/);
    clickDestinations.push({ control: 'Logo', href: logoHref, finalUrl: new URL(page.url()).pathname });
  } else {
    await expect(desktopNav).toBeHidden();
    const menu = page.locator('header-drawer summary');
    await menu.click();
    await expect(menu).toHaveAttribute('aria-expanded', 'true');
    const mobileNav = page.locator('.manz-hero-nav--mobile');
    await expect(mobileNav.locator('a')).toHaveText(['INÍCIO', 'SABONETES', 'RASTREAMENTO DE PEDIDOS']);
    await expect(mobileNav).not.toContainText('ACESSÓRIOS');
    const homeLink = mobileNav.getByRole('link', { name: 'INÍCIO', exact: true });
    const homeHref = await homeLink.getAttribute('href');
    await homeLink.click();
    await expect(page).toHaveURL(/\/local-preview\/hero-v2\/$/);
    clickDestinations.push({ control: 'Início mobile', href: homeHref, finalUrl: new URL(page.url()).pathname });
    await page.locator('header-drawer summary').click();
    const soapsLink = page.locator('.manz-hero-nav--mobile').getByRole('link', { name: 'SABONETES', exact: true });
    const soapsHref = await soapsLink.getAttribute('href');
    await soapsLink.click();
    await expect(page).toHaveURL(/\/local-preview\/soaps\//);
    clickDestinations.push({ control: 'Sabonetes mobile', href: soapsHref, finalUrl: new URL(page.url()).pathname });
    const backLink = page.locator('.manz-soaps-header__back');
    const backHref = await backLink.getAttribute('href');
    await backLink.click();
    await expect(page).toHaveURL(/\/local-preview\/hero-v2\/$/);
    clickDestinations.push({ control: 'Voltar mobile', href: backHref, finalUrl: new URL(page.url()).pathname });
    await page.locator('header-drawer summary').click();
    const soapsLinkAgain = page.locator('.manz-hero-nav--mobile').getByRole('link', { name: 'SABONETES', exact: true });
    const soapsHrefAgain = await soapsLinkAgain.getAttribute('href');
    await soapsLinkAgain.click();
    await expect(page).toHaveURL(/\/local-preview\/soaps\//);
    clickDestinations.push({ control: 'Sabonetes para logo mobile', href: soapsHrefAgain, finalUrl: new URL(page.url()).pathname });
    const logo = page.locator('.manz-soaps-header__wordmark');
    const logoHref = await logo.getAttribute('href');
    await logo.click();
    await expect(page).toHaveURL(/\/local-preview\/hero-v2\/$/);
    clickDestinations.push({ control: 'Logo mobile', href: logoHref, finalUrl: new URL(page.url()).pathname });
    await page.locator('header-drawer summary').click();
    const trackingLink = page.locator('.manz-hero-nav--mobile').getByRole('link', { name: 'RASTREAMENTO DE PEDIDOS', exact: true });
    const trackingHref = await trackingLink.getAttribute('href');
    await trackingLink.click({ force: true });
    await expect(page).toHaveURL(/\/local-preview\/hero-v2\/$/);
    await expect(page.locator('#LocalPreviewStatus')).toContainText('pendente');
    clickDestinations.push({ control: 'Rastreamento mobile', href: trackingHref, finalUrl: new URL(page.url()).pathname, result: 'aviso de prévia pendente' });
  }

  await page.goto(home);
  const soapsCta = page.locator('.manz-more__cta');
  const soapsCtaHref = await soapsCta.getAttribute('href');
  await soapsCta.click();
  await expect(page).toHaveURL(/\/local-preview\/soaps\//);
  clickDestinations.push({ control: 'Conheça nossos sabonetes', href: soapsCtaHref, finalUrl: new URL(page.url()).pathname });

  await info.attach('homepage-menu-destinations', {
    body: JSON.stringify({ viewport: page.viewportSize(), menu: ['INÍCIO', 'SABONETES', 'RASTREAMENTO DE PEDIDOS'], accessoriesVisible: false, clickDestinations }, null, 2),
    contentType: 'application/json'
  });
});

test('Flow E: local account click shows the pending notice; Shopify Liquid keeps official routes', async ({ page }, info) => {
  const externalRequests = [];
  page.on('request', request => {
    if (new URL(request.url()).hostname !== 'localhost') externalRequests.push(request.url());
  });
  await page.goto(home);
  const account = page.locator('.header__icon--account');
  await expect(account).toHaveAttribute('href', '#local-account-pending');
  const startUrl = page.url();
  await account.click();
  await expect(page).toHaveURL(startUrl);
  await expect(page.locator('#LocalPreviewStatus')).toHaveText('O acesso à conta precisa ser validado na Shopify.');
  expect(externalRequests).toEqual([]);

  const header = fs.readFileSync(path.resolve('sections/header.liquid'), 'utf8');
  const search = fs.readFileSync(path.resolve('snippets/header-search.liquid'), 'utf8');
  const predictiveSearch = fs.readFileSync(path.resolve('assets/predictive-search.js'), 'utf8');
  expect(header).toContain('{{ routes.cart_url }}');
  expect(header).toContain('{{ routes.account_url }}');
  expect(header).toContain('{{ routes.account_login_url }}');
  expect(search).toContain('{{ routes.search_url }}');
  expect(search).toContain('<predictive-search');
  expect(predictiveSearch).toContain('routes.predictive_search_url');
  expect(fs.readFileSync(path.resolve('snippets/manz-hero-navigation.liquid'), 'utf8')).not.toContain('localhost');
  await info.attach('account-preview-and-shopify-route-check', {
    body: JSON.stringify({ finalUrl: page.url(), notice: await page.locator('#LocalPreviewStatus').innerText(), externalRequests, liquidRoutes: ['routes.account_url', 'routes.account_login_url', 'routes.cart_url', 'routes.search_url', 'routes.predictive_search_url'] }, null, 2),
    contentType: 'application/json'
  });
});
