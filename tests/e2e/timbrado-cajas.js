// Prueba de navegador (Playwright): timbrado-cajas. Se corre con: node tests/e2e/run.js
const { chromium } = require('playwright'); const S = process.argv[2]; const BASE = process.env.BASE || 'http://localhost:8765';
(async () => { const b = await chromium.launch(); const errs = [];
 const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
 const watch = p => { p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text().slice(0, 160))); };
 const f = await ctx.newPage(); watch(f);
 const emitFac = async (pg, pin) => {
   await pg.click('.tab[data-go=new]'); if (await pg.$('[data-pickdoc="1"]')) await pg.click('[data-pickdoc="1"]');
   await pg.click('[data-wmode="con"]'); await pg.fill('#fRuc', '4567890-1'); await pg.fill('#fName', 'Cliente'); await pg.click('[data-wnext]');
   await pg.click('[data-add]'); await pg.fill('#iDesc', 'Resma'); await pg.fill('#iPrice', '45000'); await pg.click('#iSave'); await pg.click('[data-wnext]'); await pg.click('[data-wnext]');
   await pg.click('[data-wemit]'); await pg.evaluate(() => { const r = Math.random; Math.random = () => { Math.random = r; return 0.9; }; });
   for (const k of pin) await pg.click(`.pin-keys [data-pk="${k}"]`); await pg.click('[data-pok]'); await pg.waitForSelector('.receipt');
   return pg.evaluate(() => { const st = FE.T.storeFor(FE.T.ensureEmpresas().id); const d = st.get('invoices', [])[0]; return [d.number, d.cdc.slice(11, 17), d.kude.punto && d.kude.punto.nombre, d.kude.establecimiento && d.kude.establecimiento.code]; });
 };
 await f.goto(BASE + '/facturador/'); if (await f.$('#rucIn')) { await f.fill('#rucIn', '80012345-0'); await f.click('#rucOk'); await f.click('#rucConfirm'); } await f.fill('#pin1', '1234'); await f.fill('#pin2', '1234'); await f.click('#pinOk');
 console.log('migración:', await f.evaluate(() => { const e = FE.T.ensureEmpresas(); const t = FE.T.timbradosOf(e)[0]; return [JSON.stringify(FE.T.establecimientosOf(e).map(x => [x.code, x.puntos.map(p => p.code + ':' + p.nombre)])), t.estado, Object.keys(t.habilita).join(',')]; }));
 console.log('factura Caja 1:', await emitFac(f, '1234'));
 await f.click('.tab[data-go=settings]');
 console.log('ajustes:', ((await f.textContent('#screen')).replace(/\s+/g, ' ').match(/Caja en uso.{0,40}/) || [''])[0]);
 console.log('botones timbrado activo:', await f.$$eval('.tim-acts button', x => x.map(e => e.textContent)));
 // Admin: caja 2, ampliar timbrado, usuario asignado
 const a = await ctx.newPage(); watch(a); await a.goto(BASE + '/admin/');
 await a.fill('#fmName', 'Admin Prueba'); await a.fill('#fmPin', '1111'); await a.fill('#fmPin2', '1111'); await a.click('#fmOk'); await a.waitForSelector('.lock', { state: 'detached', timeout: 10000 }); await a.waitForTimeout(700);
 await a.click('.tab[data-go=empresas]'); await a.click('[data-openemp]');
 await a.click('.tim-panel > summary'); await a.click('[data-addpto]'); console.log('sugerido:', await a.inputValue('#ptCode'), await a.inputValue('#ptName')); await a.click('.sheet [data-ok]');
 console.log('panel del timbrado (estudio):', !!(await a.$('.tim-panel')), '| sin baja suelta de cajas:', !(await a.$('[data-bajapto]')));
 await a.click('[data-timamp]'); await a.check('[data-ht="001-002|1"]'); await a.check('[data-ht="001-002|5"]'); await a.click('.sheet [data-ok]');
 console.log('ampliado:', (await a.textContent('#toast')).trim());
 await a.screenshot({ path: S + '/admin-cajas.png', fullPage: true });
 await a.click('[data-empuseradd]'); await a.fill('#uName', 'Lucía Caja'); await a.selectOption('#uRole', 'facturador'); await a.check('[data-upto="001-002"]'); await a.fill('#uPin', '2222'); await a.click('.sheet [data-ok]');
 // Facturador con Lucía → caja 2
 await f.reload(); await f.selectOption('#lgUser', { label: 'Lucía Caja · Facturador' }); await f.fill('#lgPin', '2222'); await f.click('#lgOk');
 console.log('línea de arriba:', (await f.textContent('#companyLine')).trim());
 console.log('factura Caja 2:', await emitFac(f, '2222'));
 await f.click('.tab[data-go=settings]');
 console.log('Lucía sin botones de timbrado:', (await f.$$('.tim-acts button')).length === 0 && !(await f.$('[data-timadd]')));
 // Admin: nuevo timbrado → corregir → activar con PIN → el anterior queda de baja
 await a.click('[data-timadd]'); await a.fill('#tNum', '33334444'); await a.click('.sheet [data-ok]'); console.log('cargado:', (await a.textContent('#toast')).trim());
 await a.click('[data-timedit]'); await a.fill('#tNum', '33334445'); await a.click('.sheet [data-ok]');
 await a.click('[data-timact]'); await a.fill('#cfPin', '9999'); await a.click('.sheet [data-ok]'); console.log('PIN malo:', (await a.textContent('#toast')).trim());
 await a.fill('#cfPin', '1111'); await a.click('.sheet [data-ok]'); await a.waitForTimeout(300); console.log('activar:', (await a.textContent('#toast')).trim());
 console.log('estados:', await a.evaluate(() => FE.T.timbradosOf(FE.T.listEmpresas()[0]).map(t => t.number + ':' + t.estado + (t.baja ? '(' + t.baja.motivo + ')' : ''))));
 await a.click('[data-timbaja]'); await a.selectOption('#bMot', 'otro'); await a.fill('#cfPin', '1111'); await a.click('.sheet [data-ok]'); console.log('baja sin detalle:', (await a.textContent('#toast')).trim());
 await a.click('.sheet [data-x]');
 await a.click('[data-inutil]'); console.log('opciones inutil:', await a.$$eval('#iuTipo option', x => x.map(o => o.textContent)));
 await a.click('.sheet [data-x]');
 await a.screenshot({ path: S + '/admin-timbrados.png', fullPage: true });
 console.log('ancho:', await a.evaluate(() => document.documentElement.scrollWidth));
 console.log('errores:', errs); await b.close(); if (errs.length) process.exit(1); })().catch(e => { console.error(e.message); process.exit(1); });
