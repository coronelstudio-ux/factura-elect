// Prueba de navegador (Playwright): notas-pedido. Se corre con: node tests/e2e/run.js
const { chromium } = require('playwright'); const S = process.argv[2]; const BASE = process.env.BASE || 'http://localhost:8765'; const fs = require('fs');
(async () => { const b = await chromium.launch(); const errs = [];
 const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, acceptDownloads: true });
 const watch = p => { p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text().slice(0, 160))); };
 const p = await ctx.newPage(); watch(p);
 const q = async () => (await p.textContent('.flow-q')).trim();
 await p.goto(BASE + '/pedidos/'); await p.fill('#aSeller', 'Ana Benítez'); await p.click('#aOk'); await p.click('[data-go="new"]');
 console.log('paso 1:', await q(), '| botón deshabilitado:', await p.$eval('[data-wnext]', e => e.disabled));
 await p.screenshot({ path: S + '/np-1.png' });
 await p.click('[data-wmode="con"]'); await p.fill('#fRuc', '80098765-9'); await p.fill('#fName', 'Distribuidora Norte S.A.'); await p.fill('#fEmail', 'compras@norte.com.py');
 await p.click('.more-data summary'); await p.fill('#fAddr', 'Ruta 2 km 20, Capiatá'); await p.fill('#fTel', '0981 222 333');
 await p.click('[data-wnext]'); console.log('paso 2:', await q());
 await p.click('[data-add]'); await p.fill('#iDesc', 'Resma A4 75 g'); await p.fill('#iQty', '4'); await p.fill('#iPrice', '45000'); await p.click('#iSave');
 await p.click('[data-add]'); await p.fill('#iDesc', 'Libro de lectura'); await p.fill('#iPrice', '80000'); await p.selectOption('#iTax', 'E').catch(() => {}); await p.click('#iSave');
 await p.click('[data-add]'); await p.fill('#iDesc', 'Yerba 1 kg'); await p.fill('#iPrice', '22000'); await p.selectOption('#iTax', '5').catch(() => {}); await p.click('#iSave');
 await p.screenshot({ path: S + '/np-2.png' });
 await p.click('[data-wnext]'); console.log('paso 3:', await q());
 await p.click('[data-cond="credito"]'); await p.fill('#fCuotas', '2'); await p.fill('#fNote', 'Entregar el lunes por la mañana');
 await p.click('[data-wnext]'); console.log('paso 4:', await q(), '|', (await p.textContent('.rev-card')).replace(/\s+/g, ' ').trim().slice(0, 200));
 await p.screenshot({ path: S + '/np-4.png' });
 await p.click('[data-savepedido]'); await p.waitForSelector('[data-pdfshare]');
 console.log('detalle:', (await p.textContent('h2')).trim(), '| tabbar visible:', await p.$eval('.tabbar', e => getComputedStyle(e).display !== 'none'));
 await p.screenshot({ path: S + '/np-detalle.png', fullPage: true });
 const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-pdfdown]')]); await dl.saveAs(S + '/nota-pedido.pdf'); console.log('PDF:', dl.suggestedFilename());
 // share sin soporte de archivos → descarga
 const [dl2] = await Promise.all([p.waitForEvent('download'), p.click('[data-pdfshare]')]); console.log('compartir → descarga:', dl2.suggestedFilename(), '| chip:', !!(await p.$('text=PDF enviado')));
 const code = await p.evaluate(() => FE.encodePedido(JSON.parse(localStorage.getItem('ped_pedidos'))[0]));
 // Facturador recibe la nota con dirección y teléfono
 const f = await ctx.newPage(); watch(f); await f.goto(BASE + '/facturador/'); if (await f.$('#rucIn')) { await f.fill('#rucIn', '80012345-0'); await f.click('#rucOk'); await f.click('#rucConfirm'); } await f.fill('#pin1', '1234'); await f.fill('#pin2', '1234'); await f.click('#pinOk');
 await f.click('.tab[data-go=pedidos]'); console.log('título Facturador:', (await f.textContent('h2')).trim());
 await f.click('[data-paste]'); await f.fill('#pCode', code); await f.click('.sheet [data-ok]');
 const det = (await f.textContent('#screen')).replace(/\s+/g, ' ');
 console.log('Facturador:', /Nota de pedido/.test(det), /Capiatá/.test(det), /0981 222 333/.test(det));
 const [dl3] = await Promise.all([f.waitForEvent('download'), f.click('[data-pedpdf]')]); console.log('PDF desde Facturador:', dl3.suggestedFilename());
 await f.click('[data-invoiceped]'); console.log('factura en paso:', (await f.textContent('.flow-q')).trim());
 // editar desde Pedidos: abre en revisión
 await p.click('[data-edit]'); console.log('editar abre en:', await q());
 await p.click('[data-wexit]'); await p.click('.sheet [data-ok]').catch(() => {});
 console.log('ancho:', await p.evaluate(() => document.documentElement.scrollWidth));
 console.log('errores:', errs); await b.close(); if (errs.length) process.exit(1); })().catch(e => { console.error(e.message); process.exit(1); });
