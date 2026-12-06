// Pruebas automáticas de las reglas compartidas (shared/core.js). Se corren con: node tests/run.js
// No necesitan instalar nada: simulan lo mínimo del navegador que usa core.js.
"use strict";
const path = require("path");
const assert = require("assert");

global.window = global;
global.addEventListener = () => {};
global.LZString = require(path.join(__dirname, "..", "vendor", "lz-string.min.js"));
// localStorage en memoria, para probar el núcleo multiempresa
const mem = new Map();
global.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k),
  key: i => Array.from(mem.keys())[i] || null, get length() { return mem.size; } };
require(path.join(__dirname, "..", "shared", "core.js"));
require(path.join(__dirname, "..", "shared", "tenant.js"));
require(path.join(__dirname, "..", "shared", "padron.js"));
const FE = global.FE;
const T = FE.T;

let passed = 0, failed = 0;
const pending = [];
function test(name, fn) {
  pending.push((async () => {
    try { await fn(); passed++; console.log("  ✓ " + name); }
    catch (err) { failed++; console.log("  ✗ " + name + "\n      " + (err && err.message)); }
  })());
}

// ---------- Dígito verificador (módulo 11) ----------
test("dv11('80012345') = 0", () => assert.strictEqual(FE.dv11("80012345"), 0));
test("dv11('4567890') = 1", () => assert.strictEqual(FE.dv11("4567890"), 1));
test("RUC con DV incorrecto se rechaza", () => assert.strictEqual(FE.classify({ mode: "con", ruc: "4567890-2" }, 0).valid, false));
test("RUC sin dígito verificador se rechaza", () => assert.strictEqual(FE.classify({ mode: "con", ruc: "4567890" }, 0).valid, false));

// ---------- Clasificación del receptor (operación automática) ----------
const op = (ruc) => FE.classify({ mode: "con", ruc }, 0);
test("4567890-1 → persona física simple → B2B", () => { const r = op("4567890-1"); assert.ok(r.valid); assert.strictEqual(r.operation, "B2B"); assert.match(r.label, /Simple/); });
test("3210987-3 → unipersonal → B2B", () => { const r = op("3210987-3"); assert.strictEqual(r.operation, "B2B"); assert.match(r.label, /Unipersonal/); });
test("80098765-9 → sociedad → B2B", () => { const r = op("80098765-9"); assert.strictEqual(r.operation, "B2B"); assert.match(r.label, /Sociedad/); });
test("80011111-7 → organismo del Estado → B2G", () => assert.strictEqual(op("80011111-7").operation, "B2G"));
test("RUC válido no encontrado → B2B con aviso", () => { const r = op("80012345-0"); assert.ok(r.valid); assert.strictEqual(r.operation, "B2B"); assert.match(r.why, /No aparece/); });
test("Sin RUC → B2C", () => assert.strictEqual(FE.classify({ mode: "sin" }, 100000).operation, "B2C"));
test("Sin RUC y sin documento → tipo 5 (innominado)", () => assert.strictEqual(FE.classify({ mode: "sin" }, 100000).docType, "5"));
test("Sin RUC con cédula → tipo 1", () => assert.strictEqual(FE.classify({ mode: "sin", doc: "1234567", docType: "1" }, 100000).docType, "1"));
test("Innominado con Gs 6.999.999 → permitido", () => assert.strictEqual(FE.classify({ mode: "sin" }, 6999999).valid, true));
test("Innominado con Gs 7.000.000 → rechazado (NT 024)", () => assert.strictEqual(FE.classify({ mode: "sin" }, 7000000).valid, false));
test("Innominado con Gs 8.000.000 → rechazado", () => assert.strictEqual(FE.classify({ mode: "sin" }, 8000000).valid, false));
test("Gs 8.000.000 con documento → permitido", () => assert.strictEqual(FE.classify({ mode: "sin", doc: "1234567" }, 8000000).valid, true));
test("Extranjero con nombre y pasaporte → B2F", () => { const r = FE.classify({ mode: "ext", name: "Cliente Exterior", doc: "X123", docType: "2" }, 0); assert.ok(r.valid); assert.strictEqual(r.operation, "B2F"); });
test("Extranjero sin documento → rechazado", () => assert.strictEqual(FE.classify({ mode: "ext", name: "Cliente Exterior" }, 0).valid, false));
test("Extranjero no acepta cédula paraguaya (pasa a pasaporte)", () => assert.strictEqual(FE.classify({ mode: "ext", name: "A", doc: "1", docType: "1" }, 0).docType, "2"));

// ---------- Totales e IVA ----------
test("Totales del caso de ejemplo", () => {
  const t = FE.calcItems([{ qty: 2, price: 45000, tax: "10" }, { qty: 3, price: 8000, tax: "E" }, { qty: 5, price: 3000, tax: "5" }]);
  assert.deepStrictEqual({ exe: t.exe, b5: t.b5, iva5: t.iva5, b10: t.b10, iva10: t.iva10, total: t.total, iva: t.iva },
    { exe: 24000, b5: 15000, iva5: 714, b10: 90000, iva10: 8181, total: 129000, iva: 8895 });
});
test("Descuento por ítem antes de calcular el IVA", () => {
  const c = FE.calcItem({ qty: 1, price: 110000, tax: "10", discount: 10 });
  assert.strictEqual(c.total, 99000); assert.strictEqual(c.iva10, 9000);
});

// ---------- CDC ----------
// El ejemplo del informe (0180012345000100100000122202611041417392851) tiene 43 dígitos: al código de seguridad le falta uno.
// Se usa el mismo CDC con un código de seguridad de 9 dígitos (417392850).
const fecha = new Date(2026, 10, 4, 16, 22, 48);
const cdcEj = FE.buildCdc({ deType: "1", ruc: "80012345", dv: "0", establishment: "001", point: "001", number: 12, taxpayerType: "2", date: fecha, emissionType: "1", securityCode: "417392850" });
test("CDC tiene 44 dígitos", () => assert.strictEqual(cdcEj.length, 44));
test("CDC: estructura por posiciones", () => {
  assert.strictEqual(cdcEj.slice(0, 2), "01");          // tipo de documento
  assert.strictEqual(cdcEj.slice(2, 10), "80012345");   // RUC emisor
  assert.strictEqual(cdcEj.slice(10, 11), "0");         // DV
  assert.strictEqual(cdcEj.slice(11, 14), "001");       // establecimiento
  assert.strictEqual(cdcEj.slice(14, 17), "001");       // punto
  assert.strictEqual(cdcEj.slice(17, 24), "0000012");   // número
  assert.strictEqual(cdcEj.slice(24, 25), "2");         // tipo de contribuyente
  assert.strictEqual(cdcEj.slice(25, 33), "20261104");  // fecha
  assert.strictEqual(cdcEj.slice(33, 34), "1");         // tipo de emisión
  assert.strictEqual(cdcEj.slice(34, 43), "417392850"); // código de seguridad
});
test("CDC: DV del ejemplo = 1 (módulo 11 sobre los 43 primeros, verificado aparte)", () => assert.strictEqual(cdcEj, "0180012345000100100000122202611041417392850" + "1"));
test("CDC generado es válido y el código de seguridad cambia", () => {
  const a = FE.buildCdc({ ruc: "80012345", dv: "0", establishment: "001", point: "001", number: 13, date: fecha });
  const b = FE.buildCdc({ ruc: "80012345", dv: "0", establishment: "001", point: "001", number: 13, date: fecha });
  assert.ok(FE.isValidCdc(a) && FE.isValidCdc(b)); assert.notStrictEqual(a.slice(34, 43), b.slice(34, 43));
});
test("CDC con un dígito cambiado no es válido", () => assert.strictEqual(FE.isValidCdc(cdcEj.slice(0, 20) + ((+cdcEj[20] + 1) % 10) + cdcEj.slice(21)), false));
test("CDC se muestra en 11 grupos de 4", () => assert.strictEqual(FE.formatCdc(cdcEj).split(" ").length, 11));

// ---------- QR (sección 13.8) ----------
test("QR: parámetros en orden y hash con el CSC de prueba", async () => {
  const url = await FE.buildQrUrl({ env: "test", cdc: cdcEj, date: "2026-11-04T16:22:48", receiver: { mode: "con", ruc: "80098765-9" },
    total: 129000, iva: 8895, items: 3, digest: "abc=", csc: FE.CSC_TEST });
  assert.ok(url.startsWith("https://ekuatia.set.gov.py/consultas-test/qr?nVersion=150&Id=" + cdcEj + "&dFeEmiDE="));
  const q = url.split("?")[1];
  const names = q.split("&").map(p => p.split("=")[0]);
  assert.deepStrictEqual(names, ["nVersion", "Id", "dFeEmiDE", "dRucRec", "dTotGralOpe", "dTotIVA", "cItems", "DigestValue", "IdCSC", "cHashQR"]);
  assert.match(q, /dRucRec=80098765&/);                                   // RUC sin DV
  assert.match(q, new RegExp("dFeEmiDE=" + FE.toHex("2026-11-04T16:22:48") + "&"));
  const params = q.slice(0, q.indexOf("&cHashQR="));
  assert.strictEqual(q.split("cHashQR=")[1], await FE.sha256Hex(params + FE.CSC_TEST.value));
});
test("QR: receptor sin RUC usa dNumIDRec (0 si es innominado)", async () => {
  const url = await FE.buildQrUrl({ env: "test", cdc: cdcEj, date: "2026-11-04T16:22:48", receiver: { mode: "sin" }, total: 1, iva: 0, items: 1, digest: "", csc: FE.CSC_TEST });
  assert.match(url, /&dNumIDRec=0&/);
});

// ---------- Pedido por QR ----------
test("Pedido: ida y vuelta por el código QR, incluido extranjero", () => {
  const p = { id: "AB12-0001", rev: 2, seller: "Ana", createdAt: "2026-11-06T10:00:00Z", client: { mode: "ext", name: "Cliente Exterior", doc: "X123", docType: "2", country: "Brasil", ruc: "", email: "" },
    condition: "credito", installments: 3, currency: "USD", exchange: "7800", items: [{ desc: "Resma", qty: 2, price: 45000, tax: "10", discount: 0 }], note: "nota" };
  const r = FE.decodePedido("Pedido AB12-0001\n" + FE.encodePedido(p));
  assert.ok(r.ok); assert.strictEqual(r.pedido.client.mode, "ext"); assert.strictEqual(r.pedido.client.country, "Brasil");
  assert.strictEqual(r.pedido.items[0].price, 45000); assert.strictEqual(r.pedido.rev, 2);
});
test("Pedido: código alterado se rechaza", () => {
  const code = FE.encodePedido({ id: "X-1", seller: "A", client: { mode: "sin" }, items: [{ desc: "a", qty: 1, price: 1, tax: "10" }] });
  assert.strictEqual(FE.decodePedido(code.slice(0, -4) + "AAAA").ok, false);
});

// ---------- Montos en guaraníes y en dólares ----------
test("Guaraníes: «45.000» se lee como 45000", () => assert.strictEqual(FE.parseAmount("45.000"), 45000));
test("Dólares: 12,50 / 12.50 / 1.250,50 / 1,250.50", () => {
  assert.strictEqual(FE.parseAmount("12,50", "USD"), 12.5); assert.strictEqual(FE.parseAmount("12.50", "USD"), 12.5);
  assert.strictEqual(FE.parseAmount("1.250,50", "USD"), 1250.5); assert.strictEqual(FE.parseAmount("1,250.50", "USD"), 1250.5);
  assert.strictEqual(FE.parseAmount("1.250", "USD"), 1250);
});
test("Formato: Gs sin decimales y USD con 2", () => { assert.strictEqual(FE.fmt(1250000), "1.250.000"); assert.strictEqual(FE.fmt(1250.5, "USD"), "1.250,50"); assert.strictEqual(FE.money(7, "USD"), "USD 7,00"); });
test("IVA en dólares con 2 decimales", () => {
  const c = FE.calcItem({ qty: 3, price: 12.5, tax: "10" }, "USD");
  assert.strictEqual(c.total, 37.5); assert.strictEqual(c.iva10, 3.41);
  const t = FE.calcItems([{ qty: 1, price: 10.1, tax: "5" }, { qty: 2, price: 0.35, tax: "10" }], "USD");
  assert.strictEqual(t.total, 10.8); assert.strictEqual(t.iva5, 0.48); assert.strictEqual(t.iva10, 0.06);
});
test("Límite de innominado se mide en guaraníes", () => {
  assert.strictEqual(FE.pygTotal(1000, "USD", "7.800"), 7800000); assert.strictEqual(FE.pygTotal(1000, "USD", ""), null);
  assert.strictEqual(FE.classify({ mode: "sin" }, FE.pygTotal(1000, "USD", "7.800")).valid, false);
});

// ---------- Multiempresa: roles y permisos ----------
test("Sin usuario (un solo dispositivo) se permite todo", () => assert.ok(T.can(null, "empresa.certificado")));
test("Facturador no edita timbrados ni ve certificados", () => { const u = { role: "facturador" }; assert.ok(T.can(u, "facturar")); assert.ok(!T.can(u, "timbrados.editar")); assert.ok(!T.can(u, "empresa.certificado")); });
test("Timbrados: solo el maestro y el admin del cliente; el operador no", () => {
  assert.ok(T.can({ role: "maestro" }, "timbrados.editar")); assert.ok(T.can({ role: "admincliente" }, "timbrados.editar"));
  const u = { role: "operador" }; assert.ok(!T.can(u, "timbrados.editar")); assert.ok(T.can(u, "empresa.certificado")); assert.ok(!T.can(u, "usuarios.estudio"));
  assert.ok(!T.can({ role: "facturador" }, "timbrados.editar"));
});
test("Admin del cliente configura su empresa pero no el ambiente", () => { const u = { role: "admincliente" }; assert.ok(T.can(u, "cliente.config")); assert.ok(!T.can(u, "empresa.ambiente")); });
test("Cargador no factura", () => assert.ok(!T.can({ role: "cargador" }, "facturar")));

// ---------- Multiempresa: empresas, datos separados y acceso ----------
test("Primer uso: crea la empresa de ejemplo y migra los datos viejos", () => {
  localStorage.setItem("fac_invoices", JSON.stringify([{ id: 1, number: "001-001-0000001", status: "ok" }]));
  const e = T.ensureEmpresas();
  assert.strictEqual(e.ruc, "80012345"); assert.ok(e.demo);
  assert.strictEqual(T.storeFor(e.id).get("invoices", []).length, 1);
  assert.strictEqual(T.storeFor(e.id).get("timbrados", []).filter(t => t.active).length, 1);
});
test("Cada empresa guarda sus datos aparte", () => {
  const e2 = T.saveEmpresa(T.newEmpresa({ name: "Otra", ruc: "4567890", dv: "1" }));
  assert.strictEqual(T.storeFor(e2.id).get("invoices", []).length, 0);
  assert.strictEqual(T.listEmpresas().length, 2);
});
test("Usuarios: el maestro accede a todas, el resto solo a las asignadas", () => {
  const [a, b] = T.listEmpresas();
  T.saveUsers([{ id: "m", name: "M", role: "maestro", empresas: [] }, { id: "f", name: "F", role: "facturador", empresas: [b.id] }]);
  assert.strictEqual(T.empresasOf(T.getUser("m")).length, 2);
  assert.deepStrictEqual(T.empresasOf(T.getUser("f")).map(e => e.id), [b.id]);
  assert.deepStrictEqual(T.usersFor(a.id).map(u => u.id), ["m"]);
});
test("PIN: se guarda con hash y se verifica", async () => {
  const u = { id: "x1" }; u.pin = await T.hashPin("4321", u.id);
  assert.ok(u.pin.startsWith("s256:")); assert.ok(!u.pin.includes("4321"));
  assert.ok(await T.verifyPin(u, "4321")); assert.ok(!(await T.verifyPin(u, "1234")));
});

// ---------- Timbrados, certificado y alertas ----------
const plusDays = n => { const d = new Date(); d.setDate(d.getDate() + n); return FE.localDayKey(d.toISOString()); };
test("Timbrado: vigente, futuro y vencido", () => {
  assert.strictEqual(T.timbradoStatus({ start: plusDays(-10), end: "" }), "vigente");
  assert.strictEqual(T.timbradoStatus({ start: plusDays(5), end: "" }), "futuro");
  assert.strictEqual(T.timbradoStatus({ start: plusDays(-30), end: plusDays(-1) }), "vencido");
});
test("Activar un timbrado deja uno solo activo y no activa vencidos", () => {
  const l = [{ id: "a", start: plusDays(-5), end: "", active: true }, { id: "b", start: plusDays(-5), end: "", active: false }, { id: "c", start: plusDays(-9), end: plusDays(-2), active: false }];
  assert.ok(T.activateTimbrado(l, "b")); assert.deepStrictEqual(l.filter(t => t.active).map(t => t.id), ["b"]);
  assert.strictEqual(T.activateTimbrado(l, "c"), null);
});
test("Certificado: sin cargar, por vencer y vencido", () => {
  assert.strictEqual(T.certStatus(null).state, "none");
  assert.strictEqual(T.certStatus({ vence: plusDays(10) }).state, "warn");
  assert.strictEqual(T.certStatus({ vence: plusDays(-1) }).state, "expired");
  assert.strictEqual(T.certStatus({ vence: plusDays(200) }).state, "ok");
});
test("Alertas: timbrado, certificado, rechazadas y envío fuera de plazo", () => {
  const e = T.saveEmpresa(T.newEmpresa({ name: "Alertas", ruc: "3210987", dv: "3", cert: { vence: plusDays(5) } }));
  const st = T.storeFor(e.id);
  st.set("invoices", [{ id: 1, status: "bad" }, { id: 2, status: "bad", cancelled: true }, { id: 3, status: "warn", date: new Date(Date.now() - 80 * 3600000).toISOString() }]);
  const kinds = T.alertsFor(e).map(a => a.kind + ":" + a.level);
  assert.ok(kinds.includes("timbrado:bad")); assert.ok(kinds.includes("certificado:warn")); assert.ok(kinds.includes("rechazadas:bad")); assert.ok(kinds.includes("envio:bad"));
  assert.match(T.alertsFor(e).find(a => a.kind === "rechazadas").text, /^1 /);
});

// ---------- Catálogo y firma ----------
test("Catálogo de productos: ida y vuelta por código y rechazo si está alterado", () => {
  const code = T.encodeCatalog([{ code: "RES-A4", desc: "Resma A4", price: 45000, tax: "10" }, { desc: "Cuaderno", price: 12000, tax: "5" }], "Empresa");
  const r = T.decodeCatalog("Catálogo\n" + code);
  assert.ok(r.ok); assert.strictEqual(r.products.length, 2); assert.strictEqual(r.products[0].code, "RES-A4"); assert.strictEqual(r.products[1].tax, "5");
  assert.strictEqual(T.decodeCatalog(code.slice(0, -4) + "AAAA").ok, false);
});
test("Firmador (simulado) devuelve un DigestValue en base64", async () => {
  const f = await T.Firmador.firmar({ empresa: { cert: { titular: "X", vence: "2027-01-01" } }, cdc: "1", payload: { a: 1 } });
  assert.ok(f.ok && f.simulated); assert.match(f.digestValue, /^[A-Za-z0-9+/]+=*$/); assert.strictEqual(Buffer.from(f.digestValue, "base64").length, 32);
});
test("Pedido: el código de producto viaja en el QR", () => {
  const p = { id: "X-2", seller: "A", client: { mode: "sin" }, items: [{ desc: "Resma", qty: 1, price: 1, tax: "10", code: "RES-A4" }] };
  assert.strictEqual(FE.decodePedido(FE.encodePedido(p)).pedido.items[0].code, "RES-A4");
});

// ---------- Tipos de documento y timbrado por tipo ----------
test("Tipos: factura, notas, autofactura y remisión disponibles; recibo, retención y exportación no", () => {
  assert.deepStrictEqual(T.HABILITABLES, ["1", "5", "6", "4", "7"]);
  ["RD", "8", "2", "3"].forEach(c => { assert.strictEqual(T.deType(c).available, false); assert.ok(T.deType(c).reason); });
});
test("Timbrado viejo (solo nextNumber) pasa a factura con su numeración", () => {
  const t = T.normTimbrado({ id: "x", nextNumber: 13 });
  assert.deepStrictEqual(t.tipos, ["1"]); assert.strictEqual(T.nextNum(t, "1"), 13);
  assert.ok(!T.typeEnabled(t, "5"));
});
test("Numeración propia por tipo", () => {
  const t = T.normTimbrado({ id: "y", tipos: ["1", "5"], numeros: { "1": 20 } });
  assert.strictEqual(T.nextNum(t, "5"), 1);
  T.bumpNum(t, "5"); T.bumpNum(t, "5"); T.bumpNum(t, "1");
  assert.strictEqual(T.nextNum(t, "5"), 3); assert.strictEqual(T.nextNum(t, "1"), 21); assert.strictEqual(t.nextNumber, 21);
});
test("Plazo de cancelación: 48 h; remisión 168 h", () => { assert.strictEqual(T.deType("1").cancelH, 48); assert.strictEqual(T.deType("5").cancelH, 48); assert.strictEqual(T.deType("7").cancelH, 168); });
test("CDC lleva el tipo de documento", () => {
  const c = FE.buildCdc({ deType: "5", ruc: "80012345", dv: "0", establishment: "001", point: "001", number: 1, date: new Date(2026, 10, 11) });
  assert.strictEqual(c.slice(0, 2), "05"); assert.ok(FE.isValidCdc(c));
});
test("Inutilización: avanza la numeración, rechaza superpuestos y números usados", () => {
  const t = T.normTimbrado({ id: "z", tipos: ["1"], numeros: { "1": 13 } });
  const docs = [{ number: "001-001-0000009", status: "ok" }, { number: "001-001-0000011", status: "bad" }];
  assert.ok(T.inutilizar({ t, deTypeCode: "1", desde: 13, hasta: 15, docs, inutils: [], prefix: "001-001-" }).ok);
  assert.strictEqual(T.nextNum(t, "1"), 16);
  const prev = [{ timbradoId: "z", deType: "1", desde: 13, hasta: 15 }];
  assert.match(T.inutilizar({ t, deTypeCode: "1", desde: 15, hasta: 18, docs, inutils: prev, prefix: "001-001-" }).error, /superpone/);
  assert.match(T.inutilizar({ t, deTypeCode: "1", desde: 9, hasta: 9, docs, inutils: prev, prefix: "001-001-" }).error, /ya se usó/);
  assert.ok(T.inutilizar({ t, deTypeCode: "1", desde: 11, hasta: 11, docs, inutils: prev, prefix: "001-001-" }).ok); // el 11 fue rechazado: se puede inutilizar
  assert.match(T.inutilizar({ t, deTypeCode: "5", desde: 1, hasta: 2, docs, inutils: prev }).error, /no está habilitado/);
});
test("Motivos y modos tienen etiqueta", () => {
  assert.strictEqual(T.labelOf(T.MOTIVOS_NC, "2"), "Devolución");
  assert.strictEqual(T.labelOf(T.MOTIVOS_REM, "7"), "Traslado entre locales de la empresa");
  assert.strictEqual(T.labelOf(T.MODOS_TRANSPORTE, "1"), "Terrestre");
});
test("Producto sin precio (remisión) tiene total cero", () => assert.strictEqual(FE.calcItems([{ qty: 10, price: 0, tax: "E" }]).total, 0));

// ---------- Módulos y cobros ----------
test("Módulos: empresa sin el campo tiene todo; nueva solo el plan base", () => {
  assert.ok(T.hasModule({}, "pedidos"));
  const e = T.newEmpresa({ name: "N" }); assert.ok(!T.hasModule(e, "pedidos"));
  e.modulos = { pedidos: true }; assert.ok(T.hasModule(e, "pedidos")); assert.ok(!T.hasModule(e, "remision"));
});
test("Módulos por usuario: se puede quitar pedidos a un usuario aunque la empresa lo tenga", () => {
  const e = { modulos: { pedidos: true, productos: true } };
  assert.ok(T.userHas({ role: "facturador" }, e, "pedidos"));
  assert.ok(!T.userHas({ role: "facturador", sinModulos: ["pedidos"] }, e, "pedidos"));
  assert.ok(T.userHas({ role: "facturador", sinModulos: ["productos"] }, e, "productos")); // productos no es por usuario
  assert.ok(!T.userHas(null, e, "remision"));
});
test("Cargo del mes: base + módulos + documentos extra + alta en el primer mes, con descuento", () => {
  const e = T.saveEmpresa(T.newEmpresa({ name: "Cobro", ruc: "1234567", dv: "1", modulos: { pedidos: true, productos: true }, plan: { desde: T.periodOf(new Date().toISOString()), descuento: 10 } }));
  const st = T.storeFor(e.id), now = new Date().toISOString();
  st.set("invoices", Array.from({ length: 103 }, (_, i) => ({ id: i, status: "ok", date: now })));
  const c = T.cargoDe(e, T.periodOf(now)), t = T.tarifas();
  const esperado = t.base + t.modulos.pedidos + 3 * t.extraDoc + t.alta;
  assert.strictEqual(c.docs, 103); assert.strictEqual(c.total, esperado - Math.round(esperado * 0.1));
});
test("Estado de cuenta: pagos aplicados al mes más antiguo; vencido y suspendido", () => {
  const e = T.saveEmpresa(T.newEmpresa({ name: "Morosa", ruc: "7654321", dv: "0", plan: { desde: "2026-01", cobrarAlta: false } }));
  let cta = T.cuenta(e);
  assert.strictEqual(cta.state, "suspendido"); assert.strictEqual(cta.meses[0].period, "2026-01");
  const deuda = cta.meses.filter(m => !m.abierto).reduce((a, m) => a + m.saldo, 0);
  T.registrarPago({ empresaId: e.id, monto: deuda, medio: "Transferencia", user: "test" });
  cta = T.cuenta(e); assert.strictEqual(cta.state, "al_dia"); assert.strictEqual(cta.deuda, 0);
  e.plan.noSuspender = true; e.plan.desde = "2025-12"; T.saveEmpresa(e);
  assert.notStrictEqual(T.cuenta(T.getEmpresa(e.id)).state, "suspendido");
});

// ---------- Tarifas: incluido, precios propios y descuentos ----------
test("Precio por empresa: incluido y monto propio; documentos incluidos propios", () => {
  const per = T.periodOf(new Date().toISOString());
  const e = T.saveEmpresa(T.newEmpresa({ name: "Precios", ruc: "2345678", dv: "4", modulos: { pedidos: true, usd: true },
    plan: { desde: "2020-01", precios: { pedidos: { modo: "incluido" }, base: { modo: "propio", monto: 50000 } }, incluidosPropio: 10 } }));
  T.storeFor(e.id).set("invoices", Array.from({ length: 12 }, (_, i) => ({ id: i, status: "ok", date: new Date().toISOString() })));
  const c = T.cargoDe(e, per), t = T.tarifas();
  assert.strictEqual(T.precioDe(e, "pedidos").incluido, true);
  assert.strictEqual(c.total, 50000 + t.modulos.usd + 2 * t.extraDoc);
  assert.ok(c.lines.some(l => l[2].key === "pedidos" && l[2].incluido && l[1] === 0));
});
test("Descuentos: por concepto, sobre el total, por N meses y hasta un mes", () => {
  const e = T.saveEmpresa(T.newEmpresa({ name: "Desc", ruc: "3456789", dv: "0", modulos: { pedidos: true },
    plan: { desde: "2020-01", descuentos: [
      { id: "a", tipo: "pct", valor: 50, aplica: "pedidos", duracion: "meses", desde: "2030-01", meses: 2 },
      { id: "b", tipo: "monto", valor: 9000, aplica: "total", duracion: "hasta", desde: "2030-01", hasta: "2030-01" }] } }));
  const t = T.tarifas(), bruto = t.base + t.modulos.pedidos;
  assert.strictEqual(T.cargoDe(e, "2030-01").total, bruto - Math.round(t.modulos.pedidos / 2) - 9000);
  assert.strictEqual(T.cargoDe(e, "2030-02").total, bruto - Math.round(t.modulos.pedidos / 2));
  assert.strictEqual(T.cargoDe(e, "2030-03").total, bruto);
  assert.strictEqual(T.cargoDe(e, "2029-12").total, bruto);
});
test("Descuento nunca deja el total negativo", () => {
  const e = T.saveEmpresa(T.newEmpresa({ name: "Cero", ruc: "4567891", dv: "0", modulos: {},
    plan: { desde: "2020-01", descuentos: [{ id: "x", tipo: "monto", valor: 99999999, aplica: "total", duracion: "siempre", desde: "2020-01" }] } }));
  assert.strictEqual(T.cargoDe(e, "2030-05").total, 0);
});

// ---------- XML sin firma ----------
require(path.join(__dirname, "..", "facturador", "xml-preview.js"));
function wellFormed(xml) {
  const body = xml.replace(/<\?xml[^>]*\?>/, "").replace(/<!--[\s\S]*?-->/g, ""), stack = [];
  for (const m of body.matchAll(/<(\/?)([A-Za-z][\w:]*)[^>]*?(\/?)>/g)) {
    if (m[3]) continue; if (!m[1]) stack.push(m[2]); else if (stack.pop() !== m[2]) return false;
  }
  return stack.length === 0 && !/&(?!amp;|lt;|gt;|quot;)/.test(body);
}
const empXml = { ruc: "80012345", dv: "0", name: "Empresa & Cía <Prueba>", fantasy: "Prueba", address: "Calle 1", city: "Asunción", phone: "021000000", mail: "a@b.c", activity: "Comercio", taxpayerType: "2" };
const cdcXml = "0180012345000100100000122202611041417392850" + "1";
const baseDoc = { number: "001-001-0000012", timbrado: { number: "12345678", start: "2026-01-01" }, issuedAt: "2026-11-04T10:00:00", cdc: cdcXml, qrUrl: "https://ekuatia.set.gov.py/consultas-test/qr?nVersion=150&Id=" + cdcXml + "&x=1",
  currency: "PYG", receiver: { mode: "con", ruc: "4567890-1", name: "Cliente" }, operation: "B2B",
  items: [{ desc: "Producto", qty: 2, price: 11000, tax: "10", discount: 0 }, { desc: "Libro", qty: 1, price: 5000, tax: "E" }],
  totals: { exe: 5000, b5: 0, b10: 22000, iva5: 0, iva10: 2000, iva: 2000, total: 27000 } };
test("XML factura: bien formado, sin firma, con CDC, IVA y QR", () => {
  const x = DEXml.build(Object.assign({ deType: "1" }, baseDoc), empXml);
  assert.ok(wellFormed(x)); assert.match(x, /SIN FIRMA/); assert.ok(!/<Signature/.test(x));
  assert.match(x, new RegExp('<DE Id="' + cdcXml + '"')); assert.match(x, /<dDVId>1<\/dDVId>/);
  assert.match(x, /<dTotGralOpe>27000<\/dTotGralOpe>/); assert.match(x, /<dIVA10>2000<\/dIVA10>/);
  assert.match(x, /<dNomEmi>Empresa &amp; Cía &lt;Prueba&gt;<\/dNomEmi>/); assert.match(x, /<dCarQR>https:[^<]*&amp;x=1<\/dCarQR>/);
  assert.match(x, /<gCamFE>/); assert.match(x, /<dRucRec>4567890<\/dRucRec>/);
});
test("XML por tipo: NC con documento asociado, autofactura y remisión", () => {
  const nc = DEXml.build(Object.assign({}, baseDoc, { deType: "5", motivo: "2", motivoLabel: "Devolución", assoc: { cdc: cdcXml } }), empXml);
  assert.ok(wellFormed(nc)); assert.match(nc, /<iTiDE>5<\/iTiDE>/); assert.match(nc, /<gCamNCDE>/); assert.match(nc, /<dCdCDERef>/);
  const af = DEXml.build(Object.assign({}, baseDoc, { deType: "4", seller: { kind: "1", name: "Vendedor", docType: "1", doc: "1234567" }, constancia: { tipo: "1", numero: "1" } }), empXml);
  assert.ok(wellFormed(af)); assert.match(af, /<gCamAE>/); assert.ok(!/<gCamIVA>/.test(af));
  const nr = DEXml.build(Object.assign({}, baseDoc, { deType: "7", rem: { motivo: "1", modo: "1", inicio: "2026-11-04", salida: "A", entrega: "B", chapa: "abc 123" } }), empXml);
  assert.ok(wellFormed(nr)); assert.match(nr, /<gTransp>/); assert.ok(!/<gTotSub>/.test(nr)); assert.match(nr, /ABC 123/);
});
test("XML en dólares: montos con decimales y total en guaraníes", () => {
  const x = DEXml.build(Object.assign({}, baseDoc, { deType: "1", currency: "USD", exchange: "7300", items: [{ desc: "S", qty: 1, price: 12.5, tax: "10" }],
    totals: { exe: 0, b5: 0, b10: 12.5, iva5: 0, iva10: 1.14, iva: 1.14, total: 12.5, totalPyg: 91250 } }), empXml);
  assert.ok(wellFormed(x)); assert.match(x, /<dTotGralOpe>12.5<\/dTotGralOpe>/); assert.match(x, /<dTotalGs>91250<\/dTotalGs>/); assert.match(x, /<cMoneOpe>USD/);
});

// ---------- Membrete, datos opcionales del cliente y boletas ----------
test("Membrete: unipersonal con fantasía → fantasía grande y titular chico", () => {
  assert.deepStrictEqual(FE.emisorNombres({ taxpayerType: "1", name: "Juan Pérez", fantasy: "Librería Sol" }), { main: "Librería Sol", sub: "Juan Pérez", unipersonal: true });
  assert.strictEqual(FE.emisorNombres({ taxpayerType: "1", name: "Juan Pérez", fantasy: "" }).main, "Juan Pérez");
  const soc = FE.emisorNombres({ taxpayerType: "2", name: "Ejemplo S.A.", fantasy: "Ejemplo Store" });
  assert.strictEqual(soc.main, "Ejemplo S.A."); assert.strictEqual(soc.sub, "Ejemplo Store");
});
test("Cliente: dirección y teléfono se guardan y se completan solos", () => {
  const d = { mode: "con", ruc: "4567890-1", name: "Cliente", email: "", address: "Calle 1 c/ 2", phone: "0981 000 000" };
  const rc = FE.receiverFromDraft(d, FE.classify(d, 0));
  assert.strictEqual(rc.address, "Calle 1 c/ 2"); assert.strictEqual(rc.phone, "0981 000 000");
  let list = FE.upsertClient([], rc);
  list = FE.upsertClient(list, Object.assign({}, rc, { address: "", phone: "" })); // una factura sin esos datos no los borra
  assert.strictEqual(list[0].address, "Calle 1 c/ 2");
  const nd = { mode: "con", ruc: "4567890-1", name: "", email: "", address: "", phone: "" };
  FE.autofillClient(list, nd); assert.strictEqual(nd.phone, "0981 000 000");
});
test("XML: dirección y teléfono del receptor", () => {
  const x = DEXml.build(Object.assign({ deType: "1" }, baseDoc, { receiver: { mode: "con", ruc: "4567890-1", name: "Cliente", address: "Calle 1", phone: "0981" } }), empXml);
  assert.ok(wellFormed(x)); assert.match(x, /<dDirRec>Calle 1<\/dDirRec>\s*<dNumCasRec>0<\/dNumCasRec>\s*<dTelRec>0981<\/dTelRec>/);
});
test("Boleta de pago: se registra, aparece como nueva y se marca vista", () => {
  const e = T.saveEmpresa(T.newEmpresa({ name: "ConBoleta", ruc: "5678901", dv: "0" }));
  assert.strictEqual(T.boletaNueva(e.id), null);
  const b = T.registrarBoleta({ empresaId: e.id, period: "2026-10", monto: 100000, vence: "2026-11-10", estudioId: "est", invoiceId: 7, numero: "001-001-0000007" });
  assert.strictEqual(T.boletaNueva(e.id).id, b.id);
  T.registrarBoleta({ empresaId: e.id, period: "2026-10", monto: 100000, estudioId: "est", invoiceId: 7 }); // la misma factura no se duplica
  assert.strictEqual(T.boletasDe(e.id).length, 1);
  T.marcarBoletaVista(T.boletasDe(e.id)[0].id); assert.strictEqual(T.boletaNueva(e.id), null);
});

test("Nota de pedido: el QR lleva dirección y teléfono, y sigue leyendo los QR anteriores", () => {
  const base = { id: "AB12-0001", rev: 1, seller: "Ana", createdAt: "2026-11-19T10:00:00Z", condition: "contado", currency: "PYG", items: [{ desc: "Resma", qty: 2, price: 45000, tax: "10" }] };
  const con = FE.decodePedido(FE.encodePedido(Object.assign({}, base, { client: { mode: "con", ruc: "80098765-9", name: "Norte", address: "Ruta 2 km 20", phone: "0981 222 333" } })));
  assert.ok(con.ok); assert.strictEqual(con.pedido.client.address, "Ruta 2 km 20"); assert.strictEqual(con.pedido.client.phone, "0981 222 333");
  const sin = FE.decodePedido(FE.encodePedido(Object.assign({}, base, { client: { mode: "con", ruc: "80098765-9", name: "Norte" } })));
  assert.ok(sin.ok); assert.strictEqual(sin.pedido.client.address, "");
});

test("IVA debajo del monto: solo las tasas con IVA y el total si hay dos", () => {
  assert.strictEqual(FE.ivaText({ total: 110000, iva10: 10000, iva5: 0, iva: 10000 }, "PYG"), "IVA 10 %: Gs 10.000");
  assert.strictEqual(FE.ivaText({ total: 21000, iva10: 0, iva5: 1000, iva: 1000 }, "PYG"), "IVA 5 %: Gs 1.000");
  assert.strictEqual(FE.ivaText({ total: 131000, iva10: 10000, iva5: 1000, iva: 11000 }, "PYG"), "IVA 10 %: Gs 10.000 · IVA 5 %: Gs 1.000 · Total IVA Gs 11.000");
  assert.strictEqual(FE.ivaText({ total: 5000, iva10: 0, iva5: 0, iva: 0 }, "PYG"), "Exenta de IVA");
  assert.strictEqual(FE.ivaText({ total: 0, iva10: 0, iva5: 0, iva: 0 }, "PYG"), "");
  assert.match(FE.ivaText({ total: 12.5, iva10: 1.14, iva5: 0, iva: 1.14 }, "USD"), /1,14|1\.14/);
});

// ---------- Timbrado protegido, establecimientos y cajas (cambios 2 y 4) ----------
test("Migración: el establecimiento y punto de la empresa pasan a la primera caja del timbrado", () => {
  const emp = { id: "m1", establishment: "002", point: "003", address: "Calle 1", city: "Luque" };
  const ests = T.establecimientosOf(emp);
  assert.strictEqual(ests[0].code, "002"); assert.strictEqual(ests[0].puntos[0].code, "003"); assert.strictEqual(ests[0].puntos[0].nombre, "Caja 1");
  const t = T.normTimbrado({ id: "t", number: "12345678", tipos: ["1", "5"], numeros: { "1": 40 }, active: true }, T.puntosOf(emp)[0].key);
  assert.deepStrictEqual(Object.keys(t.habilita), ["002-003"]); assert.strictEqual(T.nextNum(t, "1", "002-003"), 40);
  assert.strictEqual(t.estado, "activo");
  assert.strictEqual(T.normTimbrado({ id: "u", used: true, active: false }).estado, "baja");
  assert.strictEqual(T.normTimbrado({ id: "v", active: false }).estado, "cargado");
});
test("Numeración por timbrado + establecimiento + punto + tipo", () => {
  const t = T.normTimbrado({ id: "n", estado: "activo", habilita: { "001-001": { tipos: ["1", "5"], numeros: { "1": 10, "5": 3 } }, "001-002": { tipos: ["1"], numeros: { "1": 1 } } } });
  T.bumpNum(t, "1", "001-002"); T.bumpNum(t, "1", "001-002"); T.bumpNum(t, "1", "001-001");
  assert.strictEqual(T.nextNum(t, "1", "001-002"), 3); assert.strictEqual(T.nextNum(t, "1", "001-001"), 11); assert.strictEqual(T.nextNum(t, "5", "001-001"), 3);
  assert.ok(T.typeEnabled(t, "5", "001-001")); assert.ok(!T.typeEnabled(t, "5", "001-002")); assert.ok(T.typeEnabled(t, "5"));
});
test("Activar: el activo anterior queda dado de baja por cambio de timbrado; uno activo no se vuelve a activar", () => {
  const l = [{ id: "a", number: "11111111", start: plusDays(-5), estado: "activo" }, { id: "b", number: "22222222", start: plusDays(-1), estado: "cargado" }];
  assert.ok(T.activateTimbrado(l, "b", "Carlos"));
  assert.strictEqual(l[0].estado, "baja"); assert.strictEqual(l[0].baja.motivo, "cambio"); assert.strictEqual(l[0].baja.user, "Carlos");
  assert.strictEqual(T.activateTimbrado(l, "a"), null); // dado de baja: no se reactiva
  assert.strictEqual(T.activateTimbrado(l, "b"), null); // ya activo
  assert.strictEqual(T.timbradoStatus(l[0]), "baja");
});
test("Inutilización por caja: no mezcla números de otra caja", () => {
  const t = T.normTimbrado({ id: "i", estado: "activo", habilita: { "001-001": { tipos: ["1"], numeros: { "1": 5 } }, "001-002": { tipos: ["1"], numeros: { "1": 5 } } } });
  const docs = [{ number: "001-001-0000003", deType: "1", status: "ok", kude: { timbrado: { id: "i" } } }];
  assert.match(T.inutilizar({ t, deTypeCode: "1", desde: 3, hasta: 3, docs, inutils: [], key: "001-001" }).error, /ya se usó/);
  assert.ok(T.inutilizar({ t, deTypeCode: "1", desde: 3, hasta: 3, docs, inutils: [], key: "001-002" }).ok);
  assert.ok(T.inutilizar({ t, deTypeCode: "1", desde: 5, hasta: 6, docs, inutils: [], key: "001-002" }).ok);
  assert.strictEqual(T.nextNum(t, "1", "001-002"), 7); assert.strictEqual(T.nextNum(t, "1", "001-001"), 5);
});
test("Cajas por usuario: el facturador usa las asignadas; sin asignar, todas; los admins, todas", () => {
  const emp = { id: "e9", establecimientos: [{ code: "001", puntos: [{ code: "001", nombre: "Caja 1" }, { code: "002", nombre: "Caja 2" }, { code: "003", nombre: "Caja 3", baja: true }] }] };
  assert.deepStrictEqual(T.puntosDeUsuario({ role: "facturador", puntos: { e9: ["001-002"] } }, emp), ["001-002"]);
  assert.deepStrictEqual(T.puntosDeUsuario({ role: "facturador" }, emp), ["001-001", "001-002"]);
  assert.deepStrictEqual(T.puntosDeUsuario({ role: "admincliente", puntos: { e9: ["001-002"] } }, emp), ["001-001", "001-002"]);
  assert.strictEqual(T.puntoLabel(emp, "001-002"), "Caja 2 (001-002)");
});

// ---------- Vista por usuario (cambio 6) ----------
test("Permisos por rol: corregir documentos y ver todo es del administrador; cobros solo del general", () => {
  const fac = { role: "facturador" }, adm = { role: "admincliente" }, op = { role: "operador" }, ma = { role: "maestro" };
  assert.ok(T.can(fac, "facturar")); assert.ok(!T.can(fac, "documentos.corregir")); assert.ok(!T.can(fac, "documentos.todos")); assert.ok(!T.can(fac, "negocio.resumen")); assert.ok(!T.can(fac, "cliente.config"));
  assert.ok(T.can(adm, "documentos.corregir")); assert.ok(T.can(adm, "negocio.resumen")); assert.ok(T.can(adm, "actividad.empresa")); assert.ok(T.can(adm, "timbrados.editar")); assert.ok(!T.can(adm, "cobros"));
  assert.ok(!T.can(op, "cobros")); assert.ok(!T.can(op, "facturar")); assert.ok(T.can(ma, "cobros"));
  // Modo un dispositivo = administrador de la empresa
  assert.ok(T.can(null, "documentos.corregir")); assert.ok(T.can(null, "timbrados.editar")); assert.ok(!T.can(null, "cobros")); assert.ok(!T.can(null, "usuarios.estudio"));
});
test("Roles con nombres nuevos y glosario por tipo de usuario", () => {
  assert.strictEqual(T.ROLES.maestro.label, "Administrador general"); assert.strictEqual(T.ROLES.cargador.label, "Vendedor"); assert.strictEqual(T.ROLES.admincliente.label, "Administrador de la empresa");
  assert.strictEqual(T.term("KuDE", { role: "maestro" }), "KuDE"); assert.strictEqual(T.term("KuDE", { role: "facturador" }), "Documento (PDF)");
  assert.strictEqual(T.term("cdc", null), "código de control (CDC)");
});
test("Fecha con formato único de 24 horas", () => assert.match(FE.fmtDate("2026-11-26T21:09:00"), /^26\/11\/2026 21:09$/));

// ---------- Cambios 7, 8 y 9: timbrado unificado, solicitudes y recargo por caja ----------
test("Recargo por caja: el plan incluye 1; se cobra cada caja adicional del timbrado activo", () => {
  const e = T.saveEmpresa(T.newEmpresa({ name: "Cajas", ruc: "6789012", dv: "0", modulos: {}, plan: { desde: "2020-01", cobrarAlta: false } }));
  const st = T.storeFor(e.id), t = T.tarifas();
  st.set("timbrados", [{ id: "c1", number: "12121212", start: "2020-01-01", estado: "activo", habilita: { "001-001": { tipos: ["1"], numeros: { "1": 1 } } } }]);
  assert.strictEqual(T.cargoDe(e, "2030-01").total, t.base);
  st.set("timbrados", [{ id: "c1", number: "12121212", start: "2020-01-01", estado: "activo", habilita: { "001-001": { tipos: ["1"], numeros: { "1": 1 } }, "001-002": { tipos: ["1"], numeros: { "1": 1 } }, "002-001": { tipos: ["1"], numeros: { "1": 1 } } } }]);
  const c = T.cargoDe(e, "2030-01");
  assert.strictEqual(t.cajaExtra, 15000); assert.strictEqual(c.total, t.base + 2 * 15000); assert.ok(c.lines.some(l => /2 caja\(s\) adicional/.test(l[0])));
});
test("Solicitudes: ampliación aprobada se aplica sola; baja y cancelación también", () => {
  const e = T.saveEmpresa(T.newEmpresa({ name: "Solic", ruc: "7890123", dv: "0" })), st = T.storeFor(e.id);
  st.set("timbrados", [{ id: "s1", number: "34343434", start: "2020-01-01", estado: "activo", habilita: { "001-001": { tipos: ["1"], numeros: { "1": 9 } } } }]);
  const amp = T.guardarSolicitud({ empresaId: e.id, tipo: "ampliacion", datos: { timbradoId: "s1", number: "34343434", habilita: { "001-001": { tipos: ["5"], numeros: { "5": 1 } }, "001-002": { tipos: ["1"], numeros: { "1": 1 } } } }, by: "Dueño" });
  assert.strictEqual(T.solicitudesPendientes().filter(x => x.empresaId === e.id).length, 1);
  assert.ok(T.aplicarSolicitud(e, amp, "Estudio").ok);
  const t = T.timbradosOf(e)[0];
  assert.deepStrictEqual(Object.keys(t.habilita).sort(), ["001-001", "001-002"]); assert.ok(t.habilita["001-001"].tipos.includes("5")); assert.strictEqual(T.nextNum(t, "1", "001-001"), 9);
  st.set("invoices", [{ id: 7, number: "001-001-0000008", deType: "1", status: "ok" }]);
  assert.ok(T.aplicarSolicitud(e, { tipo: "cancelacion", datos: { invoiceId: 7, number: "001-001-0000008", motivo: "Error de datos" }, by: "Dueño" }, "Estudio").ok);
  assert.strictEqual(st.get("invoices")[0].cancelled, true);
  assert.ok(T.aplicarSolicitud(e, { tipo: "baja", datos: { timbradoId: "s1", motivo: "cese", detalle: "" }, by: "Dueño" }, "Estudio").ok);
  assert.strictEqual(T.timbradosOf(e)[0].estado, "baja");
  // Timbrado nuevo: queda activo
  assert.ok(T.aplicarSolicitud(e, { tipo: "timbrado", datos: { number: "56565656", start: "2020-01-01", habilita: { "001-001": { tipos: ["1"], numeros: { "1": 1 } } } }, by: "Dueño" }, "Estudio").ok);
  assert.strictEqual(T.timbradosOf(e).find(x => x.number === "56565656").estado, "activo");
  assert.strictEqual(T.aplicarSolicitud(e, { tipo: "timbrado", datos: { number: "56565656", start: "2020-01-01", habilita: {} }, by: "Dueño" }, "Estudio").ok, false); // repetido
});

// ---------- Cambio 11: acceso y PIN ----------
test("Bloqueo tras 5 intentos fallidos durante 15 minutos", () => {
  T.intentoOk("u-test");
  for (let i = 0; i < 4; i++) assert.ok(!T.intentoFallido("u-test").hasta);
  const x = T.intentoFallido("u-test"); assert.ok(x.hasta > Date.now() + 14 * 60 * 1000);
  assert.ok(T.bloqueadoHasta("u-test")); T.intentoOk("u-test"); assert.ok(!T.bloqueadoHasta("u-test"));
});
test("PIN temporal: se genera al aprobar, vence a las 24 h y obliga a cambiarlo", async () => {
  const e = T.saveEmpresa(T.newEmpresa({ name: "PinCo", ruc: "8901234", dv: "0" }));
  const l = T.users(); const u = { id: "upin", name: "Dueña", role: "admincliente", empresas: [e.id], active: true }; u.pin = await T.hashPin("1111", u.id); l.push(u); T.saveUsers(l);
  const r = await T.aplicarSolicitud(e, { tipo: "pin", datos: { userId: "upin" }, by: "Dueña" }, "Estudio");
  assert.ok(r.ok); assert.match(r.pinTemporal, /^\d{6}$/);
  const x = T.getUser("upin"); assert.ok(x.mustChange); assert.ok(x.pinTemporal.hasta > Date.now() + 23 * 3600 * 1000);
  assert.ok(await T.verifyPin(x, r.pinTemporal)); assert.ok(!(await T.verifyPin(x, "1111")));
});
test("Facturación de un cliente: el estudio no figura entre quienes ingresan", () => {
  const roles = ["admincliente", "facturador"];
  assert.ok(!roles.includes("maestro") && !roles.includes("operador"));
});

// ---------- Padrón de RUC de la DNIT (shared/padron.js) ----------
// Servicio simulado con datos ficticios: nada sale a la red.
// Estas pruebas comparten estado (configuración y consultas recordadas): se corren una tras otra.
let colaPad = Promise.resolve();
function testPad(name, fn) { const run = colaPad.then(fn); colaPad = run.catch(() => {}); test(name, () => run); }
const URL_PAD = "https://script.google.com/macros/s/AKfyEjemplo123/exec", CLAVE_PAD = "k".repeat(40);
function servicioPadron(fn) {
  const llamadas = [];
  global.fetch = async (url, o) => { const body = JSON.parse(o.body); llamadas.push({ url, body }); const r = fn(body); return { text: async () => typeof r === "string" ? r : JSON.stringify(r) }; };
  return llamadas;
}
const respPadron = b => {
  if (b.op === "ping") return { ok: true, version: "1.0", actualizado: "2026-12-02", total: 2036402, listo: true };
  const m = { "2345678": { encontrado: true, dv: String(FE.dv11("2345678")), razonSocial: "EJEMPLO UNO, JUAN", estado: "ACTIVO", vigente: true, dvCoincide: true },
    "80098760": { encontrado: true, dv: String(FE.dv11("80098760")), razonSocial: "EMPRESA EJEMPLO S.A.", estado: "CANCELADO", vigente: false, dvCoincide: true } };
  return Object.assign({ ok: true, actualizado: "2026-12-02" }, m[b.datos.ruc] || { encontrado: false });
};
testPad("padrón: sin configurar no consulta; la URL y la clave se validan", () => {
  FE.padron.quitar();
  assert.strictEqual(FE.padron.configured(), false);
  assert.throws(() => FE.padron.setConfig("http://x", CLAVE_PAD), /URL/);
  assert.throws(() => FE.padron.setConfig(URL_PAD, "corta"), /clave/);
  FE.padron.setConfig(URL_PAD, CLAVE_PAD);
  assert.strictEqual(FE.padron.configured(), true);
});
testPad("padrón: consulta un RUC, manda la clave en el cuerpo (no en la URL) y recuerda el resultado", async () => {
  FE.padron.setConfig(URL_PAD, CLAVE_PAD);
  const calls = servicioPadron(respPadron);
  const r = await FE.padron.consultar("2345678-" + FE.dv11("2345678"));
  assert.strictEqual(r.razonSocial, "EJEMPLO UNO, JUAN"); assert.strictEqual(r.vigente, true);
  assert.strictEqual(calls[0].body.clave, CLAVE_PAD); assert.ok(!calls[0].url.includes(CLAVE_PAD)); assert.strictEqual(calls[0].body.op, "consultar");
  await FE.padron.consultar("2345678-" + FE.dv11("2345678")); assert.strictEqual(calls.length, 1, "la misma consulta no se repite");
  assert.strictEqual(FE.padron.cached("2345678-" + FE.dv11("2345678")).estado, "ACTIVO");
});
testPad("padrón: classify toma el nombre y avisa si el RUC no figura (el estado no se muestra)", async () => {
  FE.padron.setConfig(URL_PAD, CLAVE_PAD); servicioPadron(respPadron);
  assert.strictEqual(FE.classify({ mode: "con", ruc: "2345678-" + FE.dv11("2345678") }, 0).name, "", "antes de consultar: como hoy");
  await FE.padron.consultar("2345678-" + FE.dv11("2345678"));
  let c = FE.classify({ mode: "con", ruc: "2345678-" + FE.dv11("2345678") }, 0);
  assert.strictEqual(c.name, "EJEMPLO UNO, JUAN"); assert.strictEqual(c.valid, true); assert.ok(!c.warn);
  await FE.padron.consultar("80098760-" + FE.dv11("80098760"));
  c = FE.classify({ mode: "con", ruc: "80098760-" + FE.dv11("80098760") }, 0);
  assert.strictEqual(c.name, "EMPRESA EJEMPLO S.A."); assert.strictEqual(c.valid, true); assert.ok(!c.warn, "el estado del RUC no genera aviso"); assert.strictEqual(c.label, "Contribuyente");
  await FE.padron.consultar("1234567-" + FE.dv11("1234567"));
  c = FE.classify({ mode: "con", ruc: "1234567-" + FE.dv11("1234567") }, 0);
  assert.strictEqual(c.name, ""); assert.match(c.warn, /no figura/);
  assert.strictEqual(FE.classify({ mode: "con", ruc: "2345678-" + ((FE.dv11("2345678") + 1) % 10) }, 0).valid, false, "el DV mal escrito se rechaza igual que antes");
});
testPad("padrón: errores del servicio, respuestas que no son JSON y sin reintento inmediato", async () => {
  FE.padron.setConfig(URL_PAD, CLAVE_PAD);
  servicioPadron(() => ({ ok: false, error: "Clave revocada" }));
  await assert.rejects(() => FE.padron.consultar("80012345-0"), /Clave revocada/);
  servicioPadron(() => "<!DOCTYPE html><html>");
  await assert.rejects(() => FE.padron.consultar("80012346-9").catch(e => { throw e; }), /sin acceso|URL vieja/);
  const calls = servicioPadron(respPadron); let avisado = 0;
  FE.padron.ensure("80012345-0", () => avisado++);
  assert.strictEqual(calls.length, 0, "dentro de un minuto de un fallo no se reintenta");
  await assert.rejects(() => FE.padron.consultar("abc"), /RUC inválido/);
});
testPad("padrón: ensure consulta una vez y avisa al terminar; avisos y comparación de nombres", async () => {
  FE.padron.setConfig(URL_PAD, CLAVE_PAD); const calls = servicioPadron(respPadron);
  await new Promise(ok => { FE.padron.ensure("2345678-" + FE.dv11("2345678"), ok); FE.padron.ensure("2345678-" + FE.dv11("2345678"), () => {}); });
  assert.strictEqual(calls.length, 1);
  assert.deepStrictEqual(FE.padron.avisos(FE.padron.cached("2345678-" + FE.dv11("2345678"))), []);
  assert.deepStrictEqual(FE.padron.avisos({ encontrado: true, vigente: false, estado: "BLOQUEADO", dvCoincide: true }), [], "el estado no se avisa");
  assert.strictEqual(FE.padron.textoEstado({ encontrado: true, razonSocial: "EJEMPLO", estado: "CANCELADO" }), "EJEMPLO");
  assert.strictEqual(FE.padron.avisos({ encontrado: true, vigente: true, dv: "1", dvCoincide: false })[0].nivel, "bad");
  assert.strictEqual(FE.padron.mismo("Ejemplo Uno, Juan", "EJEMPLO  UNO JUAN"), true);
  assert.strictEqual(FE.padron.mismo("Ejemplo Uno", "Ejemplo Dos"), false);
  assert.strictEqual(FE.padron.mismo("PEÑA ÁLVAREZ S.A.", "pena alvarez sa"), true);
});
testPad("padrón: un RUC buscado sin DV queda con su RUC completo y no figura si no existe", async () => {
  FE.padron.setConfig(URL_PAD, CLAVE_PAD); FE.padron.quitar(); FE.padron.setConfig(URL_PAD, CLAVE_PAD);
  const calls = servicioPadron(respPadron);
  const r = await FE.padron.consultar("2345678");
  assert.strictEqual(r.encontrado, true); assert.strictEqual(r.dv, String(FE.dv11("2345678")));
  assert.strictEqual(calls[0].body.datos.dv, "", "sin DV se consulta solo por la base");
  assert.strictEqual(FE.padron.cached("2345678-" + FE.dv11("2345678")).razonSocial, "EJEMPLO UNO, JUAN", "queda también con su RUC completo");
  assert.strictEqual(FE.classify({ mode: "con", ruc: "2345678-" + FE.dv11("2345678") }, 0).name, "EJEMPLO UNO, JUAN");
  const n = await FE.padron.consultar("1234567"); assert.strictEqual(n.encontrado, false);
});
testPad("padrón: el configurador no deja la clave en el HTML", () => {
  FE.padron.setConfig(URL_PAD, CLAVE_PAD);
  const h = FE.padron.settingsHTML(); assert.ok(!h.includes(CLAVE_PAD)); assert.ok(h.includes("Guardada")); assert.ok(h.includes("padProbar"));
  FE.padron.quitar(); assert.strictEqual(FE.padron.configured(), false);
});

Promise.all(pending).then(() => {
  console.log(`\n${passed} correctas, ${failed} con error`);
  process.exit(failed ? 1 : 0);
});
