// Corre todas las pruebas de navegador (Playwright) contra un servidor local propio.
// Uso: node tests/e2e/run.js            (todas)
//      node tests/e2e/run.js emision    (solo las que contienen "emision" en el nombre)
// Requiere Playwright con Chromium (npm install playwright && npx playwright install chromium).
// Las capturas quedan en tests/e2e/out (ignorada por git). Los datos de las pruebas son ficticios.
"use strict";
const http = require("http"), fs = require("fs"), path = require("path"), { spawnSync } = require("child_process");
const ROOT = path.join(__dirname, "..", ".."), OUT = path.join(__dirname, "out"), PORT = Number(process.env.E2E_PORT || 8765);
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json",
  ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon" };
const ORDER = ["ruc-ingreso", "iva-perfil", "emision", "notas-pedido", "timbrado-cajas", "solicitudes", "acceso-pin", "roles-facturacion", "roles-administracion", "boleta", "seguridad", "visual-accesibilidad", "recorridos"];

const server = http.createServer((req, res) => {
  let rel = decodeURIComponent(req.url.split("?")[0]); if (rel.endsWith("/")) rel += "index.html";
  const file = path.normalize(path.join(ROOT, rel));
  if (!file.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end("No encontrado"); return; }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-store" }); res.end(data);
  });
});

server.listen(PORT, () => {
  fs.mkdirSync(OUT, { recursive: true });
  const filter = process.argv[2] || "";
  const files = fs.readdirSync(__dirname).filter(f => f.endsWith(".js") && f !== "run.js").map(f => f.slice(0, -3))
    .sort((a, b) => (ORDER.indexOf(a) + 1 || 99) - (ORDER.indexOf(b) + 1 || 99)).filter(f => f.includes(filter));
  let ok = 0; const failed = [], retried = [];
  // Se corren de a una (en otro proceso) para que el servidor siga atendiendo
  // Una prueba que falla se reintenta una vez; si pasa al reintentar se informa como inestable (no se oculta)
  const runNext = (i, retry) => {
    if (i >= files.length) {
      console.log(`\n${ok} prueba(s) de navegador correctas, ${failed.length} con error${failed.length ? ": " + failed.join(", ") : ""}` +
        (retried.length ? `\nInestables (pasaron al reintentar): ${retried.join(", ")}` : ""));
      server.close(); process.exit(failed.length ? 1 : 0);
    }
    const name = files[i], t0 = Date.now();
    const child = require("child_process").spawn(process.execPath, [path.join(__dirname, name + ".js"), OUT], { env: Object.assign({}, process.env, { BASE: "http://localhost:" + PORT }) });
    let log = ""; child.stdout.on("data", d => log += d); child.stderr.on("data", d => log += d);
    const timer = setTimeout(() => { log += "\nTiempo agotado (180 s)"; child.kill(); }, 180000);
    child.on("close", code => {
      clearTimeout(timer);
      const secs = ((Date.now() - t0) / 1000).toFixed(0);
      if (code === 0) { ok++; if (retry) retried.push(name); console.log(`  ✓ ${name} (${secs} s)${retry ? " · al reintentar" : ""}`); }
      else if (!retry) { console.log(`  … ${name} falló (${secs} s), se reintenta una vez`); if (process.env.E2E_VERBOSE) console.log(log); runNext(i, true); return; }
      else { failed.push(name); console.log(`  ✗ ${name} (${secs} s)\n` + log.split("\n").filter(l => l.trim()).slice(-12).map(l => "      " + l.slice(0, 200)).join("\n")); }
      if (process.env.E2E_VERBOSE) console.log(log);
      runNext(i + 1);
    });
  };
  console.log(`Pruebas de navegador en http://localhost:${PORT} (${files.length})`);
  runNext(0);
});
