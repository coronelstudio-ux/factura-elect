// Prueba de navegador (Playwright): roles-administracion. Se corre con: node tests/e2e/run.js
const { chromium } = require('playwright'); const S = process.argv[2]; const BASE = process.env.BASE || 'http://localhost:8765';
(async () => { const b = await chromium.launch(); const errs = [];
 const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
 const watch = p => { p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text().slice(0, 160))); };
 const tabs = pg => pg.$$eval('.tab', t => t.filter(x => x.style.display !== 'none').map(x => x.textContent.trim()).join(','));
 const a = await ctx.newPage(); watch(a); await a.goto(BASE + '/admin/');
 await a.fill('#fmName', 'Admin Prueba'); await a.fill('#fmPin', '1111'); await a.fill('#fmPin2', '1111'); await a.click('#fmOk'); await a.waitForSelector('.lock', { state: 'detached', timeout: 10000 }); await a.waitForTimeout(700);
 console.log('general pestañas:', await tabs(a), '| inicio:', await a.$$eval('.section-title', x => x.map(e => e.textContent.trim()).join(' | ')));
 await a.click('.tab[data-go=cobros]'); console.log('cobros:', ((await a.textContent('#screen')) || '').replace(/\s+/g, ' ').slice(0, 160));
 await a.screenshot({ path: S + '/cobros.png', fullPage: true });
 await a.click('.tab[data-go=ajustes]'); console.log('más:', await a.$$eval('.profile-card', x => x.map(e => e.textContent.replace(/\s+/g, ' ').trim()).join(' | ')));
 await a.click('[data-go=auditoria]'); console.log('auditoría:', (await a.textContent('h2')).trim());
 // operador asignado a la empresa de ejemplo
 await a.click('.tab[data-go=usuarios]'); await a.click('[data-useraddall]'); await a.fill('#uName', 'Pedro Soporte'); await a.selectOption('#uRole', 'operador');
 const ch = await a.$$('[data-emp]'); await ch[0].check(); await a.fill('#uPin', '4444'); await a.click('.sheet [data-ok]');
 await a.click('.tab[data-go=ajustes]'); await a.click('.profile-card >> nth=0'); await a.click('[data-pfexit]'); await a.click('.sheet [data-ok]');
 await a.selectOption('#lgUser', { label: 'Pedro Soporte · Operador del estudio' }); await a.fill('#lgPin', '4444'); await a.click('#lgOk');
 console.log('operador pestañas:', await tabs(a));
 await a.click('.tab[data-go=empresas]'); await a.click('[data-openemp]');
 const secs = await a.$$eval('.section-title', x => x.map(e => e.textContent.trim()));
 console.log('operador ficha:', secs.join(' | '), '| sin Plan y cobros:', !secs.includes('Plan y cobros'), '| sin botones timbrado:', !(await a.$('[data-timadd]')));
 // Notas de pedido
 const p = await ctx.newPage(); watch(p); await p.goto(BASE + '/pedidos/'); await p.fill('#aSeller', 'Ana'); await p.click('#aOk');
 console.log('pedidos pestañas:', await tabs(p), '| título:', await p.title());
 console.log('errores:', errs); await b.close(); if (errs.length) process.exit(1); })().catch(e => { console.error(e.message); process.exit(1); });
