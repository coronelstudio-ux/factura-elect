/* padron.js — Consulta de RUC contra el padrón de la DNIT (servicio "padron-ruc.gs" del estudio, repositorio sistema-contribuyentes).
   Dado un RUC trae razón social y estado (ACTIVO, CANCELADO, SUSPENSION TEMPORAL, BLOQUEADO) para completar y controlar los datos.
   - La URL y la clave del servicio se cargan en cada dispositivo (Más / Gestión → Padrón de RUC). No viajan en el código ni en el repositorio.
   - Solo se envía el RUC que se está escribiendo. Los resultados quedan en memoria mientras la app está abierta: no se guardan nombres en el dispositivo.
   - Sin conexión o con el servicio caído la app sigue como siempre, con carga manual.
   Requiere que core.js (FE) esté cargado antes. */
(function (global) {
  "use strict";
  const FE = global.FE;
  const CFG_KEY = "fe_padron_cfg";
  const LIMITE_MS = 20000, ESPERA_FALLO_MS = 60000;
  const cache = new Map(), pendientes = new Map(), fallos = new Map();

  const esc = v => FE.esc(v);
  function leer() { try { return JSON.parse(localStorage.getItem(CFG_KEY) || "null") || {}; } catch (_) { return {}; } }
  function config() { const c = leer(); return { url: String(c.url || ""), clave: String(c.clave || "") }; }
  const urlValida = u => /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(String(u || "").trim());
  const configured = () => { const c = config(); return urlValida(c.url) && c.clave.length >= 20; };
  function setConfig(url, clave) {
    const u = String(url || "").trim(), k = String(clave || "").trim();
    if (!urlValida(u)) throw new Error("La URL debe ser https://script.google.com/macros/s/…/exec");
    if (k.length < 20) throw new Error("La clave es muy corta");
    localStorage.setItem(CFG_KEY, JSON.stringify({ url: u, clave: k })); cache.clear(); fallos.clear();
  }
  function quitar() { try { localStorage.removeItem(CFG_KEY); } catch (_) {} cache.clear(); fallos.clear(); }

  // "80012345-0" → { base, dv, full }; sin DV también sirve ("80012345"): dv queda null
  function parse(text) {
    const m = String(text || "").replace(/[\s.]/g, "").match(/^(\d{4,8})(?:-(\d))?$/);
    return m ? { base: m[1], dv: m[2] == null ? null : Number(m[2]), full: m[2] == null ? m[1] : m[1] + "-" + m[2] } : null;
  }
  // Comparación de nombres sin tildes, mayúsculas, signos ni espacios ("S.A." = "S. A." = "SA")
  const norm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/[^A-Z0-9]+/g, "");
  const mismo = (a, b) => norm(a) === norm(b);

  async function pedir(op, datos) {
    const c = config();
    if (!urlValida(c.url) || c.clave.length < 20) throw new Error("El padrón no está configurado");
    const control = typeof AbortController === "function" ? new AbortController() : null;
    const reloj = control ? setTimeout(() => control.abort(), LIMITE_MS) : null;
    try {
      // text/plain: pedido "simple" (sin consulta previa CORS); la clave va en el cuerpo, nunca en la URL
      const r = await fetch(c.url, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ clave: c.clave, op, datos: datos || {} }), redirect: "follow", signal: control ? control.signal : undefined });
      const t = await r.text(); let j;
      try { j = JSON.parse(t); } catch (_) { throw new Error(/<html|<!doctype/i.test(t) ? "El servicio respondió una página (¿URL vieja o sin acceso «Cualquier usuario»?)" : "Respuesta ilegible del servicio"); }
      if (!j.ok) throw new Error(j.error || "Error del servicio");
      return j;
    } catch (e) {
      if (e && e.name === "AbortError") throw new Error("El servicio no respondió en " + Math.round(LIMITE_MS / 1000) + " s");
      throw e;
    } finally { if (reloj) clearTimeout(reloj); }
  }

  /** Consulta un RUC. → { encontrado, base, dv, razonSocial, estado, vigente, dvCoincide, actualizado }. Rechaza si no hay servicio. */
  function consultar(texto) {
    const p = parse(texto); if (!p) return Promise.reject(new Error("RUC inválido"));
    if (cache.has(p.full)) return Promise.resolve(cache.get(p.full));
    if (pendientes.has(p.full)) return pendientes.get(p.full);
    const pr = pedir("consultar", { ruc: p.base, dv: p.dv == null ? "" : String(p.dv) }).then(r => {
      const res = { encontrado: !!r.encontrado, base: p.base, dv: r.dv != null && r.dv !== "" ? String(r.dv) : (p.dv == null ? "" : String(p.dv)),
        razonSocial: String(r.razonSocial || ""), estado: String(r.estado || ""), vigente: r.vigente === true,
        dvCoincide: r.dvCoincide === undefined ? null : r.dvCoincide, actualizado: String(r.actualizado || "") };
      cache.set(p.full, res);
      if (res.encontrado && res.dv) cache.set(p.base + "-" + res.dv, res);   // buscado sin DV: también queda con su RUC completo
      return res;
    }).catch(e => { fallos.set(p.full, Date.now()); throw e; }).finally(() => pendientes.delete(p.full));
    pendientes.set(p.full, pr); return pr;
  }
  /** Resultado ya consultado (sincrónico, para classify). null si no se consultó. */
  const cached = texto => { const p = parse(texto); return p ? cache.get(p.full) || null : null; };
  /** Lanza la consulta en segundo plano una sola vez por RUC (y no reintenta durante un minuto si falló); al llegar la respuesta llama a alAlcanzar(). */
  function ensure(texto, alAlcanzar) {
    const p = parse(texto); if (!p || !configured() || cache.has(p.full) || pendientes.has(p.full)) return;
    if (fallos.has(p.full) && Date.now() - fallos.get(p.full) < ESPERA_FALLO_MS) return;
    consultar(p.full).then(() => { if (alAlcanzar) alAlcanzar(); }).catch(() => {});
  }
  /** Avisos legibles de un resultado: [{ nivel: "bad" | "warn", texto }]. */
  function avisos(r) {
    const a = [];
    if (!r) return a;
    if (!r.encontrado) a.push({ nivel: "warn", texto: "El RUC no figura en el padrón de la DNIT" + (r.actualizado ? " (al " + r.actualizado + ")" : "") + ": conviene revisar que esté bien escrito." });
    else {
      if (r.dvCoincide === false) a.push({ nivel: "bad", texto: "El dígito verificador no coincide con el del padrón (" + r.dv + ")." });
    }
    return a;
  }
  const textoEstado = r => !r ? "" : !r.encontrado ? "No figura en el padrón de la DNIT" : r.razonSocial;

  // ---------- Configuración (tarjeta para Más / Gestión) ----------
  function settingsHTML() {
    const c = config(), ok = configured();
    return `<div class="card" id="padCard">
      <p class="small muted" style="margin-top:0">Completa la razón social y avisa el estado de un RUC según el padrón de la DNIT. La URL y la clave las da el estudio y se guardan solo en este dispositivo.</p>
      <label for="padUrl">URL del servicio</label><input id="padUrl" value="${esc(c.url)}" placeholder="https://script.google.com/macros/s/…/exec" autocomplete="off" autocapitalize="off" spellcheck="false">
      <label for="padClave">Clave</label><input id="padClave" type="password" value="" placeholder="${ok ? "Guardada · para cambiarla, escribir otra" : "Clave del servicio"}" autocomplete="off">
      <div class="btn-row" style="margin-top:10px"><button class="btn soft" id="padGuardar">Guardar</button><button class="btn soft" id="padProbar">Probar</button>${ok ? `<button class="btn soft" id="padQuitar">Quitar</button>` : ""}</div>
      <div class="muted small" id="padEstado" role="status" style="margin-top:8px">${ok ? "Configurado." : "Sin configurar."}</div></div>`;
  }
  function estadoMsg(t) { const el = document.getElementById("padEstado"); if (el) el.textContent = t; }
  function onSettingsClick(e) {
    const b = e.target.closest && e.target.closest("#padGuardar, #padProbar, #padQuitar"); if (!b) return;
    const v = id => (document.getElementById(id) || { value: "" }).value.trim();
    if (b.id === "padQuitar") { quitar(); const card = document.getElementById("padCard"); if (card) card.outerHTML = settingsHTML(); estadoMsg("Quitado de este dispositivo."); return; }
    if (b.id === "padGuardar") {
      try { setConfig(v("padUrl"), v("padClave") || config().clave); estadoMsg("Guardado. Falta probar la conexión."); const cl = document.getElementById("padClave"); if (cl) { cl.value = ""; cl.placeholder = "Guardada · para cambiarla, escribir otra"; } }
      catch (err) { estadoMsg(err.message); }
      return;
    }
    if (!configured()) { estadoMsg("Primero hay que guardar la URL y la clave."); return; }
    estadoMsg("Probando…");
    pedir("ping").then(r => estadoMsg("Conectado (v" + r.version + "): padrón al " + (r.actualizado || "sin cargar") + ", " + r.total + " registros" + (r.listo ? "." : " · falta cargarlo en el servicio.")))
      .catch(err => estadoMsg("Error: " + err.message));
  }
  if (typeof document !== "undefined") document.addEventListener("click", onSettingsClick);

  FE.padron = { configured, config, setConfig, quitar, parse, consultar, cached, ensure, avisos, textoEstado, mismo, settingsHTML, urlValida };
})(window);
