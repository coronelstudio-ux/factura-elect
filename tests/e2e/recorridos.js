// Prueba de navegador (Playwright): recorrido de botones en los flujos críticos (cambio 10, punto 6).
// Verifica que el estado final sea coherente cuando se combinan acciones: emitir → cancelar, nota de crédito por el total,
// inutilizar el próximo número, dar de baja y activar timbrados, y facturar dos veces la misma nota de pedido.
// Se corre con: node tests/e2e/run.js recorridos
const { chromium } = require('playwright'); const S = process.argv[2]; const BASE = process.env.BASE || 'http://localhost:8765';
(async () => { const b = await chromium.launch(); const errs = [];
 const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
 const watch = p => { p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text().slice(0, 160))); };
 const must = (c, msg) => { if (!c) errs.push('Falló: ' + msg); };
 const abrirPanel = pg => pg.evaluate(() => { const d = document.querySelector('.tim-panel'); if (d && !d.open) d.open = true; });
 const f = await ctx.newPage(); watch(f);
 const docs = () => f.evaluate(() => FE.T.storeFor(FE.T.ensureEmpresas().id).get('invoices', []));
 const tim = () => f.evaluate(() => { const t = FE.T.timbradosOf(FE.T.ensureEmpresas()).find(x => x.estado === 'activo'); return t ? { id: t.id, number: t.number, next: FE.T.nextNum(t, '1', '001-001') } : null; });
 const emitir = async (precio) => {
   await f.click('.tab[data-go=new]'); if (await f.$('[data-pickdoc="1"]')) await f.click('[data-pickdoc="1"]');
   await f.click('[data-wmode="con"]'); await f.fill('#fRuc', '4567890-1'); await f.fill('#fName', 'Cliente'); await f.click('[data-wnext]');
   await f.click('[data-add]'); await f.fill('#iDesc', 'Servicio'); await f.fill('#iPrice', String(precio)); await f.click('#iSave'); await f.click('[data-wnext]'); await f.click('[data-wnext]');
   await f.click('[data-wemit]'); await f.evaluate(() => { const r = Math.random; Math.random = () => { Math.random = r; return 0.9; }; });
   for (const k of '1234') await f.click(`.pin-keys [data-pk="${k}"]`); await f.click('[data-pok]'); await f.waitForSelector('.receipt');
   return (await docs())[0];
 };
 await f.goto(BASE + '/facturador/'); if (await f.$('#rucIn')) { await f.fill('#rucIn', '80012345-0'); await f.click('#rucOk'); await f.click('#rucConfirm'); } await f.fill('#pin1', '1234'); await f.fill('#pin2', '1234'); await f.click('#pinOk');
 // 1) Emitir y cancelar: el documento queda cancelado, no suma en el inicio y la numeración no retrocede
 const t0 = await tim(); const d1 = await emitir(100000); const t1 = await tim();
 must(t1.next === t0.next + 1, 'emitir avanza la numeración');
 await f.click('.tab[data-go=history]'); await f.click(`[data-open="${d1.id}"]`); await f.click(`[data-cancel="${d1.id}"]`);
 const d1b = (await docs()).find(x => x.id === d1.id); must(d1b.cancelled, 'cancelado');
 must((await tim()).next === t1.next, 'cancelar no retrocede la numeración');
 await f.click('.tab[data-go=home]'); const hero = (await f.textContent('.hero .value')).trim(); console.log('inicio después de cancelar:', hero);
 must(!/100\.000/.test(hero), 'lo cancelado no suma en el inicio');
 // 2) Nota de crédito por el total: el saldo queda en 0 y no se puede acreditar de nuevo
 const d2 = await emitir(50000);
 await f.click('.tab[data-go=history]'); await f.click(`[data-open="${d2.id}"]`); await f.click('[data-mkdoc="5"]');
 for (let i = 0; i < 6 && await f.$('[data-wnext]'); i++) { const dis = await f.$eval('[data-wnext]', e => e.disabled); if (dis) { const m = await f.$('[data-pickmot], .opt-big button, [data-motivo]'); if (m) await m.click(); } await f.click('[data-wnext]').catch(() => {}); }
 if (await f.$('[data-wemit]')) { await f.click('[data-wemit]'); await f.evaluate(() => { const r = Math.random; Math.random = () => { Math.random = r; return 0.9; }; }); for (const k of '1234') await f.click(`.pin-keys [data-pk="${k}"]`); await f.click('[data-pok]'); await f.waitForSelector('.receipt'); }
 const nc = (await docs()).find(x => String(x.deType) === '5' && x.assocId === d2.id);
 console.log('nota de crédito:', nc ? nc.number + ' · ' + nc.total : 'no emitida'); must(nc && nc.status === 'ok', 'nota de crédito emitida');
 await f.click('.tab[data-go=history]'); await f.click(`[data-open="${d2.id}"]`);
 const ncBtn = await f.$('[data-mkdoc="5"]'); must(!ncBtn || await ncBtn.isDisabled() || (await f.textContent('#screen')).includes('Saldo'), 'sin saldo para otra nota de crédito');
 // 3) Inutilizar el próximo número: la numeración salta al siguiente libre
 const t3 = await tim();
 await f.click('.tab[data-go=settings]'); await abrirPanel(f); await f.click('[data-inutil]');
 const opt = await f.$$eval('#iuTipo option', x => x.map(o => o.value)); await f.selectOption('#iuTipo', opt.find(v => v.endsWith('|1')));
 await f.fill('#iuDesde', String(t3.next)); await f.fill('#iuHasta', String(t3.next + 1)); await f.fill('#iuMot', 'Salto de numeración de prueba'); await f.fill('#cfPin', '1234'); await f.click('.sheet [data-ok]'); await f.waitForTimeout(200);
 const t3b = await tim(); console.log('inutilizar:', t3.next, '→', t3b.next); must(t3b.next === t3.next + 2, 'el próximo número salta lo inutilizado');
 const d3 = await emitir(20000); must(d3.number.endsWith(String(t3.next + 2).padStart(7, '0')), 'el documento usa el número siguiente libre');
 // 4) Dar de baja el timbrado: no se puede emitir; cargar y activar otro: numeración desde 1 y los documentos viejos conservan su timbrado
 await f.click('.tab[data-go=settings]'); await abrirPanel(f);
 await f.click('[data-timbaja]'); await f.selectOption('#bMot', 'cambio'); await f.fill('#cfPin', '1234'); await f.click('.sheet [data-ok]'); await f.waitForTimeout(200);
 await f.click('.tab[data-go=home]'); must(await f.$eval('[data-go="new"].btn', e => e.disabled), 'sin timbrado activo no se emite');
 await f.click('.tab[data-go=settings]'); await abrirPanel(f);
 await f.click('[data-timadd]'); await f.fill('#tNum', '77778888'); await f.click('.sheet [data-ok]');
 await f.click('[data-timact]'); await f.fill('#cfPin', '1234'); await f.click('.sheet [data-ok]'); await f.waitForTimeout(200);
 const d4 = await emitir(30000); console.log('con el timbrado nuevo:', d4.number, d4.kude.timbrado.number);
 must(d4.kude.timbrado.number === '77778888' && /0000001$/.test(d4.number), 'timbrado nuevo, numeración desde 1');
 must((await docs()).find(x => x.id === d1.id).kude.timbrado.number === t0.number, 'los documentos viejos conservan su timbrado');
 // 5) Nota de pedido: facturada una vez; cargarla de nuevo no la vuelve a facturar
 const p = await ctx.newPage(); watch(p); await p.goto(BASE + '/pedidos/'); await p.fill('#aSeller', 'Vendedora Prueba'); await p.click('#aOk');
 await p.click('[data-go="new"]'); await p.click('[data-wmode="con"]'); await p.fill('#fRuc', '80098765-9'); await p.click('[data-wnext]');
 await p.click('[data-add]'); await p.fill('#iDesc', 'Resma'); await p.fill('#iPrice', '45000'); await p.click('#iSave'); await p.click('[data-wnext]'); await p.click('[data-wnext]'); await p.click('[data-savepedido]');
 await p.waitForSelector('[data-pdfshare]'); const code = await p.evaluate(() => FE.encodePedido(JSON.parse(localStorage.getItem('ped_pedidos'))[0]));
 await f.bringToFront(); await f.click('.tab[data-go=pedidos]'); await f.click('[data-paste]'); await f.fill('#pCode', code); await f.click('.sheet [data-ok]');
 await f.click('[data-invoiceped]'); for (let i = 0; i < 3 && await f.$('[data-wnext]'); i++) await f.click('[data-wnext]');
 await f.click('[data-wemit]'); await f.evaluate(() => { const r = Math.random; Math.random = () => { Math.random = r; return 0.9; }; }); for (const k of '1234') await f.click(`.pin-keys [data-pk="${k}"]`); await f.click('[data-pok]'); await f.waitForSelector('.receipt');
 await f.click('.tab[data-go=pedidos]'); await f.click('[data-paste]'); await f.fill('#pCode', code); await f.click('.sheet [data-ok]'); await f.waitForTimeout(150);
 const aviso = ((await f.textContent('#toast')) || '').trim(); console.log('nota cargada de nuevo:', aviso); must(/ya/.test(aviso), 'la nota facturada no se duplica');
 console.log('errores:', errs); await b.close(); if (errs.length) process.exit(1); })().catch(e => { console.error(e.message); process.exit(1); });
