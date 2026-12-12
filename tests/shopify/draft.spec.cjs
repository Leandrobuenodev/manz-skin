const {test,expect}=require('@playwright/test');
const draft=process.env.SHOPIFY_DRAFT_URL;
const valid=draft&&new URL(draft).searchParams.has('preview_theme_id');
test.skip(!valid,'NÃO VALIDADO — DEPENDE DA SHOPIFY: informe URL de rascunho com preview_theme_id; sem fallback para produção.');
test.beforeEach(async({page})=>{
 await page.goto(draft);
 // A banner identifies the unpublished theme; fail if preview state was lost.
 await expect(page.locator('#preview-bar-iframe')).toBeAttached();
});
test('draft native catalog and three categories',async({page})=>{
 await page.goto('/collections/all');await expect(page.locator('.manz-catalog-categories')).toContainText('Skincare');await expect(page.locator('.manz-catalog-categories')).not.toContainText('Acessórios');await expect(page.locator('#product-grid > li').first()).toBeVisible();
});
test('draft predictive search returns suggestions from Shopify',async({page})=>{
 await page.locator('.header__search summary:visible').first().click();await page.locator('.header__search details[open] input[name=q]').fill('sabonete');await expect(page.locator('[data-predictive-search] a:visible').first()).toBeVisible();
});
test('draft result page and zero results',async({page})=>{
 await page.goto('/search?q=sabonete');await expect(page.locator('.template-search')).toBeVisible();await expect(page.locator('.product-card-wrapper').first()).toBeVisible();await page.goto('/search?q=manz-no-result-987654321');await expect(page.locator('.template-search--empty')).toBeVisible();
});
test('draft product gallery, title, quantity and variant controls',async({page})=>{
 await page.goto('/collections/all');
 await page.locator('#product-grid .manz-catalog-card__link:visible').first().click();
 const product=page.locator('section[id^="MainProduct-"]');
 await expect(product.locator('product-info')).toBeVisible();
 await expect(product.locator('.product__title h1')).toBeVisible();
 await expect(product.locator('product-form [name=id]')).toHaveCount(1);
 await expect(product.locator('input[name=quantity]')).toBeVisible();
 await expect(product.locator('.product__media img:visible').first()).toBeVisible();
});
test('draft empty cart and tracking page configuration',async({page})=>{
 // Do not execute Yampi on cart: its initialization can POST to external services.
 await page.route(/api\.(dooki\.com\.br|yampi\.io)/,r=>r.abort());
 await page.goto('/cart');await expect(page.locator('cart-items')).toBeAttached();await page.goto('/pages/rastreamento-de-pedidos');await expect(page.locator('.manz-order-tracking')).toBeVisible();await expect(page.locator('.manz-order-tracking__cta')).toHaveAttribute('href',/^https:\/\//);
});
test('draft disposable cart add, quantity, persistence, remove and subtotal',async({page,context})=>{
 test.skip(process.env.ALLOW_SHOPIFY_CART_TESTS!=='1'||!process.env.SHOPIFY_TEST_VARIANT_ID,'Requires explicit opt-in and a known available test variant; creates no order.');
 const variant=process.env.SHOPIFY_TEST_VARIANT_ID;
 const request=context.request;
 const empty=await request.get('/cart.js');expect((await empty.json()).item_count).toBe(0);
 try {
  const add=await request.post('/cart/add.js',{data:{items:[{id:Number(variant),quantity:1}]}});expect(add.ok()).toBeTruthy();
  let cart=await (await request.get('/cart.js')).json();expect(cart.item_count).toBe(1);expect(cart.total_price).toBeGreaterThan(0);
  const change=await request.post('/cart/change.js',{data:{id:cart.items[0].key,quantity:2}});expect(change.ok()).toBeTruthy();cart=await change.json();expect(cart.item_count).toBe(2);expect(cart.total_price).toBe(cart.items[0].final_line_price);
  await page.reload();expect((await (await request.get('/cart.js')).json()).item_count).toBe(2);
  const remove=await request.post('/cart/change.js',{data:{id:cart.items[0].key,quantity:0}});expect((await remove.json()).item_count).toBe(0);
 } finally {await request.post('/cart/clear.js');}
});
