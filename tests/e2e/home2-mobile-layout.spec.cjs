const { test, expect } = require('@playwright/test');
const fs = require('node:fs/promises');
const path = require('node:path');

const captureDir = path.resolve('audit-results/sprint05/home2');

test('Home 2: mobile editorial flow and desktop regression capture', async ({ page }, testInfo) => {
  const { width, height } = testInfo.project.use.viewport;
  const isMobile = width <= 749;

  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const section = page.locator('#ManzMoreHome2');
  await expect(section).toBeVisible();
  await section.scrollIntoViewIfNeeded();
  const image = section.locator('.manz-more__plate-image').first();
  await image.evaluate((element) => element.decode());

  const heading = section.locator('.manz-more__heading');
  const description = section.locator('.manz-more__text');
  const cta = section.locator('.manz-more__cta');
  const benefitItems = section.locator('.manz-more__feature');
  await expect(heading).toContainText('more');
  await expect(description).toBeVisible();
  expect((await description.innerText()).trim().length).toBeGreaterThan(300);
  await expect(cta).toBeVisible();
  await expect(benefitItems).toHaveCount(4);
  await expect(section.locator('.manz-more__feature-title')).toHaveText(['vegano', 'natural', 'reciclável', 'biodegradável']);

  const geometry = await page.evaluate(() => {
    const rect = (element) => {
      const box = element.getBoundingClientRect();
      return { left: box.left, right: box.right, top: box.top + scrollY, bottom: box.bottom + scrollY };
    };
    const section = document.querySelector('#ManzMoreHome2');
    const image = section.querySelector('.manz-more__plate-image');
    const cta = section.querySelector('.manz-more__cta');
    const benefits = section.querySelector('.manz-more__benefits');
    const footer = document.querySelector('footer.manz-footer, footer');
    return {
      viewportWidth: innerWidth,
      documentWidth: document.documentElement.scrollWidth,
      section: rect(section),
      image: { src: image.currentSrc, width: image.naturalWidth, height: image.naturalHeight, box: rect(image) },
      heading: rect(section.querySelector('.manz-more__heading')),
      description: rect(section.querySelector('.manz-more__text')),
      cta: rect(cta),
      benefits: rect(benefits),
      footer: footer ? rect(footer) : null,
      sectionBackground: getComputedStyle(section).backgroundColor,
      benefitsSurface: getComputedStyle(benefits).backgroundColor,
      benefitsBlur: getComputedStyle(benefits).backdropFilter,
    };
  });

  expect(geometry.documentWidth).toBeLessThanOrEqual(geometry.viewportWidth);
  expect(geometry.cta.bottom).toBeLessThanOrEqual(geometry.benefits.top + 1);
  expect(geometry.footer).not.toBeNull();
  expect(geometry.footer.top).toBeGreaterThanOrEqual(geometry.benefits.bottom);
  await fs.mkdir(captureDir, { recursive: true });
  const suffix = `${width}x${height}`;

  if (isMobile) {
    expect(geometry.image.src).toContain('manz-more-home2-mobile-final.webp');
    expect(geometry.image.width).toBe(941);
    expect(geometry.image.height).toBe(1671);
    expect(geometry.benefitsSurface).not.toContain('57, 55, 47');
    expect(geometry.benefitsBlur).toContain('blur(8px)');
    expect(geometry.footer.top - geometry.benefits.bottom).toBeCloseTo(28, 0);
    await page.evaluate((top) => scrollTo(0, top - innerHeight * 0.62), geometry.footer.top);
    const gapHit = await page.evaluate(() => {
      const section = document.querySelector('#ManzMoreHome2');
      const benefits = section.querySelector('.manz-more__benefits').getBoundingClientRect();
      const footer = document.querySelector('footer.manz-footer').getBoundingClientRect();
      const element = document.elementFromPoint(innerWidth / 2, (benefits.bottom + footer.top) / 2);
      return { containedByHome2: section.contains(element), elementId: element?.id || '', tag: element?.tagName || '' };
    });
    expect(gapHit.containedByHome2).toBe(true);
    await page.screenshot({ path: path.join(captureDir, `after-joint-${suffix}.png`), animations: 'disabled' });
  } else {
    expect(geometry.image.src).toContain('manz-more-home-web-plate.webp');
    await page.evaluate((top) => scrollTo(0, top - innerHeight * 0.62), geometry.footer.top);
    await page.screenshot({ path: path.join(captureDir, `after-joint-${suffix}.png`), animations: 'disabled' });
  }

  await section.screenshot({ path: path.join(captureDir, `after-${suffix}.png`), animations: 'disabled' });
  await page.locator('footer.manz-footer, footer').first().screenshot({ path: path.join(captureDir, `after-footer-${suffix}.png`), animations: 'disabled' });
  await fs.writeFile(path.join(captureDir, `after-${suffix}.json`), `${JSON.stringify(geometry, null, 2)}\n`);

  await cta.click();
  await expect(page).toHaveURL('/sabonetes/');
});

test('Hero switches art direction and loads a requested slide', async ({ page }) => {
  const initial = page.viewportSize();
  const mobile = initial.width < 750;
  const requests = [];
  page.on('request', request => requests.push(request.url()));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const view = name => page.locator('[data-manz-carousel-view="' + name + '"]');
  const image = name => view(name).locator('[data-manz-carousel-slide]:not([aria-hidden="true"]) img');
  await expect(page.locator('main h1')).toHaveCount(1);
  await expect(view(mobile ? 'desktop' : 'mobile')).toBeHidden();
  await expect.poll(() => image(mobile ? 'mobile' : 'desktop').evaluate(img => img.currentSrc))
    .toContain(mobile ? 'manz-home-mobile-01-' : 'manz-hero-slide-01-retrato-tres-mulheres');
  expect(requests.some(url => url.includes(mobile ? 'manz-hero-slide-01-retrato-tres-mulheres' : 'manz-home-mobile-01-'))).toBe(false);
  expect(requests.some(url => url.includes('manz-hero-v2-soaps-'))).toBe(false);
  if (mobile) {
    await page.locator('[data-manz-carousel-indicator="3"]').click();
    await expect(page.locator('[data-manz-carousel-indicator="3"]')).toHaveAttribute('aria-current', 'true');
    await expect.poll(() => image('mobile').evaluate(img => img.currentSrc)).toContain('manz-home-mobile-04-');
  } else {
    await page.locator('[data-manz-carousel-next]').click();
    await expect.poll(() => image('desktop').evaluate(img => img.currentSrc)).toContain('manz-hero-slide-02-');
  }
  await image(mobile ? 'mobile' : 'desktop').evaluate(img => img.decode());
  await page.setViewportSize({ ...initial, width: mobile ? 1440 : 390 });
  await expect(view(mobile ? 'desktop' : 'mobile')).toBeVisible();
  await expect.poll(() => image(mobile ? 'desktop' : 'mobile').evaluate(img => img.currentSrc))
    .toContain(mobile ? 'manz-hero-slide-01-retrato-tres-mulheres' : 'manz-home-mobile-01-');
  await image(mobile ? 'desktop' : 'mobile').evaluate(img => img.decode());
});
