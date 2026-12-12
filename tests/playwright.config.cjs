const {defineConfig}=require('@playwright/test');
const path=require('node:path');
module.exports=defineConfig({
 testDir:'./e2e',testMatch:'integrated-site.spec.cjs',timeout:45000,workers:1,retries:0,
 outputDir:'../test-results',
 reporter:[['list'],['json',{outputFile:path.resolve('audit-results/e2e.json')}],['html',{outputFolder:path.resolve('playwright-report'),open:'never'}]],
 use:{baseURL:'http://127.0.0.1:8001',channel:'chrome',trace:process.env.AUDIT_TRACE==='1'?'retain-on-failure':'off',screenshot:'off'},
 webServer:{command:'python scripts/serve-preview.py',url:'http://127.0.0.1:8001/',reuseExistingServer:true,timeout:20000},
 projects:[...[{width:390,height:844},{width:430,height:932},{width:1440,height:900},{width:1920,height:1080}].map(viewport=>({name:`${viewport.width}x${viewport.height}`,use:{viewport}}))]
});
