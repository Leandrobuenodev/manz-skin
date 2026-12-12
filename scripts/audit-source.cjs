const fs=require('node:fs');const path=require('node:path');
const read=p=>fs.readFileSync(p,'utf8');
const json=p=>JSON.parse(read(p).replace(/^\s*\/\*[\s\S]*?\*\//,''));
const sections=[];
for(const name of fs.readdirSync('sections').filter(n=>n.endsWith('.liquid'))){
 const text=read(path.join('sections',name));const match=text.match(/{%[-\s]*schema[-\s]*%}([\s\S]*?){%[-\s]*endschema[-\s]*%}/);if(!match)continue;
 const schema=JSON.parse(match[1]);sections.push({file:name,settings:(schema.settings||[]).filter(s=>s.id).map(s=>({id:s.id,type:s.type,referencedInSection:text.slice(0,match.index).includes(`settings.${s.id}`)})),blocks:(schema.blocks||[]).map(b=>({type:b.type,settings:(b.settings||[]).filter(s=>s.id).map(s=>({id:s.id,type:s.type}))}))});
}
const data=json('local-preview/catalog/catalog-data.json');
const settings=json('local-preview/catalog/catalog-settings.json');
const result={generatedAt:new Date().toISOString(),note:'Static references are evidence of implementation, not proof of Shopify runtime. Dynamic settings references may be delegated to snippets.',sectionCount:sections.length,sections,catalog:{snapshotAt:data.fetchedAt,counts:Object.fromEntries(Object.entries({...settings.collections,...data.collections}).map(([k,v])=>[k,v.length])),accessories:settings.collections.acessorios,editorialMappings:settings.editorialImages,pendingImages:settings.pendingImages,variantCounts:data.products.filter(p=>p.variants.length>1).map(p=>({handle:p.handle,variants:p.variants.length}))},configuration:{predictiveSearch:json('config/settings_data.json').current.predictive_search_enabled,cartType:json('config/settings_data.json').current.cart_type,trackingTemplate:json('templates/page.rastreamento.json').sections.tracking.settings}};
fs.mkdirSync('audit-results',{recursive:true});fs.writeFileSync('audit-results/source-inventory.json',JSON.stringify(result,null,2));console.log(JSON.stringify({sections:sections.length,catalog:result.catalog,configuration:result.configuration},null,2));
