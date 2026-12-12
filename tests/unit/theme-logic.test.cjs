const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const read=p=>fs.readFileSync(path.resolve(p),'utf8');
const classes={};
const context=vm.createContext({HTMLElement:class{},customElements:{get:()=>undefined,define:(n,c)=>classes[n]=c},document:{hidden:false,querySelector:()=>null},window:{},AbortController,console,encodeURIComponent});
// Expose the existing private class only inside the test VM; source remains unchanged.
vm.runInContext(read('assets/manz-hero-v1.js').replace('  class ManzHero extends HTMLElement {','  globalThis.Carousel = ManzHeroCarousel;\n  class ManzHero extends HTMLElement {'),context);
for(const p of ['search-form','predictive-search','details-modal']) vm.runInContext(read(`assets/${p}.js`),context);
const carousel=context.Carousel.prototype;
const predictive=classes['predictive-search'].prototype;
test('carousel durations reject invalid/nonpositive values',()=>{
 for(const v of ['bad','0','-5','']) assert.equal(carousel.readDuration(v,5000),5000);
 assert.equal(carousel.readDuration('750',5000),750);
});
test('carousel transforms use track percentages',()=>{
 assert.equal(carousel.transformForIndex(0),'translate3d(0, 0, 0)');
 assert.equal(carousel.transformForIndex(3),'translate3d(-300%, 0, 0)');
});
test('carousel navigation wraps both directions and ignores single slides',async()=>{
 const calls=[];const state={slides:[1,2,3],index:0,navigateTo:(...args)=>calls.push(args)};
 await carousel.navigate.call(state,-1,true);assert.deepEqual(calls.pop(),[2,true]);
 state.index=2;await carousel.navigate.call(state,1,false);assert.deepEqual(calls.pop(),[0,false]);
 state.slides=[1];await carousel.navigate.call(state,1,true);assert.equal(calls.length,0);
});
test('autoplay pause guards cover focus, hover, transitions, visibility and reduced motion',()=>{
 const base={slides:[1,2],ready:true,motionPreference:{matches:false}};
 assert.equal(carousel.isPaused.call(base),false);
 for(const key of ['destroyed','transitioning','hoverPaused','focusPaused']) assert.equal(carousel.isPaused.call({...base,[key]:true}),true);
 assert.equal(carousel.isPaused.call({...base,ready:false}),true);
 assert.equal(carousel.isPaused.call({...base,motionPreference:{matches:true}}),true);
 context.document.hidden=true;assert.equal(carousel.isPaused.call(base),true);context.document.hidden=false;
});
test('predictive query trims whitespace',()=>assert.equal(predictive.getQuery.call({input:{value:'  sabonete  '}}),'sabonete'));
test('predictive form blocks empty terms and selected suggestion submissions',()=>{
 for(const [query,selection,expected] of [['',null,true],['sab',{},true],['sab',null,false]]) {
  let prevented=false;predictive.onFormSubmit.call({getQuery:()=>query,querySelector:()=>selection},{preventDefault:()=>prevented=true});assert.equal(prevented,expected);
 }
});
test('predictive input closes on empty term and fetches nonempty query',()=>{
 const calls=[]; const state={resetButton:{classList:{contains:()=>true,remove:()=>{}}},input:{value:''},searchTerm:'sab',querySelector:()=>null,updateSearchForTerm:()=>{},getQuery:()=>'',close:v=>calls.push(['close',v]),getSearchResults:q=>calls.push(['fetch',q])};
 state.toggleResetButton=classes['search-form'].prototype.toggleResetButton;
 predictive.onChange.call(state);assert.deepEqual(calls.pop(),['close',true]);
 state.input.value='sab';state.getQuery=()=> 'sab';predictive.onChange.call(state);assert.deepEqual(calls.pop(),['fetch','sab']);
});
test('predictive request encodes ampersands, accents and uses configured endpoint',async()=>{
 let url;context.routes={predictive_search_url:'/pt/search/suggest'};
 context.fetch=(u)=>{url=u;return Promise.resolve({ok:false,status:503})};
 // Capture rejected chain without a network request or unhandled rejection.
 context.fetch=u=>{url=u;return {then(){return this},catch(){return this}}};
 predictive.getSearchResults.call({cachedResults:{},setLiveRegionLoadingState:()=>{},abortController:new AbortController()},'sabão & argila');
 assert.equal(url,'/pt/search/suggest?q=sab%C3%A3o%20%26%20argila&section_id=predictive-search');
});
test('predictive cache avoids another request',()=>{
 let rendered;context.fetch=()=>{throw Error('unexpected fetch')};
 predictive.getSearchResults.call({cachedResults:{'sab-argila':'markup'},setLiveRegionLoadingState:()=>{},renderSearchResults:r=>rendered=r},'sab argila');assert.equal(rendered,'markup');
});
test('Dawn modal determines open state and toggles existing handlers',()=>{
 const modal=classes['details-modal'].prototype;let open=false,closed=false;
 assert.equal(modal.isOpen.call({detailsContainer:{hasAttribute:()=>true}}),true);
 for(const current of [false,true]) modal.onSummaryClick.call({open:()=>open=true,close:()=>closed=true},{preventDefault:()=>{},target:{closest:()=>({hasAttribute:()=>current})}});
 assert.ok(open&&closed);
});
test('saved catalog has unique products and resolves every collection handle',()=>{
 const s=JSON.parse(read('local-preview/catalog/catalog-data.json'));const settings=JSON.parse(read('local-preview/catalog/catalog-settings.json'));const handles=new Set(s.products.map(p=>p.handle));
 assert.equal(handles.size,s.products.length);
 for(const collection of Object.values({...settings.collections,...s.collections})) for(const handle of collection) assert.ok(handles.has(handle),handle);
 for(const p of s.products) {assert.ok(p.variants.length,p.handle);for(const v of p.variants) assert.ok(Number.isFinite(Number(v.price)),p.handle);}
});
test('editorial mappings resolve real local assets; accessories remain in all',()=>{
 const s=JSON.parse(read('local-preview/catalog/catalog-data.json'));const settings=JSON.parse(read('local-preview/catalog/catalog-settings.json'));
 for(const asset of Object.values(settings.editorialImages)) assert.ok(fs.existsSync(path.join('assets',asset)),asset);
 for(const handle of settings.collections.acessorios) assert.ok(s.collections.all.includes(handle),handle);
});
