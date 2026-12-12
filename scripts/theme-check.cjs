const {spawnSync}=require('node:child_process');
const fs=require('node:fs');
fs.mkdirSync('audit-results',{recursive:true});
const r=process.platform==='win32'
 ?spawnSync('powershell.exe',['-NoProfile','-Command','shopify theme check --path . --output json'],{encoding:'utf8',maxBuffer:10*1024*1024})
 :spawnSync('shopify',['theme','check','--path','.','--output','json'],{encoding:'utf8',maxBuffer:10*1024*1024});
fs.writeFileSync('audit-results/theme-check.json',r.stdout||'');
fs.writeFileSync('audit-results/theme-check-stderr.txt',r.stderr||String(r.error||''));
try {const data=JSON.parse(r.stdout);console.log(JSON.stringify({exitCode:r.status,errors:data.reduce((s,x)=>s+x.errorCount,0),warnings:data.reduce((s,x)=>s+x.warningCount,0),filesWithErrors:data.filter(x=>x.errorCount).map(x=>({path:x.path,offenses:x.offenses.filter(o=>o.severity==='error')}))},null,2));}catch{console.error(r.stderr||r.error||'Invalid Theme Check output');}
process.exit(r.status??1);
