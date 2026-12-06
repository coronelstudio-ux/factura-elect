# Registro de cambios

Versiones de la demo de facturación electrónica (Administración, Facturación y Notas de pedido).
El detalle de cada cambio, con lo pedido y lo decidido, está en `docs/cambios-previstos.md` (sección "Aplicados").

## 0.10.1 · 06/12/2026

- **Padrón de RUC: búsqueda sin DV y sin estado.** El RUC se puede escribir sin dígito verificador: al tocar *Buscar en la DNIT*, presionar Enter o salir del campo, el padrón lo completa y trae la razón social; si no está registrado, lo indica. No consulta tecla por tecla (cuida el tope diario de la clave). Se quitó de la pantalla el estado del RUC (activo, cancelado, etc.), irrelevante para facturar; solo queda el aviso de RUC que no figura. Cachés `admin-v9b` y `facturador-v15b`.

## 0.10 · 06/12/2026

- **Padrón de RUC de la DNIT (cambio 13):** al cargar un RUC se completan la razón social y el estado según el padrón de la DNIT (servicio del estudio, con clave propia por dispositivo). Alta de empresa con la razón social de la DNIT y aviso si difiere; en Facturación, nombre y estado al elegir el cliente y aviso en la revisión si el RUC no está activo o no figura. Configuración en Admin → Más y Facturación → Gestión. Sin servicio o sin conexión, la app sigue igual.

## 0.9 · 30/11/2026

- **Ingreso a Facturación por RUC (cambio 12):** el primer ingreso pide el RUC y lo recuerda; cambio de empresa con recientes.
- **Timbrado unificado (cambio 7):** panel desplegable destacado "Timbrado: datos autorizados por la DNIT" con establecimientos, cajas, tipos, alertas y aviso de la DNIT. Las cajas van dentro del timbrado y se dan de baja con él.
- **Solicitudes al estudio (cambio 8):** timbrado nuevo, ampliación, baja y cancelación, con comprobante obligatorio; el estudio aprueba (se aplica solo) o rechaza con motivo.
- **Recargo por caja (cambio 9):** Gs 15.000 por mes por cada caja adicional (el plan incluye 1).
- **Privacidad (cambio 11):** el estudio no ingresa a la Facturación del cliente; controles desde Administración (suspender la emisión, bloquear usuarios, estado de documentos sin datos del cliente, XML). Restablecimiento del PIN con solicitud formal y PIN temporal; bloqueo tras 5 intentos.
- **Calidad (cambio 10):** pruebas de navegador en el repositorio (13), política de contenido (CSP), lista de verificación, pruebas visuales en 5 anchos y 2 temas, accesibilidad básica, recorrido de botones y este registro.

## 0.8 · 27/11/2026

- **Vista por usuario (cambio 6):** Administración (Inicio, Empresas, Cobros, Usuarios, Más); Facturación con "Mi negocio" y "Gestión" para el administrador y "Mi caja" para el facturador, que ve solo lo suyo; cancelar y corregir es del administrador.
- **Lenguaje (cambio 5):** tono impersonal, roles y apps con nombres nuevos, estados uniformes, glosario técnico o simple según el usuario, fechas en 24 horas.

## 0.7 · 26/11/2026

- **IVA debajo del monto (cambio 1)** y **Mi perfil** en las tres apps (cambio 3).
- **Timbrado protegido (cambio 2):** cargado, activo (no se modifica) y dado de baja, con PIN y motivo.
- **Establecimientos y cajas (cambio 4):** numeración por timbrado, establecimiento, caja y tipo; cajas asignadas por usuario; dirección del establecimiento en el KuDE y el XML.

## 0.6 · 19/11/2026

- **Notas de pedido por pasos**, con PDF para enviar al cliente por WhatsApp.
- **Boleta de pago** del servicio como aviso en la app del cliente.
- **Datos opcionales del cliente** (dirección y teléfono) y **membrete** con logo al costado y nombre de fantasía para unipersonales.

## 0.5 · 18/11/2026

- **Tarifas** con conceptos incluidos, precios por empresa y descuentos.
- **XML del documento sin firma** (estructura del Manual Técnico v150) para el administrador general.

## 0.4 y anteriores

- Apps instalables (PWA) Administración, Facturación y Notas de pedido; datos en el dispositivo.
- Multiempresa con roles, usuarios y PIN; alta guiada; certificados; ambiente de prueba y producción.
- Documentos electrónicos (factura, notas de crédito y débito, autofactura, remisión), eventos (cancelación, inutilización, identificación del comprador), emisión por pasos, KuDE y PDF (A4 y ticket).
- Módulos por empresa y por usuario, planes, cobros, pagos y suspensión por falta de pago.
