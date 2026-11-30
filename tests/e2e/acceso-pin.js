// Prueba de navegador (Playwright): acceso del estudio y PIN seguro (cambio 11).
// El estudio no ingresa a la Facturación del cliente; controla desde Administración (suspender la emisión, bloquear usuarios);
// el administrador de la empresa recupera su PIN con una solicitud formal y un PIN temporal; 5 intentos fallidos bloquean.
// Se corre con: node tests/e2e/run.js
const { chromium } = require('playwright'); const S = process.argv[2]; const BASE = process.env.BASE || 'http://localhost:8765';
(async () => { const b = await chromium.launch(); const errs = [];
 const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
 const watch = p => { p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text().slice(0, 160))); };
 const must = (c, msg) => { if (!c) errs.push('Falló: ' + msg); };
 const toast = async p => ((await p.textContent('#toast')) || '').trim();
 // Empresa con su administrador y un facturador; el estudio crea su administrador general
 const f = await ctx.newPage(); watch(f);
 await f.goto(BASE + '/facturador/'); if (await f.$('#rucIn')) { await f.fill('#rucIn', '80012345-0'); await f.click('#rucOk'); await f.click('#rucConfirm'); } await f.fill('#pin1', '1234'); await f.fill('#pin2', '1234'); await f.click('#pinOk');
 await f.click('.tab[data-go=settings]');
 await f.click('[data-useradd]'); await f.fill('#uName', 'Dueño Prueba'); await f.selectOption('#uRole', 'admincliente'); await f.fill('#uPin', '3333'); await f.click('.sheet [data-ok]');
 await f.click('[data-useradd]'); await f.fill('#uName', 'Cajero Prueba'); await f.selectOption('#uRole', 'facturador'); await f.fill('#uPin', '2222'); await f.click('.sheet [data-ok]');
 const a = await ctx.newPage(); watch(a); await a.goto(BASE + '/admin/');
 await a.fill('#fmName', 'Admin Prueba'); await a.fill('#fmPin', '1111'); await a.fill('#fmPin2', '1111'); await a.click('#fmOk'); await a.waitForSelector('.lock', { state: 'detached', timeout: 10000 });
 await a.click('.tab[data-go=empresas]'); await a.click('[data-openemp]');
 must(!(await a.$('[data-openfac]')), 'sin "Abrir en el Facturador"');
 must((await a.textContent('#screen')).includes('sin datos del cliente'), 'estado de documentos sin datos del cliente');
 // El estudio no figura en el ingreso de la Facturación del cliente
 await f.reload(); const opciones = await f.$$eval('#lgUser option', x => x.map(o => o.textContent));
 console.log('ingreso a Facturación:', opciones.join(' | ')); must(!opciones.some(o => /Administrador general|Operador/.test(o)), 'el estudio no ingresa');
 // 5 intentos fallidos bloquean
 await f.selectOption('#lgUser', { label: 'Cajero Prueba · Facturador' });
 for (let i = 0; i < 5; i++) { await f.fill('#lgPin', '9999'); await f.click('#lgOk'); await f.waitForTimeout(150); }
 console.log('tras 5 intentos:', await toast(f)); must((await toast(f)).includes('bloqueado'), 'bloqueo por intentos');
 await f.fill('#lgPin', '2222'); await f.click('#lgOk'); await f.waitForTimeout(300); must((await toast(f)).includes('bloqueado') && await f.$('#lgPin'), 'sigue bloqueado aun con el PIN correcto');
 // El administrador de la empresa olvidó su PIN: solicitud formal
 await f.selectOption('#lgUser', { label: 'Dueño Prueba · Administrador de la empresa' }); await f.click('#lgForgot');
 await f.fill('#spTit', 'Titular Prueba'); await f.fill('#spCi', '1234567'); await f.fill('#spTel', '0981 000 000'); await f.click('.sheet [data-ok]'); await f.waitForTimeout(200);
 console.log('solicitud de PIN:', await toast(f));
 // El estudio verifica y genera el PIN temporal
 await a.click('.tab[data-go=panel]'); await a.click('[data-solrev] >> text=PIN');
 must((await a.textContent('.sheet')).includes('verificar la identidad'), 'aviso de verificación de identidad');
 await a.fill('#cfPin', '1111'); await a.click('.sheet [data-apr]'); await a.waitForSelector('.pin-temp');
 const temp = (await a.textContent('.pin-temp')).trim(); console.log('PIN temporal generado:', /^\d{6}$/.test(temp)); await a.click('.sheet [data-x]');
 // Ingreso con el PIN temporal → cambio obligatorio
 await f.reload(); await f.selectOption('#lgUser', { label: 'Dueño Prueba · Administrador de la empresa' }); await f.fill('#lgPin', temp); await f.click('#lgOk');
 await f.waitForSelector('#fpNew'); await f.fill('#fpNew', '5555'); await f.fill('#fpNew2', '5555'); await f.click('.sheet [data-ok]');
 const cambio = await f.evaluate(() => { const u = FE.T.users().find(x => x.name === 'Dueño Prueba'); return !u.mustChange && !u.pinTemporal; });
 console.log('cambio obligatorio hecho:', cambio); must(cambio, 'PIN temporal reemplazado');
 // El estudio suspende la emisión por seguridad: la empresa lo ve y no puede emitir
 await a.click('.tab[data-go=empresas]'); await a.click('[data-openemp]'); await a.click('[data-bloqemp]');
 await a.fill('#blMot', 'Acceso no autorizado detectado'); await a.fill('#cfPin', '1111'); await a.click('.sheet [data-ok]');
 await f.reload(); if (await f.$('#lgPin')) { await f.selectOption('#lgUser', { label: 'Dueño Prueba · Administrador de la empresa' }); await f.fill('#lgPin', '5555'); await f.click('#lgOk'); }
 await f.click('.tab[data-go=home]');
 must((await f.textContent('#screen')).includes('Emisión suspendida por el estudio'), 'aviso de suspensión'); must(await f.$eval('[data-go="new"].btn', e => e.disabled), 'Emitir deshabilitado');
 await f.click('.tab[data-go=settings]'); must((await f.textContent('#screen')).includes('por el estudio'), 'la actividad marca lo hecho por el estudio');
 await f.screenshot({ path: S + '/acceso-suspendido.png', fullPage: true });
 console.log('errores:', errs); await b.close(); if (errs.length) process.exit(1); })().catch(e => { console.error(e.message); process.exit(1); });
