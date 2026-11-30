// Prueba de navegador (Playwright): seguridad. Carga texto con HTML malicioso en los campos que escribe el usuario
// (empresa, cliente, producto, vendedor, nota, usuarios) y verifica que se muestre como texto y que nunca se ejecute.
// Se corre con: node tests/e2e/run.js
const { chromium } = require('playwright'); const S = process.argv[2]; const BASE = process.env.BASE || 'http://localhost:8765';
const X = '<img src=x onerror="window.__xss=1">"\'<b>X</b>';
(async () => { const b = await chromium.launch(); const errs = [];
 const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
 const watch = p => { p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text().slice(0, 160))); };
 const check = async (pg, where) => {
   const r = await pg.evaluate(() => ({ xss: !!window.__xss, img: document.querySelectorAll('img[src="x"]').length, b: Array.from(document.querySelectorAll('b')).some(e => e.textContent === 'X') }));
   if (r.xss || r.img || r.b) errs.push('HTML inyectado en ' + where + ': ' + JSON.stringify(r));
 };
 // Facturación: empresa, cliente y producto con HTML
 const f = await ctx.newPage(); watch(f);
 await f.goto(BASE + '/facturador/'); if (await f.$('#rucIn')) { await f.fill('#rucIn', '80012345-0'); await f.click('#rucOk'); await f.click('#rucConfirm'); } await f.fill('#pin1', '1234'); await f.fill('#pin2', '1234'); await f.click('#pinOk');
 await f.evaluate(x => { const e = FE.T.ensureEmpresas(); e.name = 'Empresa ' + x; e.fantasy = x; e.address = x; FE.T.saveEmpresa(e); }, X);
 await f.reload(); if (await f.$('#pin1')) { await f.fill('#pin1', '1234'); await f.click('#pinOk'); }
 await check(f, 'inicio');
 await f.click('.tab[data-go=new]'); if (await f.$('[data-pickdoc="1"]')) await f.click('[data-pickdoc="1"]');
 await f.click('[data-wmode="con"]'); await f.fill('#fRuc', '4567890-1'); await f.fill('#fName', 'Cliente ' + X); await f.click('[data-wnext]');
 await f.click('[data-add]'); await f.fill('#iDesc', 'Producto ' + X); await f.fill('#iPrice', '10000'); await f.click('#iSave');
 await check(f, 'productos'); await f.click('[data-wnext]'); await f.click('[data-wnext]'); await check(f, 'revisión');
 await f.click('[data-wemit]'); await f.evaluate(() => { const r = Math.random; Math.random = () => { Math.random = r; return 0.9; }; });
 for (const k of '1234') await f.click(`.pin-keys [data-pk="${k}"]`); await f.click('[data-pok]'); await f.waitForSelector('.receipt');
 await check(f, 'comprobante');
 await f.click('.tab[data-go=history]'); await check(f, 'documentos'); await f.click('.card .row[data-open]'); await check(f, 'detalle y documento');
 await f.click('.tab[data-go=settings]'); await check(f, 'gestión');
 await f.click('[data-useradd]'); await f.fill('#uName', 'Usuario ' + X); await f.selectOption('#uRole', 'facturador'); await f.fill('#uPin', '2222'); await f.click('.sheet [data-ok]');
 await check(f, 'equipo');
 // Notas de pedido: vendedor y nota con HTML
 const p = await ctx.newPage(); watch(p); await p.goto(BASE + '/pedidos/'); await p.fill('#aSeller', 'Vendedor ' + X); await p.click('#aOk');
 await p.click('[data-go="new"]'); await p.click('[data-wmode="con"]'); await p.fill('#fRuc', '80098765-9'); await p.fill('#fName', 'Cliente ' + X); await p.click('[data-wnext]');
 await p.click('[data-add]'); await p.fill('#iDesc', 'Producto ' + X); await p.fill('#iPrice', '5000'); await p.click('#iSave'); await p.click('[data-wnext]');
 await p.fill('#fNote', 'Nota ' + X); await p.click('[data-wnext]'); await check(p, 'revisión de la nota');
 await p.click('[data-savepedido]'); await p.waitForSelector('[data-pdfshare]'); await check(p, 'detalle de la nota');
 await p.click('.tab[data-go=settings]'); await check(p, 'ajustes de notas');
 // Administración: nombre del administrador con HTML
 const a = await ctx.newPage(); watch(a); await a.goto(BASE + '/admin/');
 await a.fill('#fmName', 'Admin ' + X); await a.fill('#fmPin', '1111'); await a.fill('#fmPin2', '1111'); await a.click('#fmOk'); await a.waitForSelector('.lock', { state: 'detached', timeout: 10000 }); await a.waitForTimeout(600);
 await check(a, 'inicio de administración'); await a.click('.tab[data-go=empresas]'); await a.click('[data-openemp]'); await check(a, 'ficha de empresa');
 await a.click('.tab[data-go=ajustes]'); await check(a, 'más');
 console.log('seguridad: sin HTML inyectado ni ejecutado en ' + 15 + ' pantallas');
 console.log('errores:', errs); await b.close(); if (errs.length) process.exit(1); })().catch(e => { console.error(e.message); process.exit(1); });
