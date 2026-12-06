// Prueba de navegador (Playwright): padrón de RUC de la DNIT (cambio 13).
// El servicio del estudio (script.google.com) se simula con datos ficticios: nada sale a la red.
// Comprueba: configuración en Gestión (Facturador) y en Más (Admin), nombre y estado al cargar un cliente por RUC,
// razón social propuesta en el alta de empresa, aviso si el RUC no está activo y que la clave viaja solo en el cuerpo del pedido.
// Se corre con: node tests/e2e/run.js padron
const { chromium } = require('playwright'); const BASE = process.env.BASE || 'http://localhost:8765';
const dv11 = d => { let t = 0, w = 2; for (let i = d.length - 1; i >= 0; i--) { t += Number(d[i]) * w; w = w === 9 ? 2 : w + 1; } const r = 11 - (t % 11); return r >= 10 ? 0 : r; };
const URL_P = 'https://script.google.com/macros/s/AKfyPadronE2E/exec', CLAVE = 'p'.repeat(40);
const ACTIVO = '2345678', CANCELADO = '80098760', DESCONOCIDO = '1234567';
const DATOS = { [ACTIVO]: { razonSocial: 'EJEMPLO UNO, JUAN', estado: 'ACTIVO', vigente: true }, [CANCELADO]: { razonSocial: 'EMPRESA EJEMPLO S.A.', estado: 'CANCELADO', vigente: false } };
(async () => { const b = await chromium.launch(); const errs = [], pedidos = [];
 const must = (c, msg) => { if (!c) errs.push('Falló: ' + msg); };
 const nuevoContexto = async () => {
   const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
   await ctx.route('https://script.google.com/**', route => {
     const req = route.request(), body = JSON.parse(req.postData() || '{}'); pedidos.push({ url: req.url(), body });
     let r;
     if (body.clave !== CLAVE) r = { ok: false, error: 'Clave inválida' };
     else if (body.op === 'ping') r = { ok: true, version: '1.0', actualizado: '2026-12-02', total: 2036402, listo: true };
     else { const d = DATOS[body.datos.ruc]; r = d ? Object.assign({ ok: true, encontrado: true, dv: String(dv11(body.datos.ruc)), dvCoincide: true, actualizado: '2026-12-02' }, d) : { ok: true, encontrado: false, actualizado: '2026-12-02' }; }
     route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(r) });
   });
   return ctx;
 };
 const watch = p => { p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text().slice(0, 160))); };
 const txt = async (p, sel) => ((await p.textContent(sel)) || '').replace(/\s+/g, ' ').trim();

 // ---------- Facturador ----------
 const f = await (await nuevoContexto()).newPage(); watch(f);
 await f.goto(BASE + '/facturador/');
 if (await f.$('#rucIn')) { await f.fill('#rucIn', '80012345-0'); await f.click('#rucOk'); await f.click('#rucConfirm'); }
 await f.fill('#pin1', '1234'); await f.fill('#pin2', '1234'); await f.click('#pinOk'); await f.waitForSelector('#companyLine');
 await f.click('.tab[data-go=settings]');
 must(await f.$('#padCard'), 'Gestión muestra la configuración del padrón');
 await f.fill('#padUrl', URL_P); await f.fill('#padClave', CLAVE); await f.click('#padGuardar');
 must(!(await f.evaluate(() => document.getElementById('padCard').innerHTML)).includes('pppppppppp'), 'la clave no queda escrita en la pantalla');
 await f.click('#padProbar'); await f.waitForFunction(() => /Conectado|Error/.test(document.getElementById('padEstado').textContent));
 const est = await txt(f, '#padEstado'); console.log('Facturador · prueba de conexión:', est);
 must(/Conectado \(v1\.0\): padrón al 2026-12-02, 2036402 registros\./.test(est), 'la prueba de conexión informa el padrón');

 await f.click('.tab[data-go=new]'); await f.click('[data-pickdoc="1"]');
 const ruc = n => n + '-' + dv11(n);
 await f.fill('#wSearch', ruc(ACTIVO));
 await f.waitForFunction(() => { const c = document.querySelector('[data-wruc] b'); return c && /EJEMPLO UNO/.test(c.textContent); });
 console.log('Cliente por RUC activo:', await txt(f, '[data-wruc]'));
 await f.fill('#wSearch', ruc(CANCELADO));
 await f.waitForFunction(() => { const c = document.querySelector('[data-wruc]'); return c && /CANCELADO/.test(c.textContent); });
 console.log('Cliente por RUC cancelado:', await txt(f, '[data-wruc]'));
 await f.fill('#wSearch', ruc(DESCONOCIDO));
 await f.waitForFunction(() => { const c = document.querySelector('[data-wruc]'); return c && /no figura/.test(c.textContent); });
 console.log('Cliente por RUC que no figura:', await txt(f, '[data-wruc]'));
 // elegir el cancelado: avanza con el nombre y en la revisión avisa antes de emitir
 await f.fill('#wSearch', ruc(CANCELADO)); await f.waitForFunction(() => /EMPRESA EJEMPLO/.test((document.querySelector('[data-wruc] b') || {}).textContent || ''));
 await f.click('[data-wruc]');
 const d = await f.evaluate(() => JSON.parse(localStorage.getItem('fac_' + JSON.parse(localStorage.getItem('fe_activeEmpresa')) + '_draft')));
 console.log('Borrador:', d && d.name, '·', d && d.ruc);
 must(d && d.name === 'EMPRESA EJEMPLO S.A.' && d.ruc === ruc(CANCELADO), 'el borrador toma la razón social de la DNIT');
 // en la revisión previa a emitir se avisa que el RUC del cliente figura CANCELADO
 await f.waitForSelector('[data-add]'); await f.click('[data-add]'); await f.fill('#iDesc', 'Resma'); await f.fill('#iPrice', '45000'); await f.click('#iSave');
 for (let i = 0; i < 5 && !(await f.$('.rev-card')); i++) { await f.click('[data-wnext]'); await f.waitForTimeout(150); }
 await f.waitForSelector('.rev-card');
 await f.waitForFunction(() => /RUC del cliente a revisar/.test(document.getElementById('screen').textContent));
 console.log('Revisión:', (await txt(f, '#screen .notice.warn')).slice(0, 140));
 must(/CANCELADO/.test(await txt(f, '#screen .notice.warn')), 'la revisión avisa que el RUC está cancelado');
 // sin padrón configurado la app sigue como siempre
 await f.evaluate(() => localStorage.removeItem('fe_padron_cfg')); await f.reload();
 must(!(await f.evaluate(() => FE.padron.configured())), 'sin configurar, el padrón queda apagado');

 // ---------- Admin ----------
 const a = await (await nuevoContexto()).newPage(); watch(a);
 await a.goto(BASE + '/admin/');
 await a.fill('#fmName', 'Admin Prueba'); await a.fill('#fmPin', '1111'); await a.fill('#fmPin2', '1111'); await a.click('#fmOk'); await a.waitForSelector('.lock', { state: 'detached', timeout: 10000 }); await a.waitForTimeout(700);
 await a.click('.tab[data-go=ajustes]');
 must(await a.$('#padCard'), 'Más muestra la configuración del padrón al admin maestro');
 await a.fill('#padUrl', URL_P); await a.fill('#padClave', CLAVE); await a.click('#padGuardar'); await a.click('#padProbar');
 await a.waitForFunction(() => /Conectado|Error/.test(document.getElementById('padEstado').textContent));
 must(/Conectado/.test(await txt(a, '#padEstado')), 'el admin conecta con el servicio');
 await a.click('.tab[data-go=empresas]'); await a.click('[data-newemp]');
 await a.fill('#aRuc', ruc(ACTIVO));
 await a.waitForFunction(() => /EJEMPLO UNO/.test(document.getElementById('aRucInfo').textContent));
 console.log('Alta · razón social propuesta:', await a.inputValue('#aName'), '|', await txt(a, '#aRucInfo'));
 must((await a.inputValue('#aName')) === 'EJEMPLO UNO, JUAN', 'completa la razón social vacía con la de la DNIT');
 await a.fill('#aName', 'Juan Ejemplo SRL'); await a.fill('#aRuc', ''); await a.fill('#aRuc', ruc(ACTIVO));
 await a.waitForSelector('[data-padusar]');
 console.log('Alta · nombre distinto:', await txt(a, '#aRucInfo'));
 await a.click('[data-padusar]');
 must((await a.inputValue('#aName')) === 'EJEMPLO UNO, JUAN', 'el botón usa la razón social de la DNIT');
 await a.fill('#aRuc', ruc(CANCELADO));
 await a.waitForFunction(() => /CANCELADO/.test(document.getElementById('aRucInfo').textContent));
 console.log('Alta · RUC cancelado:', await txt(a, '#aRucInfo'));
 await a.screenshot({ path: (process.argv[2] || '.') + '/padron-alta.png' });

 const conClave = pedidos.filter(p => p.body.clave === CLAVE);
 must(pedidos.length > 0 && conClave.length === pedidos.length, 'todos los pedidos llevan la clave');
 must(pedidos.every(p => !p.url.includes(CLAVE)), 'la clave nunca va en la URL');
 console.log('Pedidos al servicio:', pedidos.map(p => p.body.op).join(','));
 console.log('errores:', errs); await b.close(); if (errs.length) process.exit(1); })().catch(e => { console.error(e.message); process.exit(1); });
