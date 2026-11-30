// Prueba de navegador (Playwright): ingreso a Facturación por RUC (cambio 12).
// El primer ingreso pide el RUC (valida el dígito verificador y no revela qué RUC existen), confirma el nombre de la empresa,
// lo recuerda en el dispositivo y permite cambiar de empresa con las recientes como accesos rápidos.
// Se corre con: node tests/e2e/run.js ruc
const { chromium } = require('playwright'); const S = process.argv[2]; const BASE = process.env.BASE || 'http://localhost:8765';
(async () => { const b = await chromium.launch(); const errs = [];
 const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
 const watch = p => { p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text().slice(0, 160))); };
 const must = (c, msg) => { if (!c) errs.push('Falló: ' + msg); };
 const f = await ctx.newPage(); watch(f);
 await f.goto(BASE + '/facturador/');
 must(await f.$('#rucIn'), 'el primer ingreso pide el RUC');
 await f.fill('#rucIn', '80012345-1'); await f.click('#rucOk'); console.log('DV incorrecto:', (await f.textContent('.ruc-gate .notice')).trim());
 await f.fill('#rucIn', '4567890-1'); await f.click('#rucOk'); console.log('RUC sin empresa:', (await f.textContent('.ruc-gate .notice')).trim());
 must((await f.textContent('.ruc-gate .notice')).includes('No se encontró una empresa habilitada'), 'mensaje genérico');
 await f.fill('#rucIn', '80012345-0'); await f.click('#rucOk'); console.log('confirmación:', (await f.textContent('.ruc-found')).replace(/\s+/g, ' ').trim());
 await f.screenshot({ path: S + '/ruc-confirmar.png' });
 await f.click('#rucConfirm'); await f.fill('#pin1', '1234'); await f.fill('#pin2', '1234'); await f.click('#pinOk');
 await f.reload(); must(!(await f.$('#rucIn')), 'el RUC queda recordado');
 if (await f.$('#pin1')) { await f.fill('#pin1', '1234'); await f.click('#pinOk'); }
 // Otra empresa registrada en el mismo dispositivo (desde Administración)
 const a = await ctx.newPage(); watch(a); await a.goto(BASE + '/admin/');
 await a.fill('#fmName', 'Admin Prueba'); await a.fill('#fmPin', '1111'); await a.fill('#fmPin2', '1111'); await a.click('#fmOk'); await a.waitForSelector('.lock', { state: 'detached', timeout: 10000 });
 await a.click('.tab[data-go=empresas]'); await a.click('[data-newemp]'); await a.fill('#aName', 'Cliente Uno SRL'); await a.fill('#aRuc', '3210987-3'); await a.click('[data-altanext]'); await a.click('[data-altaexit]');
 // Cambiar de empresa desde Mi perfil
 await f.bringToFront(); await f.click('.tab[data-go=settings]'); await f.click('.profile-card'); await f.click('[data-pfa="empresa"]');
 must(await f.$('[data-rec]'), 'muestra las empresas recientes');
 await f.fill('#rucIn', '3210987-3'); await f.click('#rucOk'); await f.click('#rucConfirm'); await f.waitForTimeout(600);
 if (await f.$('#pin1')) { await f.fill('#pin1', '1234'); await f.click('#pinOk'); }
 console.log('empresa abierta:', ((await f.textContent('#companyLine')) || '').split(' · ')[0]);
 must(((await f.textContent('#companyLine')) || '').includes('Cliente Uno SRL'), 'abre la empresa elegida');
 // Volver a la primera con un toque en "recientes"
 await f.click('.tab[data-go=settings]'); await f.click('.profile-card'); await f.click('[data-pfa="empresa"]');
 const recs = await f.$$eval('[data-rec]', x => x.map(e => e.textContent.replace(/\s+/g, ' ').trim())); console.log('recientes:', recs.join(' | '));
 must(recs.length === 2, 'dos empresas recientes');
 await f.click('[data-rec] >> text=Comercial Ejemplo'); await f.waitForTimeout(600); if (await f.$('#pin1')) { await f.fill('#pin1', '1234'); await f.click('#pinOk'); }
 must(((await f.textContent('#companyLine')) || '').includes('Comercial Ejemplo'), 'vuelve a la empresa reciente');
 console.log('errores:', errs); await b.close(); if (errs.length) process.exit(1); })().catch(e => { console.error(e.message); process.exit(1); });
