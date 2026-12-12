const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('@playwright/test');

const phase = process.argv[2] || 'inspection';
const outputDir = path.resolve(__dirname, '../local-preview/all-products/captures-catalog-refinement');
const viewports = [
  { width: 375, height: 812 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
];

function rect(element) {
  const box = element.getBoundingClientRect();
  return { x: box.x, y: box.y, width: box.width, height: box.height };
}

(async () => {
  fs.mkdirSync(outputDir, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome', headless: true });

  for (const viewport of viewports) {
    const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
    await page.goto('http://127.0.0.1:8001/local-preview/all-products/');
    await page.waitForFunction(() => document.querySelector('#product-grid')?.getAttribute('aria-busy') === 'false');

    const metrics = await page.evaluate(() => {
      const box = element => {
        const { x, y, width, height } = element.getBoundingClientRect();
        return { x, y, width, height };
      };
      const computed = (element, pseudo) => {
        const style = getComputedStyle(element, pseudo);
        return {
          width: style.width,
          height: style.height,
          minWidth: style.minWidth,
          minHeight: style.minHeight,
          padding: style.padding,
          gap: style.gap,
          flexShrink: style.flexShrink,
          transform: style.transform,
          gridTemplateColumns: style.gridTemplateColumns,
        };
      };
      const pathSize = svg => {
        const shape = svg.querySelector('path');
        if (!shape) return null;
        const bounds = shape.getBBox();
        const viewBox = svg.viewBox.baseVal;
        const size = box(svg);
        const x = size.x + bounds.x / viewBox.width * size.width;
        const y = size.y + bounds.y / viewBox.height * size.height;
        return {
          x,
          y,
          width: bounds.width / viewBox.width * size.width,
          height: bounds.height / viewBox.height * size.height,
          centerOffsetX: x + bounds.width / viewBox.width * size.width / 2 - (size.x + size.width / 2),
          centerOffsetY: y + bounds.height / viewBox.height * size.height / 2 - (size.y + size.height / 2),
        };
      };
      const header = document.querySelector('.section-header .header');
      const sectionHeader = document.querySelector('.section-header');
      const logo = sectionHeader.querySelector('.header__heading-link');
      const wordmark = logo.querySelector('.manz-hero-wordmark, img');
      const menu = sectionHeader.querySelector('header-drawer summary');
      const icons = [...sectionHeader.querySelectorAll('.header__icons .header__icon')];
      return {
        viewport: { width: innerWidth, height: innerHeight, devicePixelRatio },
        sectionHeader: { rect: box(sectionHeader), style: computed(sectionHeader) },
        row: { rect: box(header), style: computed(header) },
        logo: { rect: box(logo), visualRect: box(wordmark), style: computed(wordmark) },
        menu: {
          rect: box(menu),
          style: computed(menu),
          circle: { width: computed(menu, '::after').width, height: computed(menu, '::after').height },
          svg: box(menu.querySelector('.icon-hamburger')),
          svgStyle: computed(menu.querySelector('.icon-hamburger')),
          drawing: pathSize(menu.querySelector('.icon-hamburger')),
        },
        actionGroup: {
          rect: box(sectionHeader.querySelector('.header__icons')),
          style: computed(sectionHeader.querySelector('.header__icons')),
          controls: icons.map(control => {
            const svg = control.querySelector('svg:not(.modal__toggle-close)') || control.querySelector('svg');
            return {
              className: control.className,
              rect: box(control),
              style: computed(control),
              circle: { width: computed(control, '::after').width, height: computed(control, '::after').height },
              svg: box(svg),
              svgStyle: computed(svg),
              drawing: pathSize(svg),
            };
          }),
        },
      };
    });

    const stem = `${phase}-header-${viewport.width}x${viewport.height}`;
    await page.screenshot({ path: path.join(outputDir, `${stem}.png`) });
    fs.writeFileSync(path.join(outputDir, `${stem}.json`), `${JSON.stringify(metrics, null, 2)}\n`);
    console.log(`${stem}: ${JSON.stringify(metrics)}`);
    await page.close();
  }

  await browser.close();
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
