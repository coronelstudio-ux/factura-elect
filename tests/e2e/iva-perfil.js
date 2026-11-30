// Prueba de navegador (Playwright): iva-perfil. Se corre con: node tests/e2e/run.js
const { chromium } = require('playwright'); const S = process.argv[2]; const BASE = process.env.BASE || 'http://localhost:8765';
(async () => { const b = await chromium.launch(); const errs = [];
 const ctx = await b.newContext({ viewport: { width: 360, height: 780 } });
 const watch = p => { p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text().slice(0, 160))); };
 const f = await ctx.newPage(); watch(f);
 const approve = () => f.evaluate(() => { const r = Math.random; Math.random = () => { Math.random = r; return 0.9; }; });
 await f.goto(BASE + '/facturador/'); if (await f.$('#rucIn')) { await f.fill('#rucIn', '80012345-0'); await f.click('#rucOk'); await f.click('#rucConfirm'); } await f.fill('#pin1', '1234'); await f.fill('#pin2', '1234'); await f.click('#pinOk');
 await f.click('.tab[data-go=new]'); if (await f.$('[data-pickdoc="1"]')) await f.click('[data-pickdoc="1"]');
 await f.click('[data-wmode="con"]'); await f.fill('#fRuc', '4567890-1'); await f.fill('#fName', 'Cliente'); await f.click('[data-wnext]');
 await f.click('[data-add]'); await f.fill('#iDesc', 'Resma'); await f.fill('#iPrice', '110000'); await f.click('#iSave');
 console.log('productos (10%):', (await f.textContent('.flow-iva')).trim());
 await f.click('[data-add]'); await f.fill('#iDesc', 'Yerba'); await f.fill('#iPrice', '21000'); await f.selectOption('#iTax', '5'); await f.click('#iSave');
 console.log('productos (10%+5%):', (await f.textContent('.flow-iva')).trim());
 await f.screenshot({ path: S + '/iva-productos.png' });
 await f.click('[data-wnext]'); await f.click('[data-wnext]'); console.log('revisión:', (await f.textContent('.flow-iva')).trim());
 await f.click('[data-wemit]'); await approve(); for (const k of '1234') await f.click(`.pin-keys [data-pk="${k}"]`); await f.click('[data-pok]'); await f.waitForSelector('.receipt');
 console.log('¡Listo!:', (await f.textContent('.receipt-iva')).trim()); await f.screenshot({ path: S + '/iva-listo.png' });
 // Perfil del Facturador (modo dispositivo)
 await f.click('[data-go="settings"]').catch(() => {}); await f.click('.tab[data-go=settings]');
 console.log('tarjeta:', (await f.textContent('.profile-card')).replace(/\s+/g, ' ').trim(), '| sección Sesión:', !!(await f.$('text=Sesión')));
 await f.click('.profile-card'); console.log('perfil:', (await f.textContent('.sheet')).replace(/\s+/g, ' ').trim().slice(0, 160));
 await f.screenshot({ path: S + '/perfil-fac.png' });
 await f.click('.sheet [data-x]');
 // Admin
 const a = await ctx.newPage(); watch(a); await a.goto(BASE + '/admin/');
 await a.fill('#fmName', 'Admin Prueba'); await a.fill('#fmPin', '1111'); await a.fill('#fmPin2', '1111'); await a.click('#fmOk'); await a.waitForSelector('.lock', { state: 'detached', timeout: 10000 }); await a.waitForTimeout(700);
 await a.click('.tab[data-go=ajustes]'); await a.click('.profile-card');
 console.log('perfil admin:', (await a.textContent('.sheet')).replace(/\s+/g, ' ').trim().slice(0, 200));
 await a.screenshot({ path: S + '/perfil-admin.png' });
 await a.click('.sheet [data-pfexit]'); await a.click('.sheet [data-ok]'); await a.waitForSelector('#lgPin'); console.log('cerró sesión → pide PIN: true');
 await a.fill('#lgPin', '1111'); await a.click('#lgOk'); await a.click('.tab[data-go=ajustes]'); await a.click('.profile-card');
 console.log('último ingreso:', /Último ingreso/.test(await a.textContent('.sheet')));
 // Facturador con usuarios: el maestro ve su perfil
 await f.reload(); if (await f.$('#lgPin')) { await f.fill('#lgPin', '1111'); await f.click('#lgOk'); }
 await f.click('.tab[data-go=settings]'); console.log('tarjeta con usuario:', (await f.textContent('.profile-card')).replace(/\s+/g, ' ').trim());
 // Pedidos
 const p = await ctx.newPage(); watch(p); await p.goto(BASE + '/pedidos/'); await p.fill('#aSeller', 'Ana'); await p.click('#aOk');
 await p.click('.tab[data-go=settings]'); console.log('pedidos tarjeta:', (await p.textContent('.profile-card')).replace(/\s+/g, ' ').trim(), '| sección Vendedor:', !!(await p.$('.section-title:text("Vendedor")')));
 await p.click('.profile-card'); await p.click('[data-pfa="name"]'); await p.fill('#aSeller', 'Ana Benítez'); await p.click('#aOk');
 console.log('nombre cambiado:', (await p.textContent('.profile-card')).includes('Ana Benítez'));
 await p.click('.profile-card'); await p.screenshot({ path: S + '/perfil-ped.png' });
 console.log('ancho:', await f.evaluate(() => document.documentElement.scrollWidth), await p.evaluate(() => document.documentElement.scrollWidth));
 console.log('errores:', errs); await b.close(); if (errs.length) process.exit(1); })().catch(e => { console.error(e.message); process.exit(1); });
