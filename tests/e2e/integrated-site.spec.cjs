const { test, expect } = require('@playwright/test');

const routes = {
  home: '/',
  soaps: '/sabonetes/',
  catalog: '/todos-os-produtos/',
  tracking: '/pages/rastreamento-de-pedidos/',
  cart: '/cart/',
  about: '/quem-somos/'
};

test.beforeEach(async ({ page }) => page.setDefaultNavigationTimeout(15000));

async function openNavigation(page) {
  if (page.viewportSize().width < 1024) await page.locator('header-drawer summary').click();
  return page.locator('.manz-hero-nav:visible');
}

async function headerMetrics(page) {
  return page.locator('.section-header').evaluate((element) => {
    const bar = element.querySelector('.header-wrapper').getBoundingClientRect();
    const logo = element.querySelector('.manz-hero-wordmark');
    return {
      width: bar.width,
      height: bar.height,
      x: bar.x,
      logoFontSize: getComputedStyle(logo).fontSize,
      logoFontFamily: getComputedStyle(logo).fontFamily,
      logoWidth: logo.getBoundingClientRect().width,
      iconSize: getComputedStyle(element.querySelector('.header__icon--cart')).width
    };
  });
}

test('all local routes share the same header, and navigation stays on this preview', async ({ page }) => {
  const headerSizes = [];
  for (const route of [routes.home, routes.soaps, routes.catalog, routes.tracking, routes.cart, routes.about]) {
    await page.goto(route, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => document.fonts.ready);
    const header = page.locator('.section-header .manz-global-header');
    await expect(header).toBeVisible();
    await expect(page.locator('.header__icon--account')).toBeHidden();
    await expect(page.locator('.header__search summary')).toBeVisible();
    await expect(page.locator('.header__icon--cart')).toHaveAttribute('href', routes.cart);
    headerSizes.push(await headerMetrics(page));

    const navigation = await openNavigation(page);
    const links = navigation.locator('[data-local-route]');
    await expect(links).toHaveCount(4);
    const expectedCurrent = new Map([
      [routes.home, 'home'],
      [routes.soaps, 'soaps'],
      [routes.catalog, 'all-products'],
      [routes.tracking, 'tracking']
    ]).get(route);
    if (expectedCurrent) {
      const currentLink = navigation.locator(`[data-local-route="${expectedCurrent}"][aria-current="page"]`);
      await expect(currentLink).toBeVisible();
    } else {
      await expect(links.locator('[aria-current="page"]')).toHaveCount(0);
    }
    const hrefs = await links.evaluateAll((items) => items.map((link) => link.href));
    for (const href of hrefs) expect(new URL(href).origin).toBe('http://127.0.0.1:8001');
    await page.keyboard.press('Escape');
  }

  for (const metrics of headerSizes.slice(1)) {
    expect(Math.abs(metrics.width - headerSizes[0].width)).toBeLessThanOrEqual(1);
    expect(Math.abs(metrics.height - headerSizes[0].height)).toBeLessThanOrEqual(1);
    expect(Math.abs(metrics.x - headerSizes[0].x)).toBeLessThanOrEqual(1);
    expect(metrics.logoFontSize).toBe(headerSizes[0].logoFontSize);
    expect(metrics.logoFontFamily).toBe(headerSizes[0].logoFontFamily);
    expect(Math.abs(metrics.logoWidth - headerSizes[0].logoWidth)).toBeLessThanOrEqual(1);
    expect(metrics.iconSize).toBe(headerSizes[0].iconSize);
  }

  await page.goto(routes.home, { waitUntil: 'domcontentloaded' });
  let navigation = await openNavigation(page);
  await navigation.locator('[data-local-route="soaps"]:visible').click();
  await expect(page).toHaveURL(new RegExp(`${routes.soaps.replaceAll('/', '\\/')}$`));
  await expect(page.locator('.manz-soaps__banner')).toBeVisible();
  await page.locator('.manz-soaps-howto__button').click();
  await expect(page).toHaveURL(/#manz-soaps-products$/);
  await expect(page.locator('#manz-soaps-products')).toBeInViewport();
  const soapLink = page.locator('#manz-soaps-products .manz-catalog-card__link').first();
  await expect(soapLink).toContainText('Ver produto');
  const soapUrl = new URL(await soapLink.getAttribute('href'), page.url());
  expect(soapUrl.origin).toBe('http://127.0.0.1:8001');
  expect(soapUrl.pathname).toMatch(/^\/products\/[a-z0-9-]+\/$/);
  await soapLink.click();
  await expect(page.locator('.manz-product-preview__copy h1')).not.toContainText('Carregando produto');
  const soapTitle = await page.locator('#ManzProductTitle').innerText();
  await page.locator('#ManzAddToCart').click();
  await expect(page.locator('#ManzProductFeedback')).toContainText(/adicionada/i);
  await page.locator('.manz-product-preview__cart-link').click();
  await expect(page).toHaveURL(routes.cart);
  await expect(page.locator('.cart-item__name')).toHaveText(soapTitle);
  await expect(page.locator('.cart-item input[type="number"]')).toHaveValue('1');
  await page.goBack();
  await page.goBack();
  await expect(page).toHaveURL(/\/sabonetes\/#manz-soaps-products$/);
  await page.locator('.manz-soaps-story__button').click();
  await expect(page).toHaveURL(routes.about);
  await expect(page.locator('.manz-about__page-title')).toBeVisible();

  navigation = await openNavigation(page);
  await navigation.locator('[data-local-route="tracking"]:visible').click();
  await expect(page).toHaveURL(new RegExp(`${routes.tracking.replaceAll('/', '\\/')}$`));
  await expect(page.locator('.manz-order-tracking__cta')).toHaveAttribute('href', 'https://melhorrastreio.com.br/');

  navigation = await openNavigation(page);
  await navigation.locator('[data-local-route="all-products"]:visible').click();
  await expect(page).toHaveURL(new RegExp(`${routes.catalog.replaceAll('/', '\\/')}$`));
  await expect(page.locator('#product-grid')).toHaveAttribute('aria-busy', 'false');
  const catalogPhotos = page.locator('#product-grid .card__media img');
  await expect(catalogPhotos.nth(0)).toHaveAttribute('src', /manz-soap-editorial-yellow-clay\.png/);
  await expect(catalogPhotos.nth(1)).toHaveAttribute('src', /manz-soap-photo-white-clay-rosehip\.jpg/);
  await expect(catalogPhotos.nth(2)).toHaveAttribute('src', /manz-soap-photo-pink-clay-lavender\.jpg/);
  await expect(catalogPhotos.nth(3)).toHaveAttribute('src', /manz-soap-editorial-red-clay\.png/);
  for (let index = 0; index < 4; index += 1) {
    await expect(catalogPhotos.nth(index)).toHaveCSS('object-fit', 'cover');
    await expect.poll(() => catalogPhotos.nth(index).evaluate((image) => image.naturalWidth)).toBeGreaterThan(0);
  }

  const filter = page.locator('[data-catalog-collection="body"]');
  await filter.click();
  await expect(page).toHaveURL(/collection=body$/);
  await expect(filter).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('[data-catalog-count]')).toHaveText('6 produtos');
  const productLink = page.locator('#product-grid a.quick-add__submit').first();
  const productHref = new URL(await productLink.getAttribute('href'), page.url());
  expect(productHref.origin).toBe('http://127.0.0.1:8001');
  expect(productHref.pathname).toMatch(/^\/products\/[a-z0-9-]+\/$/);
  await productLink.click();
  await expect(page).toHaveURL(/\/products\/[a-z0-9-]+\/$/);
  await expect(page.locator('.manz-product-preview__copy h1')).not.toContainText('Carregando produto');
  await page.evaluate(() => document.fonts.ready);
  const productHeader = await headerMetrics(page);
  expect(Math.abs(productHeader.width - headerSizes[0].width)).toBeLessThanOrEqual(1);
  expect(Math.abs(productHeader.height - headerSizes[0].height)).toBeLessThanOrEqual(1);
  expect(productHeader.logoFontFamily).toBe(headerSizes[0].logoFontFamily);
  expect(Math.abs(productHeader.logoWidth - headerSizes[0].logoWidth)).toBeLessThanOrEqual(1);
  expect(productHeader.iconSize).toBe(headerSizes[0].iconSize);
  const productImage = page.locator('#ManzProductImage');
  await expect(productImage).toHaveAttribute('src', /^(\/assets\/|https:\/\/cdn\.shopify\.com\/)/);
  await expect(productImage).toHaveCSS('object-fit', 'cover');
  await page.locator('.header__heading-link').click();
  await expect(page).toHaveURL('/');

  await page.locator('.header__icon--cart').click();
  await expect(page).toHaveURL(new RegExp(`${routes.cart.replaceAll('/', '\\/')}$`));
  await expect(page.locator('main cart-items')).toBeAttached();
});

test('shared search suggestions and Enter work across every page', async ({ page }) => {
  const productRoute = '/products/argila-amarela-argila-roxa-manteiga-de-manga-geranio/';
  for (const route of [routes.home, routes.soaps, routes.catalog, routes.tracking, routes.cart, routes.about, productRoute]) {
    await page.goto(route, { waitUntil: 'domcontentloaded' });
    await page.locator('.header__search summary').click();
    const input = page.locator('.header__search input[name="q"]');
    await expect(input).toBeVisible();

    if (route === routes.tracking) {
      await page.locator('.header__search .search-modal__close-button').click();
      await expect(page.locator('.header__search details')).not.toHaveAttribute('open', '');
      continue;
    }

    await input.fill('argila');
    await expect(page.locator('.manz-local-search-suggestion').first()).toBeVisible();
    await input.press('Enter');
    await expect(page).toHaveURL(/\/todos-os-produtos\/\?q=argila$/);
    await expect(page.locator('#product-grid')).toHaveAttribute('aria-busy', 'false');
  }
});

test('search suggestion opens its product and adds it to the cart', async ({ page }) => {
  await page.goto(routes.home);
  await page.locator('.header__search summary').click();
  await page.locator('.header__search input[name="q"]').fill('argila');
  const suggestion = page.locator('a.manz-local-search-suggestion').first();
  await expect(suggestion).toBeVisible();
  const query = await suggestion.locator('.manz-local-search-suggestion__title').innerText();
  const resultsUrl = new URL(await suggestion.getAttribute('href'), page.url());
  expect(resultsUrl.pathname).toBe(routes.catalog);
  expect(resultsUrl.searchParams.get('q')).toBe(query);
  await suggestion.click();
  await expect(page).toHaveURL(resultsUrl.href);
  await expect(page.locator('[data-catalog-count]')).toHaveText('1 produto');
  await page.locator('#product-grid a.quick-add__submit').click();
  await expect(page).toHaveURL(/\/products\/[a-z0-9-]+\/$/);
  await expect(page.locator('#ManzProductTitle')).toHaveText(query);
  await page.locator('#ManzAddToCart').click();
  const title = await page.locator('#ManzProductTitle').innerText();
  await page.locator('.manz-product-preview__cart-link').click();
  await expect(page).toHaveURL(routes.cart);
  await expect(page.locator('.cart-item__name')).toHaveText(title);
});

test('shared glass stays readable and controls stay clickable at the responsive breakpoints', async ({ page }) => {
  const widths = page.viewportSize().width < 900 ? [320, 390, 768, 1023] : [1024, 1100, 1221, 1440];
  for (const width of widths) {
    await page.setViewportSize({ width, height: 844 });
    const missing = [];
    const recordMissing = (response) => {
      if (response.status() === 404 && new URL(response.url()).origin === 'http://127.0.0.1:8001') {
        missing.push(new URL(response.url()).pathname);
      }
    };
    page.on('response', recordMissing);
    await page.goto(routes.about);
    page.off('response', recordMissing);
    expect(missing).toEqual([]);
    expect((await page.locator('.manz-about__page-title').boundingBox()).y)
      .toBeGreaterThanOrEqual(await page.locator('.header-wrapper').evaluate((bar) => bar.getBoundingClientRect().bottom));
    for (const selector of ['.header__heading-link', '.header__search summary', '.header__icon--cart']) {
      await page.locator(selector).click({ trial: true });
    }
    await page.locator('.header__search summary').click();
    const aboutSearch = page.locator('.header__search [name="q"]');
    await expect(aboutSearch).toBeFocused();
    await aboutSearch.press('Escape');
    await expect(page.locator('.header__search summary')).toBeFocused();
    const scrollHeight = await page.evaluate(() => document.documentElement.scrollHeight);
    if (scrollHeight > 844 + 90) {
      await page.evaluate(() => window.scrollTo(0, 150));
      await expect.poll(() => page.locator('.header-wrapper').evaluate((bar) => bar.getBoundingClientRect().bottom)).toBeLessThan(0);
    }

    for (const route of [routes.home, routes.catalog]) {
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      if (route === routes.catalog) {
        await expect(page.locator('#product-grid')).toHaveAttribute('aria-busy', 'false');
        await page.evaluate(() => window.scrollTo(0, 600));
        await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
      }
      const contrast = await page.locator('.header-wrapper').evaluate((bar) => {
        const rgba = (color) => color.match(/[\d.]+/g).map(Number);
        const ink = rgba(getComputedStyle(bar.querySelector('.header__icon--cart')).color);
        const [r, g, b, alpha = 1] = rgba(getComputedStyle(bar).backgroundColor);
        const luminance = (colors) => colors.map((value) => {
          const channel = value / 255;
          return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
        }).reduce((sum, channel, i) => sum + channel * [0.2126, 0.7152, 0.0722][i], 0);
        return Math.min(...[0, 255].map((background) => {
          const surface = luminance([r, g, b].map((channel) => channel * alpha + background * (1 - alpha)));
          const foreground = luminance(ink);
          return (Math.max(surface, foreground) + 0.05) / (Math.min(surface, foreground) + 0.05);
        }));
      });
      expect(contrast).toBeGreaterThanOrEqual(4.5);
      if (width >= 1024) {
        const navEnd = await page.locator('.header > .manz-hero-nav a').last().evaluate((link) => link.getBoundingClientRect().right);
        const logoStart = await page.locator('.header__heading-link').evaluate((link) => link.getBoundingClientRect().left);
        expect(navEnd).toBeLessThanOrEqual(logoStart);
        await page.locator('.header > .manz-hero-nav a').last().click({ trial: true });
      } else {
        await page.locator('header-drawer summary').click();
        await expect(page.locator('.manz-hero-nav--mobile a').last()).toBeVisible();
        await page.keyboard.press('Escape');
      }
    }
  }
});
