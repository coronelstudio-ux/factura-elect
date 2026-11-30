// Prueba de navegador (Playwright): emision. Se corre con: node tests/e2e/run.js
const { chromium } = require('playwright'); const S = process.argv[2]; const BASE = process.env.BASE || 'http://localhost:8765';
(async () => { const b = await chromium.launch(); const errs = [];
 const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
 const watch = p => { p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text().slice(0, 160))); };
 const f = await ctx.newPage(); watch(f);
 const q = async () => (await f.textContent('.flow-q')).trim();
 const approve = () => f.evaluate(() => { const r = Math.random; Math.random = () => { Math.random = r; return 0.9; }; });
 const confirm = async () => { await f.click('[data-wemit]'); await approve(); for (const k of '1234') await f.click(`.pin-keys [data-pk="${k}"]`); await f.click('[data-pok]'); await f.waitForSelector('.receipt'); };
 const docs = () => f.evaluate(() => JSON.parse(localStorage.getItem('fac_' + JSON.parse(localStorage.getItem('fe_activeEmpresa')) + '_invoices')));
 await f.goto(BASE + '/facturador/'); if (await f.$('#rucIn')) { await f.fill('#rucIn', '80012345-0'); await f.click('#rucOk'); await f.click('#rucConfirm'); } await f.fill('#pin1', '1234'); await f.fill('#pin2', '1234'); await f.click('#pinOk');
 // 1) pedido por QR → facturar por el flujo
 const p = await ctx.newPage(); watch(p); await p.goto(BASE + '/pedidos/'); await p.fill('#aSeller', 'Ana'); await p.click('#aOk'); await p.click('.tab[data-go="new"]');
 await p.click('[data-wmode="con"]'); await p.fill('#fRuc', '80098765-9'); await p.click('[data-wnext]');
 await p.click('[data-add]'); await p.fill('#iDesc', 'Resma'); await p.fill('#iQty', '4'); await p.fill('#iPrice', '45000'); await p.click('#iSave');
 await p.click('[data-wnext]'); await p.click('[data-wnext]'); await p.click('[data-savepedido]'); await p.waitForSelector('#qrHolder canvas');
 const code = await p.evaluate(() => FE.encodePedido(JSON.parse(localStorage.getItem('ped_pedidos'))[0]));

 await f.click('.tab[data-go=pedidos]'); await f.click('[data-paste]'); await f.fill('#pCode', code); await f.click('.sheet [data-ok]');
 await f.waitForSelector('[data-invoiceped]'); await f.click('[data-invoiceped]');
 console.log('pedido → flujo en:', await q(), '| monto:', (await f.textContent('.flow-amount')).trim());
 await f.click('[data-wnext]'); await f.click('[data-wnext]'); await confirm();
 console.log('pedido facturado:', await f.evaluate(() => JSON.parse(localStorage.getItem('fac_' + JSON.parse(localStorage.getItem('fe_activeEmpresa')) + '_pedidos'))[0].status));
 // 2) factura en dólares
 await f.click('[data-go="new"]'); await f.click('[data-pickdoc="1"]'); await f.click('.contacts .contact');
 await f.click('[data-wnext]').catch(() => {});
 console.log('dólares, paso:', await q());
 if ((await q()).startsWith('Productos')) { await f.click('[data-add]'); await f.fill('#iDesc', 'Consultoría'); await f.fill('#iPrice', '100'); await f.click('#iSave'); await f.click('[data-wnext]'); }
 await f.selectOption('#fCur', 'USD');
 console.log('sin tipo de cambio:', await f.$eval('[data-wnext]', e => e.disabled), (await f.textContent('#flowWhy')).trim());
 await f.fill('#fTc', '7.800'); console.log('con tipo de cambio:', !(await f.$eval('[data-wnext]', e => e.disabled)));
 await f.click('[data-gostep="productos"]').catch(() => {}); // por si no está en revisión
 console.log('paso:', await q());
 // 3) timbrado futuro bloquea la factura en el paso de tipo
 await f.click('[data-wexit]'); if (await f.$('.sheet [data-ok]')) await f.click('.sheet [data-ok]');
 await f.evaluate(() => { const k = 'fac_' + JSON.parse(localStorage.getItem('fe_activeEmpresa')) + '_timbrados'; const l = JSON.parse(localStorage.getItem(k)); l[0].start = '2099-01-01'; localStorage.setItem(k, JSON.stringify(l)); localStorage.removeItem('fac_' + JSON.parse(localStorage.getItem('fe_activeEmpresa')) + '_draft'); });
 await f.reload(); await f.click('.tab[data-go=new]');
 console.log('timbrado futuro:', (await f.$eval('[data-pickdoc="1"]', e => e.textContent.replace(/\s+/g, ' ').trim())).slice(0, 80));
 await f.evaluate(() => { const k = 'fac_' + JSON.parse(localStorage.getItem('fe_activeEmpresa')) + '_timbrados'; const l = JSON.parse(localStorage.getItem(k)); l[0].start = '2026-11-01'; localStorage.setItem(k, JSON.stringify(l)); });
 // 4) autofactura completa
 await f.reload(); await f.click('.tab[data-go=new]'); await f.click('[data-pickdoc="4"]');
 console.log('autofactura:', await q()); await f.fill('#f_seller_name', 'María Benítez'); await f.fill('#f_seller_doc', '3456789'); await f.click('[data-wnext]');
 await f.fill('#f_constancia_numero', 'NC-1'); await f.click('[data-wnext]');
 await f.click('[data-add]'); console.log('sin IVA:', !(await f.$('select#iTax'))); await f.fill('#iDesc', 'Huevos'); await f.fill('#iQty', '10'); await f.fill('#iPrice', '18000'); await f.click('#iSave');
 await f.click('[data-wnext]'); await confirm(); const af = (await docs())[0]; console.log('autofactura emitida:', af.deType, af.number, af.cdc.slice(0, 2));
 // 5) KuDE simplificado: sin códigos de control ni nota interna
 await f.click('[data-open]'); const kude = await f.textContent('#kudeBody');
 console.log('KuDE sin B2B/IdCSC/INF/Pedido:', !/B2B|B2C|IdCSC|INF0|Pedido/.test(kude), '| sin "Total en guaraníes" en Gs:', !/TOTAL EN GUARANÍES/.test(kude));
 const [dl] = await Promise.all([f.waitForEvent('download'), f.click('[data-pdf]')]); await dl.saveAs(S + '/af2.pdf');
 // 6) Admin: módulos, cobro, factura del servicio
 const a = await ctx.newPage(); watch(a); await a.goto(BASE + '/admin/');
 await a.fill('#fmName', 'Admin Prueba'); await a.fill('#fmPin', '1111'); await a.fill('#fmPin2', '1111'); await a.click('#fmOk'); await a.waitForSelector('.lock', { state: 'detached', timeout: 10000 });
 await a.waitForTimeout(500); console.log('lock en admin:', await a.$$eval('.lock h2, .lock .lead', x => x.map(e => e.textContent)));
 await a.waitForTimeout(600); console.log('LOCK:', await a.$$eval('.lock', x => x.map(e => e.textContent.replace(/\s+/g,' ').trim().slice(0,100))));
 await a.click('.tab[data-go=empresas]'); await a.click('[data-openemp]');
 console.log('cargo del mes:', (await a.$$eval('.section:has([data-savemods]) .kv', x => x.map(e => e.textContent.replace(/\s+/g, ' ').trim()))).filter(t => /Plan base|Módulo|Total del mes/.test(t)).join(' | '));
 await a.uncheck('[data-modk="pedidos"]'); await a.click('[data-savemods]');
 await a.click('[data-pago]'); await a.fill('#pgMonto', '50.000'); await a.click('.sheet [data-ok]');
 console.log('pago:', (await a.textContent('#toast')).trim(), '|', (await a.$$eval('.section:has([data-savemods]) .kv', x => x.map(e => e.textContent.replace(/\s+/g, ' ').trim()))).filter(t => /noviembre|Transferencia/.test(t)).join(' | '));
 await a.click('.tab[data-go=ajustes]'); await a.click('[data-tarifas]'); await a.fill('[data-tmonto="base"]', '99.000'); await a.click('.sheet [data-ok]');
 // empresa del estudio = una nueva
 await a.click('.tab[data-go=empresas]'); await a.click('[data-newemp]'); await a.fill('#aName', 'Estudio Contable SA'); await a.fill('#aRuc', '3210987-3'); await a.click('[data-altanext]'); await a.click('[data-altaexit]');
 await a.click('.tab[data-go=ajustes]'); await a.click('[data-tarifas]');
 await a.selectOption('#tfEst', { label: 'Estudio Contable SA' }); await a.click('.sheet [data-ok]');
 await a.click('.tab[data-go=empresas]'); await a.click('.card .row >> text=Comercial Ejemplo S.A.');
 await Promise.all([a.waitForNavigation(), a.click('[data-facserv]')]);
 if (await a.$('#lgPin')) { await a.fill('#lgPin', '1111'); await a.click('#lgOk'); }
 await a.click('.tab[data-go=new]');
 console.log('factura del servicio en:', (await a.textContent('#companyLine')).trim().split(' · ')[0], '|', await a.$$eval('.flow-q', x => x.map(e => e.textContent)).catch(() => ''));
 // en el facturador del cliente, sin módulo de pedidos
 await f.reload(); if (await f.$('#lgPin')) { await f.selectOption('#lgUser', { label: 'Admin Prueba · Administrador general' }); await f.fill('#lgPin', '1111'); await f.click('#lgOk'); }
 console.log('cliente sin pedidos → pestaña visible:', await f.$eval('.tab[data-go=pedidos]', e => e.style.display !== 'none'));
 // El estudio no ingresa a la Facturación del cliente: el XML se descarga desde Administración
 const g = await ctx.newPage(); watch(g); await g.goto(BASE + '/admin/');
 if (await g.$('#lgPin')) { await g.fill('#lgPin', '1111'); await g.click('#lgOk'); }
 await g.click('.tab[data-go=empresas]'); await g.click('.card .row >> text=Comercial Ejemplo S.A.');
 const [xd] = await Promise.all([g.waitForEvent('download'), g.click('[data-xmlemp] >> nth=0')]);
 const x = require('fs').readFileSync(await xd.path(), 'utf8'); require('fs').writeFileSync(S + '/ejemplo.xml', x);
 console.log('XML:', xd.suggestedFilename(), x.length, 'bytes', /<rDE/.test(x), /SIN FIRMA/.test(x), /<dCarQR>/.test(x));
 if (!/<rDE/.test(x)) errs.push('XML sin rDE');
 console.log('errores:', errs); await b.close(); if (errs.length) process.exit(1); })().catch(e => { console.error(e.message); process.exit(1); });
