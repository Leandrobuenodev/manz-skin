const fs=require('node:fs');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const report=fs.readFileSync('docs/auditoria-funcional-pre-lancamento.md','utf8');
const rows=report.split('\n').filter(line=>/^\| \d{2} \|/.test(line));
const states={};for(const row of rows){const state=row.split('|')[3].trim();states[state]=(states[state]||0)+1;}
const theme=read('audit-results/theme-check.json');
const unit=fs.readFileSync('audit-results/unit.tap','utf8');
const result={generatedAt:new Date().toISOString(),functions:{total:rows.length,states},unit:{passed:Number(unit.match(/^# pass (\d+)/m)?.[1]),failed:Number(unit.match(/^# fail (\d+)/m)?.[1]),skipped:Number(unit.match(/^# skipped (\d+)/m)?.[1])},e2e:read('audit-results/e2e.json').stats,shopify:read('audit-results/shopify.json').stats,themeCheck:{errors:theme.reduce((n,r)=>n+r.errorCount,0),warnings:theme.reduce((n,r)=>n+r.warningCount,0)}};
fs.writeFileSync('audit-results/summary.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
