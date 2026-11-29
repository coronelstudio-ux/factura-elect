# Instrucciones para Claude en este repositorio

## Forma de trabajar: cambios previstos

Cuando el usuario diga **"anota los cambios"** (o dicte cambios para más adelante):

1. **No programar.** Anotar cada cambio en `docs/cambios-previstos.md`, numerado, con lo que pidió el usuario y la propuesta.
2. **Mostrar la lista** actualizada después de anotar.
3. **Preguntar** lo que no esté claro y **proponer** una solución concreta para cada punto.
4. **Esperar autorización.** Programar solo cuando el usuario diga "apliquemos los cambios previstos" (o equivalente). Antes, mostrar el plan final.
5. Al aplicar: pruebas (`node tests/run.js` y pruebas en el navegador), documentación, commit y push. Marcar en la lista lo hecho y moverlo a "Aplicados".
6. Lo que el usuario deja para después va a "Previstos para más adelante" en la misma lista. **No se muestra en la app** (nada de "Próximamente"). **Cada vez que se apliquen cambios, preguntar si se profundiza en esos temas o se aplazan.**

En general: evaluar cada pedido y **pedir autorización antes de crear archivos o código**.

## Proyecto

- PWAs sin build ni backend: `admin/`, `facturador/`, `pedidos/`; núcleo en `shared/` (`core.js`, `tenant.js`).
- Datos solo en el dispositivo (`localStorage`). El modelo para el servidor está en `docs/arquitectura-multiempresa.md`.
- Textos de la interfaz en español (voseo, como el resto de la app). Commits en español, cortos y en tiempo presente.
- Al publicar cambios, subir la versión de la caché en el `sw.js` de cada app tocada.
- Pruebas: `node tests/run.js` (unitarias) y `node tests/e2e/run.js` (navegador, Playwright). Sintaxis: `node --check <archivo>`.

## Lista de verificación antes de cada envío (commit y push)

1. **Sintaxis:** `node --check` de cada archivo `.js` tocado.
2. **Pruebas unitarias:** `node tests/run.js` → 0 con error.
3. **Pruebas de navegador:** `node tests/e2e/run.js` → 0 con error. Si se agregó una pantalla o un flujo, sumar su prueba en `tests/e2e/`.
4. **Seguridad:**
   - todo dato del usuario que se muestre pasa por `esc()`;
   - nada de manejadores en línea (`onclick="…"`) ni scripts externos: la política de contenido (CSP) los bloquea;
   - si cambia el script en línea del tema, recalcular su hash en la CSP de los cuatro `index.html`.
5. **Datos:** sin datos reales de clientes ni de facturas, sin claves ni secretos en el diff.
6. **Revisión del diff:** solo lo pedido; textos en tono impersonal (cambio 5).
7. **Caché:** subir la versión en el `sw.js` de cada app tocada.
8. **Documentación:** README, `docs/` y `docs/cambios-previstos.md` (mover lo aplicado a "Aplicados").
- No subir datos reales de clientes ni de facturas.
