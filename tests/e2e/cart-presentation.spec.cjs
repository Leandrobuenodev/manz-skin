const { test, expect } = require('@playwright/test');
const snapshot = require('../../local-preview/catalog/catalog-data.json');

const multiVariant = snapshot.products.find(({ variants }) => variants.filter(({ available }) => available).length > 1);
const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

async function openCart(page) {
  await page.goto('/cart/');
  await expect(page.locator('#ManzPreviewCart')).toHaveAttribute('aria-busy', 'false');
}

test('empty cart renders its responsive layout and leads back to the catalog', async ({ page }, info) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await openCart(page);
  await expect(page.getByRole('heading', { name: 'O carrinho está vazio' })).toBeVisible();
  await expect(page.locator('.header__icon--account')).toBeHidden();
  await expect(page.locator('.cart-item')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(page.viewportSize().width);
  await expect(page.locator('footer')).toBeVisible();
  await page.screenshot({ path: info.outputPath('empty.png'), fullPage: true });
  await page.getByRole('link', { name: 'Voltar à loja', exact: true }).click();
  await expect(page).toHaveURL('/todos-os-produtos/');
  expect(errors).toEqual([]);
});

test('empty-cart recommendations add the advertised product and quantity', async ({ page }) => {
  await openCart(page);
  const recommendations = page.locator('.manz-cart-recommendations');
  const cards = recommendations.locator('.manz-cart-recommendation-card');
  await expect(cards).toHaveCount(4);
  if (page.viewportSize().width < 990) {
    await expect(recommendations).toBeHidden();
    await page.setViewportSize({ width: 990, height: 900 });
  }
  await expect(recommendations).toBeVisible();
  const choice = cards.first();
  const title = await choice.locator('.manz-cart-recommendation-card__title').innerText();
  const id = await choice.getAttribute('data-variant-id');
  await choice.getByRole('button', { name: /Adicionar/ }).click();
  const line = page.locator('.cart-item');
  await expect(line).toHaveCount(1);
  await expect(line).toHaveAttribute('data-variant-id', id);
  await expect(line.locator('.cart-item__name')).toHaveText(title);
  await expect(line.getByRole('spinbutton')).toHaveValue('1');
  await expect(recommendations).toBeHidden();
});

test('variant selection survives the cart, quantity edits and reload, and can be removed', async ({ page }, info) => {
  await page.goto('/products/' + multiVariant.handle + '/');
  const variant = multiVariant.variants.filter(({ available }) => available)[1];
  const option = page.getByRole('radio', { name: variant.title, exact: true });
  await option.check();
  await expect(option).toBeChecked();
  await expect(page.locator('#ManzProductPrice')).toHaveText(currency.format(variant.price));
  await page.getByRole('button', { name: 'Aumentar quantidade' }).click();
  await page.getByRole('button', { name: 'Adicionar ao carrinho' }).click();
  await page.locator('.manz-product-preview__cart-link').click();
  await expect(page).toHaveURL('/cart/');
  const line = page.locator('.cart-item');
  await expect(line).toHaveAttribute('data-variant-id', String(variant.id));
  await expect(line.locator('.cart-item__name')).toHaveText(multiVariant.title);
  await expect(line.locator('.product-option').last()).toHaveText(variant.title);
  await expect(line.getByRole('spinbutton')).toHaveValue('2');
  await expect(page.locator('#ManzPreviewCartTotal')).toHaveText(currency.format(variant.price * 2));
  await page.screenshot({ path: info.outputPath('filled.png'), fullPage: true });

  await line.getByRole('button', { name: /Aumentar quantidade/ }).click();
  await expect(line.getByRole('spinbutton')).toHaveValue('3');
  await expect(page.locator('#ManzPreviewCartTotal')).toHaveText(currency.format(variant.price * 3));
  await page.reload();
  await expect(line.getByRole('spinbutton')).toHaveValue('3');
  await expect(page.getByRole('button', { name: 'Checkout indisponível na prévia' })).toBeDisabled();
  await line.getByRole('button', { name: /Remover/ }).click();
  await expect(line).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'O carrinho está vazio' })).toBeVisible();
});
