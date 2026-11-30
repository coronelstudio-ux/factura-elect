// Prueba de navegador (Playwright): boleta. Se corre con: node tests/e2e/run.js
const { chromium } = require('playwright'); const S = process.argv[2]; const BASE = process.env.BASE || 'http://localhost:8765'; const fs = require('fs');
(async () => { const b = await chromium.launch(); const errs = [];
 const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
 const watch = p => { p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text().slice(0, 160))); };
 const f = await ctx.newPage(); watch(f);
 const approve = () => f.evaluate(() => { const r = Math.random; Math.random = () => { Math.random = r; return 0.9; }; });
 const confirm = async (pin) => { await f.click('[data-wemit]'); await approve(); for (const k of pin) await f.click(`.pin-keys [data-pk="${k}"]`); await f.click('[data-pok]'); await f.waitForSelector('.receipt'); };
 await f.goto(BASE + '/facturador/'); if (await f.$('#rucIn')) { await f.fill('#rucIn', '80012345-0'); await f.click('#rucOk'); await f.click('#rucConfirm'); } await f.fill('#pin1', '1234'); await f.fill('#pin2', '1234'); await f.click('#pinOk');
 // Unipersonal con fantasía
 await f.evaluate(() => { const e = FE.T.listEmpresas()[0]; e.taxpayerType = "1"; e.name = "Juan Carlos Pérez Gómez"; e.fantasy = "Librería El Sol";
   const c = document.createElement('canvas'); c.width = 200; c.height = 200; const g = c.getContext('2d'); g.fillStyle = '#1F7A4D'; g.beginPath(); g.arc(100,100,90,0,7); g.fill(); g.fillStyle='#fff'; g.font='bold 70px sans-serif'; g.fillText('LS', 50, 125); e.logo = c.toDataURL(); FE.T.saveEmpresa(e); });
 await f.reload(); if (await f.$('#pin1')) {} if (await f.$('#lockPin')) { await f.fill('#lockPin', '1234'); await f.click('#lockOk'); }
 // Factura con cliente nuevo + dirección y teléfono
 await f.click('.tab[data-go=new]'); if (await f.$('[data-pickdoc="1"]')) await f.click('[data-pickdoc="1"]');
 await f.click('[data-wmode="con"]'); await f.fill('#fRuc', '4567890-1'); await f.fill('#fName', 'Cliente Prueba'); await f.fill('#fEmail', 'cliente@correo.com');
 console.log('desplegable cerrado:', !(await f.$eval('.more-data', d => d.open)));
 await f.click('.more-data summary'); await f.fill('#fAddr', 'Av. Siempre Viva 742, Asunción'); await f.fill('#fTel', '0981 123 456');
 await f.screenshot({ path: S + '/cliente-mas.png', fullPage: true });
 await f.click('[data-wnext]'); await f.click('[data-add]'); await f.fill('#iDesc', 'Cuaderno'); await f.fill('#iPrice', '15000'); await f.click('#iSave');
 await f.click('[data-wnext]'); await f.click('[data-wnext]'); await confirm('1234');
 await f.click('.tab[data-go=history]'); await f.click('.row[data-open]');
 const kt = await f.textContent('#kudeBody'); console.log('KuDE con dirección/teléfono:', /Siempre Viva/.test(kt), /0981 123 456/.test(kt), '| fantasía:', /Librería El Sol/.test(kt));
 await (await f.$('#kudeBody')).screenshot({ path: S + '/kude-pantalla.png' });
 const [d1] = await Promise.all([f.waitForEvent('download'), f.click('[data-pdf]')]); await d1.saveAs(S + '/membrete.pdf');
 console.log('cliente guardado:', await f.evaluate(() => { const c = FE.T.storeFor(FE.T.listEmpresas()[0].id).get('clients', []).find(x => x.ruc === '4567890-1'); return c && [c.address, c.phone]; }));
 // Admin: estudio = empresa de ejemplo; cliente nuevo; facturar el servicio
 const a = await ctx.newPage(); watch(a); await a.goto(BASE + '/admin/');
 await a.fill('#fmName', 'Admin Prueba'); await a.fill('#fmPin', '1111'); await a.fill('#fmPin2', '1111'); await a.click('#fmOk'); await a.waitForSelector('.lock', { state: 'detached', timeout: 10000 });
 await a.waitForTimeout(600); console.log('lock admin:', await a.$$eval('.lock', x => x.map(e => e.textContent.replace(/\s+/g,' ').trim().slice(0,90))), (await a.textContent('#toast')).trim());
 await a.click('.tab[data-go=empresas]'); await a.click('[data-newemp]'); await a.fill('#aName', 'Cliente Uno SRL'); await a.fill('#aRuc', '3210987-3'); await a.click('[data-altanext]'); await a.click('[data-altaexit]');
 await a.click('.tab[data-go=ajustes]'); await a.click('[data-tarifas]'); await a.selectOption('#tfEst', { label: 'Juan Carlos Pérez Gómez' }).catch(async () => { const o = await a.$$eval('#tfEst option', x => x.map(e => e.textContent)); console.log('opciones', o); }); await a.click('.sheet [data-ok]');
 await a.click('.tab[data-go=empresas]'); await a.click('.card .row >> text=Cliente Uno SRL');
 await Promise.all([a.waitForNavigation(), a.click('[data-facserv]')]);
 if (await a.$('#lgPin')) { await a.selectOption('#lgUser', { label: 'Admin Prueba · Administrador general' }).catch(() => {}); await a.fill('#lgPin', '1111'); await a.click('#lgOk'); }
 await a.click('.tab[data-go=new]');
 await a.evaluate(() => { const r = Math.random; Math.random = () => { Math.random = r; return 0.9; }; });
 await a.click('[data-wemit]'); await a.evaluate(() => { const r = Math.random; Math.random = () => { Math.random = r; return 0.9; }; });
 for (const k of '1111') await a.click(`.pin-keys [data-pk="${k}"]`); await a.click('[data-pok]'); await a.waitForSelector('.receipt');
 console.log('boletas:', await a.evaluate(() => JSON.parse(localStorage.getItem('fe_boletas')).map(b => [b.period, b.monto, b.vence, b.numero, b.vista])));
 // Facturador del cliente: aviso en Ajustes
 await a.evaluate(() => { const e = FE.T.listEmpresas().find(x => x.name === 'Cliente Uno SRL'); FE.T.setActive(e.id); }); await a.reload();
 if (await a.$('#pin1')) { await a.fill('#pin1', '1234'); await a.click('#pinOk'); } // empresa cliente sin usuarios: PIN del dispositivo (el estudio no ingresa)
 console.log('punto en Ajustes:', !!(await a.$('.tab[data-go="settings"] .badge.dot')));
 await a.click('.tab[data-go=settings]'); console.log('aviso:', (await a.textContent('.boleta-alert')).replace(/\s+/g, ' ').trim());
 await a.screenshot({ path: S + '/boleta-aviso.png' });
 await a.click('.boleta-alert [data-boleta]'); await a.waitForSelector('.sheet'); await a.screenshot({ path: S + '/boleta-detalle.png' });
 const [d2] = await Promise.all([a.waitForEvent('download'), a.click('[data-bpdf]')]); await d2.saveAs(S + '/boleta.pdf'); console.log('PDF boleta:', d2.suggestedFilename());
 await a.click('.sheet [data-x]'); console.log('después de ver: aviso', !!(await a.$('.boleta-alert')), '| punto', !!(await a.$('.tab[data-go="settings"] .badge.dot')), '| ancho', await a.evaluate(() => document.documentElement.scrollWidth));
 console.log('errores:', errs); await b.close(); if (errs.length) process.exit(1); })().catch(e => { console.error(e.message); process.exit(1); });
