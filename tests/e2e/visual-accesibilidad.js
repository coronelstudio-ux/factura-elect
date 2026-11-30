// Prueba de navegador (Playwright): pantallas en 5 anchos (320, 375, 768, 1024, 1440), en modo claro y oscuro, sin desborde
// horizontal; y accesibilidad básica: campos con etiqueta, botones con nombre, imágenes con texto alternativo, idioma de la página.
// Las capturas quedan en tests/e2e/out/visual. Se corre con: node tests/e2e/run.js visual
const { chromium } = require('playwright'); const S = process.argv[2]; const BASE = process.env.BASE || 'http://localhost:8765';
const fs = require('fs'), path = require('path');
const ANCHOS = [320, 375, 768, 1024, 1440], TEMAS = ['light', 'dark'];
(async () => { const b = await chromium.launch(); const errs = [];
 const dir = path.join(S, 'visual'); fs.mkdirSync(dir, { recursive: true });
 const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
 const watch = p => { p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text().slice(0, 160))); };
 // Preparación: datos de ejemplo, un administrador del estudio y una nota de pedido
 const f = await ctx.newPage(); watch(f);
 await f.goto(BASE + '/facturador/'); if (await f.$('#rucIn')) { await f.fill('#rucIn', '80012345-0'); await f.click('#rucOk'); await f.click('#rucConfirm'); } await f.fill('#pin1', '1234'); await f.fill('#pin2', '1234'); await f.click('#pinOk');
 const a = await ctx.newPage(); watch(a); await a.goto(BASE + '/admin/');
 await a.fill('#fmName', 'Admin Prueba'); await a.fill('#fmPin', '1111'); await a.fill('#fmPin2', '1111'); await a.click('#fmOk'); await a.waitForSelector('.lock', { state: 'detached', timeout: 10000 });
 const p = await ctx.newPage(); watch(p); await p.goto(BASE + '/pedidos/'); await p.fill('#aSeller', 'Vendedora Prueba'); await p.click('#aOk');
 // Pantallas a revisar: [página, nombre, cómo llegar]
 const PANTALLAS = [
   [f, 'fac-inicio', async () => f.click('.tab[data-go=home]')], [f, 'fac-documentos', async () => f.click('.tab[data-go=history]')],
   [f, 'fac-gestion', async () => { await f.click('.tab[data-go=settings]'); await f.click('.tim-panel > summary').catch(() => {}); }],
   [f, 'fac-emitir', async () => { await f.click('.tab[data-go=new]'); if (await f.$('[data-pickdoc="1"]')) await f.click('[data-pickdoc="1"]'); }],
   [a, 'adm-inicio', async () => a.click('.tab[data-go=panel]')], [a, 'adm-empresa', async () => { await a.click('.tab[data-go=empresas]'); await a.click('[data-openemp]'); }],
   [a, 'adm-cobros', async () => a.click('.tab[data-go=cobros]')], [a, 'adm-mas', async () => a.click('.tab[data-go=ajustes]')],
   [p, 'ped-notas', async () => p.click('.tab[data-go=list]')], [p, 'ped-nueva', async () => p.click('.tab[data-go=new]')], [p, 'ped-ajustes', async () => p.click('.tab[data-go=settings]')]
 ];
 let capturas = 0;
 for (const tema of TEMAS) {
   for (const pg of [f, a, p]) await pg.evaluate(t => { localStorage.setItem('fe_theme', t); document.documentElement.setAttribute('data-theme', t); }, tema);
   for (const ancho of ANCHOS) {
     for (const [pg, nombre, ir] of PANTALLAS) {
       await pg.setViewportSize({ width: ancho, height: 900 });
       if (await pg.$('[data-wexit]')) { await pg.click('[data-wexit]'); if (await pg.$('.sheet [data-ok]')) await pg.click('.sheet [data-ok]'); }
       await ir(); await pg.waitForTimeout(60);
       const w = await pg.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
       if (w[0] > w[1] + 1) errs.push(`Desborde horizontal en ${nombre} a ${ancho} px (${tema}): ${w[0]} > ${w[1]}`);
       if (ancho === 320 || ancho === 1024) { await pg.screenshot({ path: path.join(dir, `${nombre}-${ancho}-${tema}.png`) }); capturas++; }
     }
   }
 }
 // Accesibilidad básica en cada pantalla (modo claro, 375 px)
 let revisadas = 0;
 for (const pg of [f, a, p]) await pg.evaluate(() => { localStorage.setItem('fe_theme', 'light'); document.documentElement.setAttribute('data-theme', 'light'); });
 for (const [pg, nombre, ir] of PANTALLAS) {
   await pg.setViewportSize({ width: 375, height: 900 });
   if (await pg.$('[data-wexit]')) { await pg.click('[data-wexit]'); if (await pg.$('.sheet [data-ok]')) await pg.click('.sheet [data-ok]'); }
   await ir(); await pg.waitForTimeout(60); revisadas++;
   const r = await pg.evaluate(() => {
     const vis = e => !!(e.offsetWidth || e.offsetHeight || e.getClientRects().length) && getComputedStyle(e).visibility !== 'hidden';
     const nombreDe = e => (e.getAttribute('aria-label') || e.getAttribute('title') || e.textContent || (e.querySelector('img') && e.querySelector('img').alt) || '').trim();
     const campos = Array.from(document.querySelectorAll('input:not([type=hidden]):not([type=file]), select, textarea')).filter(vis).filter(e => {
       if (e.getAttribute('aria-label') || e.getAttribute('aria-labelledby')) return false;
       if (e.id && document.querySelector(`label[for="${e.id}"]`)) return false;
       if (e.closest('label')) return false;
       return true;
     }).map(e => e.id || e.name || e.outerHTML.slice(0, 60));
     const botones = Array.from(document.querySelectorAll('button, a[href], [role=button]')).filter(vis).filter(e => !nombreDe(e)).map(e => e.outerHTML.slice(0, 80));
     const imgs = Array.from(document.querySelectorAll('img')).filter(vis).filter(e => !e.hasAttribute('alt')).map(e => (e.src || '').slice(0, 40));
     return { lang: document.documentElement.lang, campos, botones, imgs };
   });
   if (r.lang !== 'es') errs.push(`Página sin idioma "es" en ${nombre}`);
   r.campos.forEach(c => errs.push(`Campo sin etiqueta en ${nombre}: ${c}`));
   r.botones.forEach(c => errs.push(`Botón sin nombre en ${nombre}: ${c}`));
   r.imgs.forEach(c => errs.push(`Imagen sin texto alternativo en ${nombre}: ${c}`));
 }
 console.log(`visual: ${PANTALLAS.length} pantallas × ${ANCHOS.length} anchos × ${TEMAS.length} temas sin desborde · ${capturas} capturas · accesibilidad revisada en ${revisadas} pantallas`);
 console.log('errores:', errs); await b.close(); if (errs.length) process.exit(1); })().catch(e => { console.error(e.message); process.exit(1); });
