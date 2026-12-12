// Run with Playwright available through node_modules or NODE_PATH.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const out = path.resolve('local-preview/validation-mobile-handoff/recheck-20261028');
fs.mkdirSync(out, { recursive: true });
(async () => {
 const browser = await chromium.launch({channel:'chrome', headless:true});
 const results = [];
 for (const [width,height] of [[375,812],[390,844],[430,932],[1440,900]]) {
  const page = await browser.newPage({viewport:{width,height}});
  const errors=[]; page.on('pageerror', e=>errors.push(e.message));
  for (const route of ['all-products','hero-v2']) {
   await page.goto(`http://127.0.0.1:8001/local-preview/${route}/`);
   await page.waitForTimeout(700);
   await page.screenshot({path:path.join(out,`${route}-${width}.png`)});
   const summary=page.locator('.header__search summary:visible').first();
   const header=page.locator('.section-header .header').first();
   const before=await header.boundingBox();
   const geometry=await page.evaluate(()=>{
    const logo=document.querySelector('.header__heading-link').getBoundingClientRect();
    return {overflow:document.documentElement.scrollWidth>innerWidth,logoOffset:Math.abs(logo.x+logo.width/2-innerWidth/2)};
   });
   await summary.click();
   const input=page.locator('.header__search details[open] input[name=q]');
   await input.waitFor({state:'visible'});
   const focused=await input.evaluate(el=>el===document.activeElement);
   await input.fill('sabonete & argila');
   const after=await header.boundingBox();
   await page.screenshot({path:path.join(out,`search-${route}-${width}.png`)});
   await page.locator('.header__search details[open] .search-modal__close-button').click();
   const closed=await page.locator('.header__search details[open]').count()===0;
   if(width<750) {
    await page.locator('header-drawer summary').first().click();
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
   }
   await summary.click(); await page.keyboard.press('Escape');
   const escaped=await page.locator('.header__search details[open]').count()===0;
   await summary.click(); await input.fill('sabonete & argila');
   let request;
   await page.route('**/search?**',async route=>{request=route.request().url();await route.fulfill({body:'Search request captured'});});
   await input.press('Enter'); await page.waitForTimeout(300);
   results.push({width,route,focused,closed,escaped,stable:JSON.stringify(before)===JSON.stringify(after),request,...geometry});
  }
  await page.goto('http://127.0.0.1:8001/local-preview/soaps/');
  await page.waitForTimeout(700);
  await page.screenshot({path:path.join(out,`soaps-${width}.png`)});
  const technical=await page.locator('body').innerText();
  const final=page.locator('.manz-soaps-final');
  // Load intermediate editorial photographs before capturing the closing area.
  await page.evaluate(async()=>{ for(let y=0;y<document.body.scrollHeight;y+=500){scrollTo(0,y);await new Promise(r=>setTimeout(r,80));} });
  await final.scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await page.screenshot({path:path.join(out,`editorial-${width}.png`)});
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
  results.push({width,soaps:await page.locator('#product-grid > li').count(),technicalAbsent:!(/Catálogo Shopify consultado|Preço e disponibilidade são confirmados|Ver sabonetes atualizados/.test(technical)),overflow,errors});
  await page.close();
 }
 fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(results,null,2));
 await browser.close(); console.log(JSON.stringify(results,null,2));
 for(const result of results) {
  if(result.route && (!result.focused || !result.closed || !result.escaped || !result.stable || !result.request?.includes('q=sabonete+%26+argila') || result.overflow || (result.width<750 && result.logoOffset>2))) throw Error('Header validation failed: '+JSON.stringify(result));
  if(!result.route && (result.soaps!==6 || !result.technicalAbsent || result.overflow || result.errors.length)) throw Error('Soap validation failed: '+JSON.stringify(result));
 }
})().catch(e=>{console.error(e);process.exit(1)});
