const {defineConfig}=require('@playwright/test');
const path=require('node:path');
module.exports=defineConfig({testDir:'./shopify',workers:1,retries:0,timeout:45000,reporter:[['list'],['json',{outputFile:path.resolve('audit-results/shopify.json')}]],use:{channel:'chrome',baseURL:process.env.SHOPIFY_DRAFT_URL}});
