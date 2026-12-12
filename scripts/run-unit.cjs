const fs=require('node:fs');const {spawnSync}=require('node:child_process');
fs.mkdirSync('audit-results',{recursive:true});
const r=spawnSync(process.execPath,['--test','--test-reporter=tap','tests/unit/theme-logic.test.cjs','tests/unit/cart-dawn.test.cjs'],{encoding:'utf8'});
fs.writeFileSync('audit-results/unit.tap',r.stdout||'');process.stdout.write(r.stdout||'');process.stderr.write(r.stderr||'');process.exit(r.status??1);
