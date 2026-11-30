// Prueba de navegador (Playwright): solicitudes al estudio (cambios 7, 8 y 9).
// La empresa pide una ampliación con una caja nueva y adjunta el comprobante; el estudio la revisa y la aprueba;
// la caja queda habilitada, se cobra como caja adicional y la empresa ve la respuesta. Una baja se rechaza con motivo.
// Se corre con: node tests/e2e/run.js
const { chromium } = require('playwright'); const S = process.argv[2]; const BASE = process.env.BASE || 'http://localhost:8765';
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
(async () => { const b = await chromium.launch(); const errs = [];
 const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
 const watch = p => { p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text().slice(0, 160))); };
 const must = (c, msg) => { if (!c) errs.push('Falló: ' + msg); };
 const f = await ctx.newPage(); watch(f);
 await f.goto(BASE + '/facturador/'); if (await f.$('#rucIn')) { await f.fill('#rucIn', '80012345-0'); await f.click('#rucOk'); await f.click('#rucConfirm'); } await f.fill('#pin1', '1234'); await f.fill('#pin2', '1234'); await f.click('#pinOk');
 await f.click('.tab[data-go=settings]');
 must(await f.$('.tim-panel [data-timadd]'), 'el modo un dispositivo gestiona el timbrado directamente');
 await f.click('[data-useradd]'); await f.fill('#uName', 'Dueño Prueba'); await f.selectOption('#uRole', 'admincliente'); await f.fill('#uPin', '3333'); await f.click('.sheet [data-ok]');
 await f.reload(); await f.selectOption('#lgUser', { label: 'Dueño Prueba · Administrador de la empresa' }); await f.fill('#lgPin', '3333'); await f.click('#lgOk');
 await f.click('.tab[data-go=settings]'); await f.click('.tim-panel > summary');
 must(!(await f.$('.tim-panel [data-timadd]')) && await f.$('[data-solamp]'), 'la empresa solicita, no carga');
 // Solicitud de ampliación con una caja nueva
 await f.click('[data-solamp]'); await f.click('[data-solcaja]'); await f.fill('#ptName', 'Caja mostrador'); await f.click('.sheet [data-ok]');
 await f.waitForSelector('[data-ht="001-002|1"]'); await f.check('[data-ht="001-002|1"]');
 await f.click('.sheet [data-ok]'); must((await f.textContent('#toast')).includes('comprobante'), 'el comprobante es obligatorio');
 await f.setInputFiles('#solAdj', { name: 'marandu.png', mimeType: 'image/png', buffer: PNG });
 await f.click('.sheet [data-ok]'); await f.waitForTimeout(300);
 console.log('enviada:', (await f.textContent('#toast')).trim());
 must((await f.textContent('.tim-panel')).includes('Pendiente de revisión'), 'la solicitud queda pendiente');
 // Solicitud de baja (se rechazará)
 await f.click('[data-solbaja]'); await f.click('.sheet [data-ok]');
 await f.screenshot({ path: S + '/solicitud-empresa.png', fullPage: true });
 // Estudio: revisa y aprueba
 const a = await ctx.newPage(); watch(a); await a.goto(BASE + '/admin/');
 await a.fill('#fmName', 'Admin Prueba'); await a.fill('#fmPin', '1111'); await a.fill('#fmPin2', '1111'); await a.click('#fmOk'); await a.waitForSelector('.lock', { state: 'detached', timeout: 10000 }); await a.waitForTimeout(600);
 const filas = await a.$$('[data-solrev]'); console.log('pendientes en Inicio:', filas.length); must(filas.length === 2, 'dos solicitudes pendientes');
 await a.click('[data-solrev] >> text=Ampliación'); must(await a.$('.sheet .sol-adj'), 'se ve el comprobante');
 console.log('revisión:', ((await a.textContent('.sheet')) || '').replace(/\s+/g, ' ').slice(0, 220));
 await a.screenshot({ path: S + '/solicitud-revision.png', fullPage: true });
 await a.fill('#cfPin', '1111'); await a.click('.sheet [data-apr]'); await a.waitForTimeout(300); console.log('aprobada:', (await a.textContent('#toast')).trim());
 await a.click('[data-solrev]'); await a.click('.sheet [data-rech]'); must((await a.textContent('#toast')).includes('motivo'), 'rechazar pide motivo');
 await a.fill('#rvMot', 'No coincide con Marangatu'); await a.fill('#cfPin', '1111'); await a.click('.sheet [data-rech]'); await a.waitForTimeout(300);
 const st = await a.evaluate(() => { const e = FE.T.listEmpresas()[0], t = FE.T.timbradosOf(e).find(x => x.estado === 'activo'); return { cajas: Object.keys(t.habilita), estado: t.estado, cargo: FE.T.cargoDe(e, FE.T.periodOf(new Date().toISOString())).lines.map(l => l[0]).filter(x => /caja/.test(x)) }; });
 console.log('después de aprobar:', JSON.stringify(st)); must(st.cajas.includes('001-002') && st.estado === 'activo' && st.cargo.length === 1, 'ampliación aplicada, baja rechazada y caja cobrada');
 // La empresa ve las respuestas
 await f.reload(); if (await f.$('#lgPin')) { await f.selectOption('#lgUser', { label: 'Dueño Prueba · Administrador de la empresa' }); await f.fill('#lgPin', '3333'); await f.click('#lgOk'); }
 await f.click('.tab[data-go=home]').catch(() => {});
 console.log('aviso en inicio:', ((await f.textContent('#screen')).match(/\d+ solicitud\(es\) respondida\(s\)[^.]*/) || [''])[0]);
 await f.click('.tab[data-go=settings]'); must((await f.textContent('.tim-panel')).includes('Caja mostrador'), 'la caja nueva aparece en el panel');
 must((await f.textContent('.tim-panel')).includes('No coincide con Marangatu'), 'la empresa ve el motivo del rechazo');
 console.log('errores:', errs); await b.close(); if (errs.length) process.exit(1); })().catch(e => { console.error(e.message); process.exit(1); });
