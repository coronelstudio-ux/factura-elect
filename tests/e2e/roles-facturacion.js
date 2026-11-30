// Prueba de navegador (Playwright): roles-facturacion. Se corre con: node tests/e2e/run.js
const { chromium } = require('playwright'); const S = process.argv[2]; const BASE = process.env.BASE || 'http://localhost:8765';
(async () => { const b = await chromium.launch(); const errs = [];
 const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
 const watch = p => { p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text().slice(0, 160))); };
 const f = await ctx.newPage(); watch(f);
 const txt = async (pg, sel) => ((await pg.textContent(sel)) || '').replace(/\s+/g, ' ').trim();
 const emitFac = async (pg, pin) => {
   await pg.click('.tab[data-go=new]'); if (await pg.$('[data-pickdoc="1"]')) await pg.click('[data-pickdoc="1"]');
   await pg.click('[data-wmode="con"]'); await pg.fill('#fRuc', '4567890-1'); await pg.fill('#fName', 'Cliente'); await pg.click('[data-wnext]');
   await pg.click('[data-add]'); await pg.fill('#iDesc', 'Resma'); await pg.fill('#iPrice', '45000'); await pg.click('#iSave'); await pg.click('[data-wnext]'); await pg.click('[data-wnext]');
   await pg.click('[data-wemit]'); await pg.evaluate(() => { const r = Math.random; Math.random = () => { Math.random = r; return 0.9; }; });
   for (const k of pin) await pg.click(`.pin-keys [data-pk="${k}"]`); await pg.click('[data-pok]'); await pg.waitForSelector('.receipt');
 };
 // 1) Modo un dispositivo = administrador de la empresa
 await f.goto(BASE + '/facturador/'); if (await f.$('#rucIn')) { await f.fill('#rucIn', '80012345-0'); await f.click('#rucOk'); await f.click('#rucConfirm'); } await f.fill('#pin1', '1234'); await f.fill('#pin2', '1234'); await f.click('#pinOk');
 console.log('dispositivo inicio:', (await txt(f, 'h2')), '| pestañas:', await f.$$eval('.tab', t => t.filter(x => x.style.display !== 'none').map(x => x.textContent.trim()).join(',')));
 await f.click('.tab[data-go=settings]');
 console.log('dispositivo gestión:', await f.$$eval('.section-title', x => x.map(e => e.textContent.trim()).join(' | ')));
 await f.screenshot({ path: S + '/gestion.png', fullPage: true });
 // Crear usuarios: admin de empresa y facturador
 await f.click('[data-useradd]'); await f.fill('#uName', 'Dueño'); await f.selectOption('#uRole', 'admincliente'); await f.fill('#uPin', '3333'); await f.click('.sheet [data-ok]');
 await f.click('[data-useradd]'); await f.fill('#uName', 'Lucía'); await f.selectOption('#uRole', 'facturador'); await f.fill('#uPin', '2222'); await f.click('.sheet [data-ok]');
 // 2) Facturador
 await f.reload(); await f.selectOption('#lgUser', { label: 'Lucía · Facturador' }); await f.fill('#lgPin', '2222'); await f.click('#lgOk');
 console.log('login roles:', await f.evaluate(() => 1));
 console.log('facturador inicio:', await txt(f, 'h2'), '|', await txt(f, '.hero'));
 await emitFac(f, '2222');
 await f.click('.tab[data-go=history]'); console.log('mis documentos:', await txt(f, 'h2'), '| filas:', (await f.$$('.card .row[data-open]')).length);
 await f.click('.card .row[data-open]'); console.log('detalle sin cancelar/NC:', !(await f.$('[data-cancel]')), !(await f.$('[data-mkdoc="5"]')), '|', (await txt(f, '#screen')).match(/Para cancelar[^.]*\./)[0]);
 await f.click('.tab[data-go=new]'); const tipos = await f.$$eval('[data-pickdoc]', x => x.map(e => e.dataset.pickdoc)).catch(() => []); console.log('tipos visibles:', tipos.join(','));
 if (await f.$('[data-wexit]')) { await f.click('[data-wexit]'); if (await f.$('.sheet [data-ok]')) await f.click('.sheet [data-ok]'); }
 await f.click('.tab[data-go=settings]'); console.log('facturador ajustes:', await f.$$eval('.section-title', x => x.map(e => e.textContent.trim()).join(' | ')), '| pestañas:', await f.$$eval('.tab', t => t.filter(x => x.style.display !== 'none').map(x => x.textContent.trim()).join(',')));
 await f.screenshot({ path: S + '/ajustes-fac.png', fullPage: true });
 // 3) Administrador de la empresa
 await f.click('.profile-card'); await f.click('[data-pfexit]'); await f.click('.sheet [data-ok]');
 await f.selectOption('#lgUser', { label: 'Dueño · Administrador de la empresa' }); await f.fill('#lgPin', '3333'); await f.click('#lgOk');
 console.log('admin inicio:', await txt(f, 'h2'), '|', (await f.$$eval('.section-title', x => x.map(e => e.textContent.trim()))).join(' | '));
 await f.screenshot({ path: S + '/mi-negocio.png', fullPage: true });
 await f.click('.tab[data-go=history]'); console.log('admin documentos:', await txt(f, 'h2'), '| filas:', (await f.$$('.card .row[data-open]')).length);
 await f.click('.card .row[data-open]'); console.log('admin puede cancelar:', !!(await f.$('[data-cancel]')));
 await f.click('.tab[data-go=settings]'); console.log('empresa: panel sin carga directa:', !!(await f.$('.tim-panel')), !(await f.$('[data-timadd]')), '| puede solicitar:', !!(await f.$('[data-solamp]')));
 await f.click('.tim-panel > summary'); await f.click('[data-inutil]'); console.log('inutilizar pide PIN:', !!(await f.$('#cfPin'))); await f.click('.sheet [data-x]');
 console.log('actividad:', (await f.$$('.section-title:text("Actividad") + .card .kv')).length > 0);
 console.log('ancho:', await f.evaluate(() => document.documentElement.scrollWidth));
 console.log('errores:', errs); await b.close(); if (errs.length) process.exit(1); })().catch(e => { console.error(e.message); process.exit(1); });
