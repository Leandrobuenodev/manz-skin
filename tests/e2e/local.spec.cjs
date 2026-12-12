const {test,expect}=require('@playwright/test');
const fs=require('node:fs');
const snapshot=require('../../local-preview/catalog/catalog-data.json');
const settings=require('../../local-preview/catalog/catalog-settings.json');
const home='/local-preview/hero-v2/';
const catalog='/local-preview/all-products/';
async function ready(page){await expect(page.locator('#product-grid')).toHaveAttribute('aria-busy','false');}
async function attach(info,name,data){await info.attach(name,{body:JSON.stringify(data,null,2),contentType:'application/json'});}
async function screenshot(page,info,name){fs.mkdirSync('audit-results/screenshots',{recursive:true});await page.screenshot({path:`audit-results/screenshots/${info.project.name}-${name}.png`});}
test.beforeEach(async({page})=>{
 page.auditErrors=[];page.auditNetwork=[];page.on('pageerror',e=>page.auditErrors.push(e.message));page.on('requestfailed',r=>page.auditNetwork.push({url:r.url(),error:r.failure()?.errorText}));
});
test.afterEach(async({page},info)=>{await attach(info,'javascript-errors',page.auditErrors);await attach(info,'failed-network-requests',page.auditNetwork);expect(page.auditErrors).toEqual([]);});
test('Home → catalog: three categories, count, accessories retained and history',async({page},info)=>{
 await page.goto(home);await page.locator('a[data-local-route="all-products"]:visible').first().click();await ready(page);
 await expect(page.locator('.manz-catalog-categories a')).toHaveText(['Todos','Sabonetes','Skincare']);
 for(const [scope,count] of [['all',14],['body',6],['sabonetes-de-tratamento',6],['all',14]]){
  await page.locator(`[data-catalog-collection="${scope}"]`).click();await ready(page);
  await expect(page.locator('#product-grid > li')).toHaveCount(count);await expect(page.locator('[data-catalog-count]')).toHaveText(`${count} produtos`);
 }
 for(const h of settings.collections.acessorios) await expect(page.locator(`[data-product-handle="${h}"]`)).toHaveCount(1);
 await page.goBack();await ready(page);await expect(page.locator('#product-grid > li')).toHaveCount(6);
 await page.goForward();await ready(page);await expect(page.locator('#product-grid > li')).toHaveCount(14);
 await screenshot(page,info,'catalog');
});
test('local sorting executes all four orders on actual product data',async({page})=>{
 await page.goto(catalog);await ready(page);
 for(const sort of ['price-ascending','price-descending','title-ascending','title-descending']){
  await page.locator('[data-local-catalog-sort]').selectOption(sort);
  const handles=await page.locator('#product-grid > li').evaluateAll(items=>items.map(x=>x.dataset.productHandle));
  const products=handles.map(h=>snapshot.products.find(p=>p.handle===h));
  const values=products.map(p=>sort.startsWith('price')?Math.min(...p.variants.map(v=>Number(v.price))):p.title);
  for(let i=1;i<values.length;i++) {const cmp=typeof values[i]==='number'?values[i]-values[i-1]:values[i].localeCompare(values[i-1],'pt-BR');expect(sort.endsWith('ascending')?cmp>=0:cmp<=0).toBeTruthy();}
  expect(new URL(page.url()).searchParams.get('sort_by')).toBe(sort);
 }
});
test('product action records external destination, not a local product approval',async({page},info)=>{
 await page.goto(catalog);await ready(page);const action=page.locator('#product-grid .quick-add a').first();const href=await action.getAttribute('href');await action.click();expect(page.url()).toBe(href);await attach(info,'product-destination',{href,classification:'NÃO VALIDADO — DEPENDE DA SHOPIFY',note:'External destination opened directly; no purchase test performed'});
});
test('search focus, X, Escape and menu → search preserve header',async({page},info)=>{
 await page.goto(catalog);const summary=page.locator('.header__search summary');const header=page.locator('.header');const box=await header.boundingBox();
 await summary.click();const input=page.locator('.header__search input[name=q]');await expect(input).toBeFocused();await input.fill('sabonete');expect(await header.boundingBox()).toEqual(box);
 await screenshot(page,info,'search');await page.locator('.search-modal__close-button').click();await expect(page.locator('.header__search details')).not.toHaveAttribute('open','');
 if(info.project.use.viewport.width<750){const menu=page.locator('header-drawer summary');await menu.click();await expect(menu).toHaveAttribute('aria-expanded','true');await page.keyboard.press('Escape');await expect(menu).toHaveAttribute('aria-expanded','false');}
 await summary.click();await page.keyboard.press('Escape');await expect(page.locator('.header__search details')).not.toHaveAttribute('open','');
});
test('preview search suggestions, Enter and account/cart stay inside the local experience',async({page},info)=>{
 await page.goto(home);await page.locator('.header__search summary').click();const input=page.locator('.header__search input[name=q]');await input.fill('argila');
 const suggestion=page.locator('.manz-local-search-suggestion');await expect(suggestion.first()).toBeVisible();
 const first=await suggestion.first().evaluate(a=>({href:a.href,title:a.innerText.trim(),image:a.querySelector('img')?.src}));await attach(info,'local-search-suggestion',first);expect(new URL(first.href).pathname).toBe(catalog);
 await input.press('Enter');await expect(page).toHaveURL(/local-preview\/all-products\/\?q=argila/);await ready(page);expect(await page.locator('#product-grid > li').count()).toBeGreaterThan(0);
 await page.goto(home);const account=page.locator('.header__icon--account');await account.click();await expect(page).toHaveURL(/local-preview\/hero-v2\//);await expect(page.locator('#LocalPreviewStatus')).toHaveText('O acesso \u00e0 conta precisa ser validado na Shopify.');
 await page.goto(home);await page.locator('.header__icon--cart').click();await expect(page).toHaveURL(/local-preview\/cart\/$/);await expect(page.locator('.cart__empty-text')).toBeVisible();
 await page.goto(home);await page.locator('a[data-local-route="all-products"]:visible').first().click();await ready(page);await page.locator('.header__icon--cart').click();await expect(page).toHaveURL(/local-preview\/cart\/$/);await expect(page.locator('.cart__empty-text')).toBeVisible();
});
test('search suggestions use snapshot products and closing the modal works',async({page},info)=>{
 await page.goto(home);const summary=page.locator('.header__search summary');await summary.click();const input=page.locator('.header__search input[name=q]');
 for(const query of ['sabonete','cal\u00eandula']){await input.fill(query);await expect(page.locator('.manz-local-search-suggestion').first()).toBeVisible();const names=await page.locator('.manz-local-search-suggestion__title').allTextContents();expect(names.length).toBeGreaterThan(0);}
 await input.fill('termo inexistente');await expect(page.locator('.manz-local-search-suggestions')).toContainText('Nenhum produto encontrado');await input.press('Enter');await expect.poll(()=>new URL(page.url()).searchParams.get('q')).toBe('termo inexistente');await ready(page);await expect(page.locator('[data-catalog-empty]')).toBeVisible();
 await page.goto(home);await page.locator('.header__search summary').click();await page.locator('input[name=q]').fill('argila');await expect(page.locator('.manz-local-search-suggestion').first()).toBeVisible();await page.locator('.search-modal__close-button').click();await expect(page.locator('.header__search details')).not.toHaveAttribute('open','');
 await page.locator('.header__search summary').click();await page.keyboard.press('Escape');await expect(page.locator('.header__search details')).not.toHaveAttribute('open','');
});
test('profile is local-only and order tracking remains a documented pending external destination',async({page},info)=>{
 await page.goto(home);const account=page.locator('.header__icon--account');await expect(account).toHaveAttribute('href','#local-account-pending');await account.click();await expect(page.locator('#LocalPreviewStatus')).toHaveText('O acesso \u00e0 conta precisa ser validado na Shopify.');
 await page.goto(catalog);await ready(page);if(info.project.use.viewport.width<750)await page.locator('header-drawer summary').click();const tracking=page.getByRole('link',{name:'RASTREAMENTO DE PEDIDOS',exact:true}).filter({visible:true}).first();const trackingHref=await tracking.getAttribute('href');await attach(info,'tracking-destination',{href:trackingHref,classification:'Pendente: destino Shopify fora da pr\u00e9via local; comportamento n\u00e3o alterado'});
 await page.goto(home);if(info.project.use.viewport.width<750) await page.locator('header-drawer summary').click();const homeTracking=page.getByRole('link',{name:'RASTREAMENTO DE PEDIDOS',exact:true}).filter({visible:true}).first();await homeTracking.click({force:true});await expect(page).toHaveURL(/local-preview\/hero-v2\//);await expect(page.locator('#LocalPreviewStatus')).toContainText('pendente');
});
test('carousel arrows, autoplay, hover pause and resume',async({page},info)=>{
 await page.goto(home);await expect.poll(()=>page.locator('manz-hero').evaluate(el=>!!el.carousel?.ready)).toBe(true);
 const state=()=>page.locator('manz-hero').evaluate(el=>({index:el.carousel.index,paused:el.carousel.isPaused(),count:el.carousel.slides.length}));
 const first=await state();await page.locator('[data-manz-carousel-next]:visible').click();await expect.poll(async()=>(await state()).index).toBe((first.index+1)%first.count);await page.waitForTimeout(1000);
 await page.locator('[data-manz-carousel-previous]:visible').click();await expect.poll(async()=>(await state()).index).toBe(first.index);await page.waitForTimeout(1000);
 await page.locator('manz-hero').hover();const held=(await state()).index;await page.waitForTimeout(5500);expect((await state()).index).toBe(held);
 await page.locator('manz-hero').evaluate(el=>el.blur());await page.locator('[data-manz-carousel-previous]:visible').evaluate(el=>el.blur());await page.mouse.move(-10,-10);
 await expect.poll(async()=>(await state()).index,{timeout:9000}).not.toBe(held);await screenshot(page,info,'home');
});
test('soap navigation, six products, editorial links and responsive images',async({page},info)=>{
 await page.goto(home);const soap=page.locator('a[data-local-route="soaps"]:visible').last();await soap.click();await ready(page);await expect(page.locator('#product-grid > li')).toHaveCount(6);
 await expect(page.locator('body')).not.toContainText('Catálogo Shopify consultado');await screenshot(page,info,'soaps');
 await page.locator('.manz-soaps-final').scrollIntoViewIfNeeded();await page.waitForTimeout(500);await screenshot(page,info,'editorial');await page.locator('.manz-soaps-final__button').click();await ready(page);await expect(page).toHaveURL(/all-products/);
 await page.goto('/local-preview/soaps/');await ready(page);await page.locator('.manz-soaps-header__back').click();expect(page.url()).not.toContain('/soaps/');
});
test('responsive pages: no overflow, failed local images or JS exceptions',async({page},info)=>{
 const failures=[];page.on('response',r=>{if(r.status()>=400&&new URL(r.url()).hostname==='127.0.0.1')failures.push({url:r.url(),status:r.status()})});
 for(const route of [home,catalog,'/local-preview/soaps/']){
  await page.goto(route);if(route!==home)await ready(page);
  if(route===home){
   // Visit every slide before requiring its lazy photograph to be downloaded.
   await page.emulateMedia({reducedMotion:'reduce'});
   const hero=page.locator('manz-hero');await expect.poll(()=>hero.evaluate(el=>!!el.carousel?.ready)).toBe(true);
   const count=await hero.evaluate(el=>el.carousel.slides.length);
   for(let i=0;i<count;i++){
    const index=await hero.evaluate(el=>el.carousel.index);await page.locator('[data-manz-carousel-next]:visible').click();
    await expect.poll(()=>hero.evaluate(el=>el.carousel.index)).toBe((index+1)%count);
   }
  }
  await page.evaluate(async()=>{for(let y=0;y<document.body.scrollHeight;y+=600){scrollTo(0,y);await new Promise(r=>setTimeout(r,75))}scrollTo(0,0)});
  await expect.poll(()=>page.evaluate(()=>Array.from(document.images).filter(i=>i.getBoundingClientRect().width>0&&(!i.complete||i.naturalWidth===0)).map(i=>i.currentSrc||i.src)),{timeout:15000}).toEqual([]);
  const geometry=await page.evaluate(()=>({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,overflow:document.documentElement.scrollWidth>innerWidth}));await attach(info,`geometry-${route.split('/').filter(Boolean).pop()}`,geometry);
  expect(geometry.overflow).toBe(false);
 }
 await attach(info,'local-http-errors',failures);expect(failures).toEqual([]);
});
