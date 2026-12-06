# Cambios previstos

Lista de cambios anotados que **todavía no se programaron**. Se aplican solo cuando el usuario lo autoriza.
Formato: lo que pidió el usuario, la propuesta y las dudas abiertas.

## Pendientes

(Ninguno por ahora.)

## Previstos para más adelante

Temas que no se programan ahora. **Cada vez que se apliquen cambios, preguntar al usuario si se profundiza en alguno o se aplaza.**

- **Perfil (del cambio 3):** correo, teléfono, foto, contraseña con letras, dispositivos conectados, notificaciones.
- **Pedidos con usuario:** el vendedor como usuario de la empresa, con ingreso, PIN y cierre de sesión; la nota llega directo al Facturador sin QR y el PDF lleva el membrete (requiere la base de datos).
- **Boleta de pago como notificación** en la app del cliente (requiere servidor).
- **Fecha de fin del timbrado:** confirmar en Marangatu (e-Kuatia y e-Kuatia'i) si existe y decidir si se quita.

- **Buenas prácticas de ECC para la app final (cambio 10.3):**

  1. **Decisiones de arquitectura (ADR)** en `docs/adr/`: servidor, base de datos, firma, envío a SIFEN, autenticación.
2. **Base de datos:**
   - PostgreSQL con **seguridad por fila**: cada consulta filtrada por empresa (ya está en `arquitectura-multiempresa.md`);
   - índices;
   - **migraciones reversibles**;
   - respaldo automático.
3. **API:** nombres de recursos, códigos de estado, paginación, errores uniformes, versión y **límite de pedidos por minuto**.
4. **Seguridad del servidor:**
   - secretos fuera del código (el certificado `.p12` y el CSC en un gestor de secretos);
   - PIN y contraseñas con un algoritmo lento (bcrypt o argon2), no SHA-256 como hoy en la demo;
   - CSRF;
   - encabezados HTTPS;
   - auditoría inmutable.
5. **Datos personales (Ley 7593/2025):** política de privacidad, consentimiento, retención mínima y borrado a pedido. Más estricto para las fotos de identidad (O1).
6. **Despliegue:**
   - contenedores;
   - controles de salud;
   - entornos de prueba y de producción separados;
   - **vuelta atrás** si una versión falla;
   - auditoría de preparación antes de salir a producción.
7. **Pruebas de la app final:**
   - pruebas primero en lo crítico: cálculo de IVA, CDC, numeración, firma y envío;
   - cobertura mínima del 80 % en el núcleo;
   - pruebas de integración con el ambiente de prueba de SIFEN.
8. **Seguridad perimetral:** revisión OWASP Top 10 antes de publicar.
9. **Revisión de código** antes de cada cambio grande, con las listas de ECC (seguridad, rendimiento, accesibilidad).

- **Restablecimiento del PIN por correo (del cambio 11):** código de un solo uso, que vence en 15 minutos, enviado al correo de la empresa. Necesita el servidor y el envío de correos.

## Cambios para la app oficial (con base de datos)

Cambios grandes que dependen del servidor y de trabajar de forma oficial. No se programan en el prototipo actual.

### O1. Perfil con verificación de identidad (foto del rostro y del documento)

- **Pedido:** app descargable donde cada persona crea su perfil y carga sus datos de identidad, con foto del rostro (selfie) y del documento. Ver cómo funciona en Paraguay; es un cambio importante por la información que requiere y los métodos nuevos.

- **Cómo funciona en Paraguay (investigado en noviembre de 2026):**
  - **Identidad Electrónica del MITIC** (Portal Paraguay), el modelo oficial de referencia:
    - Se cargan los datos personales y tres fotos: frente de la cédula, dorso y una selfie sosteniendo la cédula cerca del rostro.
    - Si las fotos están bien, se valida automáticamente contra los datos del Estado (Sistema de Intercambio de Información). Si no, pasa a revisión humana, con respuesta en un plazo de hasta 48 horas.
    - Después hay preguntas de verificación y doble factor por SMS (obligatorio desde 2026).
    - Más de 1,5 millones de personas la tienen. No encontré una API pública para que empresas privadas validen contra ella: hay que consultarlo al MITIC.
  - **Proveedores privados de verificación (KYC):**
    - **Hacen lo mismo:** foto de la cédula, selfie con **prueba de vida** (detecta fotos de fotos, máscaras y *deepfakes*), comparación del rostro con la foto de la cédula y, algunos, consulta de la cédula contra el registro de Identificaciones.
    - **Ejemplos:**
      - Didit: anuncia consulta a Identificaciones en tiempo real y un plan gratis de 500 verificaciones por mes.
      - Verifik.
      - Shufti.
      - NeoBiometrics (Neosystem, empresa paraguaya): puede instalarse en servidores propios, para que los datos no salgan del país.
    - **A verificar:** son datos de marketing de cada proveedor; precios, cobertura y validez legal hay que confirmarlos con cada uno.
  - **Ley 7593/2025 de Protección de Datos Personales** (promulgada en noviembre de 2025):
    - Los **datos biométricos** (el rostro usado para identificar) son **datos sensibles**. Su tratamiento está prohibido salvo **consentimiento** del titular o las excepciones de la ley.
    - Para tratamiento a gran escala se pide una **evaluación de impacto** (EIPD) antes de empezar.
    - Multas altas: hasta 10.000 jornales mínimos en los casos más graves.
    - Antes de empezar hay que revisar con un abogado el texto oficial, el reglamento y la autoridad de aplicación.

- **Propuesta de flujo (a profundizar):**
  1. **Registro:** correo o teléfono, con código por SMS o correo, y contraseña.
  2. **Datos personales:** nombre, cédula, fecha de nacimiento, teléfono y dirección.
  3. **Documento:** foto del frente y del dorso de la cédula, con guía en pantalla (marco, aviso de reflejos o desenfoque).
  4. **Rostro:** selfie con prueba de vida y comparación con la foto de la cédula.
  5. **Validación:**
     - automática, por un proveedor o, si se puede, por el MITIC;
     - si falla, revisión manual por el estudio, con un plazo de respuesta.
  6. **Consentimiento explícito** antes de capturar el rostro: qué se guarda, para qué, por cuánto tiempo y cómo borrarlo.
  7. **Estados del perfil:**
     - pendiente;
     - verificado;
     - rechazado, con motivo;
     - vencido, cuando vence la cédula.
  8. **Vínculo con la empresa:** el usuario verificado se asocia a una o más empresas con su rol. El maestro o el admin del cliente aprueban el acceso.
  9. **Seguridad:**
     - fotos y datos cifrados, en servidores con control de acceso;
     - retención mínima;
     - borrado a pedido;
     - auditoría de quién vio qué.

- **Decisiones del usuario (de a poco):**
  - **Solo se verifica con rostro y documento al admin dueño del RUC**, es decir, quien contrata el servicio.
  - **Los funcionarios** (cargan facturas, crean notas de pedido) **no** pasan por esa verificación y se cargan con pocos datos. Los habilita el admin dueño, que **controla qué puede y qué no puede hacer cada uno**.
  - **El admin maestro** (estudio) supervisa todo, por encima del admin dueño.
  - Diseñar **todo el sistema de gestión de registros**, contemplando las distintas formas de hacerlo.

- **Propuesta: gestión de registros**
  1. **Formas de alta del admin dueño** (a elegir; pueden convivir):
     - **a) Autoregistro desde la app:**
       - el dueño baja la app, crea su cuenta, verifica su identidad y carga el RUC;
       - queda en **"pendiente de aprobación"** hasta que el estudio lo revisa y activa el servicio.
     - **b) Alta por el estudio:**
       - el maestro crea la empresa (como el alta guiada de hoy) y le manda al dueño una **invitación** (enlace o QR);
       - el dueño entra con la invitación y completa solo su verificación de identidad.
     - **c) Alta presencial:** el estudio carga todo en su oficina, con el dueño presente, y verifica la identidad ahí.
  2. **Verificación del dueño del RUC:**
     - **Persona física:** el RUC es su número de cédula. Se compara la cédula de la foto con el RUC.
     - **Sociedad:** el que se registra es el **representante legal**. Además de su cédula y su rostro, sube el documento que lo acredita (acta, estatuto o poder). El estudio lo revisa a mano.
     - Se puede sumar la comprobación del RUC (razón social y estado activo) contra los datos de la DNIT.
  3. **Funcionarios:**
     - **Datos:** nombre, cédula (opcional), teléfono o correo y un PIN propio.
     - **Alta:**
       - el admin dueño los crea desde su app;
       - o les manda una **invitación** (enlace o QR) para que entren solos a su empresa.
     - **Roles base:** facturador y vendedor (notas de pedido).
     - **Permisos finos**, que el admin marca o desmarca por persona. Por ejemplo:
       - emitir facturas, notas de crédito y remisiones;
       - cancelar;
       - ver el historial completo o solo lo propio;
       - cargar notas de pedido;
       - ver totales del día.
     - **Suspender o dar de baja** a un funcionario al instante; lo que emitió queda con su nombre.
     - **Tope de usuarios** según el plan contratado. Ya existe el cobro por usuario adicional.
  4. **Control del maestro:**
     - bandeja de registros pendientes (aprobar o rechazar con motivo);
     - ver los usuarios de cada empresa y suspender a cualquiera;
     - auditoría de altas, bajas y cambios de permisos.
  5. **Recuperar el acceso:**
     - funcionario: el admin le asigna otro PIN;
     - admin dueño: recupera con código por SMS o correo; si cambia de celular, vuelve a validar el rostro.
- **Dudas para la próxima vuelta:**
  - ¿Qué formas de alta del dueño querés: a, b, c o varias?
  - ¿Los funcionarios necesitan alguna verificación mínima (por ejemplo, código por SMS a su teléfono) o alcanza con que el admin los cree?
  - Para sociedades, ¿se verifica solo al representante legal, o también puede haber más de un admin dueño?
  - ¿Los permisos finos se definen por persona, o con roles armados por el admin (por ejemplo, "Cajero" o "Vendedor de calle")?

- **Decisiones para más adelante:**
  - **Método de validación:**
    - Identidad Electrónica del MITIC, si se permite a privados;
    - un proveedor de KYC, ¿cuál?;
    - o revisión manual por el estudio al principio.
  - **Dónde se guardan las fotos:** en el proveedor, en servidores propios o en la nube. Influye en el costo y en la ley de datos.
  - **Plataforma:**
    - app nativa (Android/iOS, en las tiendas);
    - o la misma app web instalable con cámara.
    - La nativa da mejor captura y lectura del chip de la cédula, si se usa.
  - **Asesoría legal:** EIPD, textos de consentimiento, política de privacidad y contrato con el proveedor.
  - **Firma electrónica** (Ley 6822/2021): ver si conviene que el perfil verificado firme documentos. Queda por investigar.

## Aplicados

### 1. IVA debajo del monto al emitir

- **Pedido:** al emitir una factura aparece el monto final. Debajo, en letra más chica, mostrar el IVA 10 % y/o 5 % según corresponda.
- **Propuesta:**
  - Mostrar solo las tasas que tienen IVA. Ejemplos: `IVA 10 %: Gs 16.363 · IVA 5 %: Gs 1.047`, o solo `IVA 10 %: Gs 16.363`.
  - Si todo es exento: `Exenta de IVA`.
  - En dólares, el IVA en dólares (con 2 decimales).
  - Para nota de crédito y nota de débito, lo mismo. Autofactura y remisión no llevan IVA: no se muestra.
  - Lugares (confirmado): el paso **Productos** (monto grande arriba), el paso **Revisión** (total) y la pantalla de **¡Listo!** después de emitir.
  - Cuando hay 5 % y 10 % juntos, agregar el total (confirmado): `IVA 10 %: Gs 16.363 · IVA 5 %: Gs 1.047 · Total IVA Gs 17.410`.
- **Estado:** aplicado el 26/11/2026.

### 3. Apartado "Mi perfil" en Ajustes (las tres apps, todos los perfiles)

- **Pedido:** crear el apartado de perfil para cerrar sesión, cambiar la contraseña y más datos de perfil que se agregarán después. Se ve arriba, con su ícono, al entrar en Ajustes. Para todas las apps y todos los perfiles.
- **Hoy:**
  - **Facturador:** sección "Sesión" en Ajustes, con usuario, empresa, Cambiar PIN, Cerrar sesión y Abrir Admin.
  - **Admin:** sección "Sesión" con Cambiar mi PIN y Cerrar sesión.
  - **Pedidos:** no tiene usuarios ni sesión; solo el nombre del vendedor en Ajustes → Vendedor.
- **Propuesta:**
  1. **Tarjeta de perfil arriba de todo en Ajustes:**
     - ícono redondo con las iniciales (después, una foto);
     - nombre, rol y empresa;
     - una flecha. Al tocarla se abre **Mi perfil**.
     - La sección "Sesión" actual desaparece y su contenido pasa a Mi perfil.
  2. **Pantalla Mi perfil:**
     - **Datos:** nombre, rol, empresa o empresas asignadas, último ingreso.
     - **Seguridad:** Cambiar PIN (la "contraseña" de hoy).
     - **Empresa:** Cambiar de empresa, si tiene más de una.
     - **Accesos:** Abrir la app Admin (solo el estudio).
     - Lo que falta (correo, teléfono, foto, etc.) **no se muestra**: queda anotado en "Previstos para más adelante".
     - Abajo de todo, **Cerrar sesión** en rojo, con confirmación.
  3. **Facturador sin usuarios (modo un dispositivo):** el perfil muestra "Este dispositivo", con **Cambiar PIN del dispositivo** y **Bloquear ahora** en lugar de Cerrar sesión.
  4. **Pedidos (hoy sin usuarios):**
     - El perfil muestra el nombre del vendedor (editable ahí) y el código del dispositivo.
     - La sección "Vendedor" de Ajustes pasa al perfil.
     - Cerrar sesión y PIN no se muestran todavía: llegan cuando el vendedor sea un usuario de la empresa (con la base de datos).
  5. Un solo componente compartido en `shared/` para que las tres apps se vean iguales.
- **Dudas:**
  - "Contraseña": ¿seguimos con el PIN de números por ahora, y la contraseña con letras llega con el servidor?
  - Pedidos: ¿querés que ya tenga ingreso con usuario y PIN (vendedor creado como cargador de la empresa), o esperamos a la base de datos? Propuesta: esperar, porque sin servidor el usuario solo existiría en ese celular.
- **Decidido:**
  - Lo que todavía no existe no se muestra en la app; queda solo en la lista de "Previstos para más adelante".
  - Se usan las propuestas: por ahora la "contraseña" es el **PIN**, y la contraseña con letras llega con el servidor.
  - **Pedidos** sigue sin ingreso de usuario hasta la base de datos.
- **Estado:** aplicado el 26/11/2026. Además, Pedidos abre en "Mis notas de pedido" (antes abría directo en el flujo, sin barra de abajo).

### 2. Timbrado protegido según las reglas de la DNIT

- **Pedido:** hoy la fecha de fin del timbrado se puede modificar. Revisar las reglas de la DNIT: los datos del timbrado no deberían poder cambiarse una vez cargados y activados; solo darse de baja por término o por el motivo que corresponda.
- **Lo que dicen las fuentes:**
  - El timbrado electrónico **no tiene fecha de fin de vigencia** (preguntas frecuentes de e-Kuatia de la DNIT; RG 23/19, art. 12). La numeración llega hasta 9.999.999 por establecimiento, punto y tipo de documento, y después se reinicia.
  - Es **un solo timbrado para todos los tipos de documento**. Los establecimientos, los puntos de expedición y los tipos se habilitan en Marangatu.
  - En el XML (`gTimb`) solo va la **fecha de inicio** (`dFeIniT`), no la de fin.
  - Una guía de terceros (Fazapp) dice que vence cada año, pero no cita una fuente oficial. Conviene confirmarlo en Marangatu → Datos del timbrado.
- **Lo que permite hoy la app:**
  - Quien puede editar timbrados (maestro u operador) cambia la fecha de fin en cualquier momento.
  - Con el timbrado sin usar, también el número y la fecha de inicio.
  - Puede cambiar el próximo número de cada tipo (solo hacia adelante si ya se usó) y quitar tipos que no tienen documentos.
  - El KuDE muestra "Fin de vigencia" si se cargó una.
- **e-Kuatia (sistema propio, como esta app) y e-Kuatia'i (facturador gratuito de la DNIT):**
  - Los dos son facturación electrónica por SIFEN. En los dos casos el timbrado electrónico se pide en Marangatu después de habilitarse como facturador electrónico.
  - e-Kuatia'i solo sirve para quien tiene **un establecimiento y un punto de expedición**. El sistema propio no tiene ese límite.
  - Ninguna fuente encontrada distingue la vigencia del timbrado entre los dos: la regla "sin fecha de fin" se refiere al timbrado electrónico en general.
  - **Falta confirmarlo** en Marangatu → Datos del timbrado, en un caso de cada tipo.
- **Decisiones del usuario:**
  - Gestionan timbrados (cargar, activar, agregar un tipo, dar de baja) **solo el admin maestro y el admin del cliente**. Los demás, incluido el operador del estudio, **solo ven qué timbrado está activo**.
  - Si un timbrado activado tiene un error: **se da de baja y se carga uno nuevo**. Después de activarlo no se puede hacer ningún cambio.
  - **La fecha de fin no se quita todavía**, hasta confirmar si es necesaria.
- **Propuesta (ajustada):**
  1. **Fecha de fin:** por ahora queda, pero solo se carga **antes de activar**. Una vez activo no se modifica. Se revisa cuando se confirme la regla.
  2. **Estados:**
     - **Cargado:** sin activar; se puede corregir todo.
     - **Activo:** bloqueado.
     - **Dado de baja:** definitivo; queda en el historial.
     - Al activar se pide confirmar con PIN: "Después no se puede modificar".
  3. **Activo = bloqueado:** no se pueden cambiar el número, las fechas, los tipos ni los números de cada tipo.
     - Para saltar números se usa la **inutilización**.
     - Solo se permite **agregar** un tipo de documento que se habilitó después en Marangatu. Queda en la auditoría y nunca se quita.
  4. **Dar de baja:**
     - Motivo obligatorio:
       - cambio de timbrado otorgado por la DNIT;
       - cese de actividades;
       - cancelado por la DNIT;
       - error de carga;
       - vencimiento;
       - otro, con detalle.
     - Pide PIN y queda en la auditoría.
     - No se puede deshacer, y desde ese momento no se emite con ese timbrado.
  5. **Solo uno activo:** activar otro **da de baja** al anterior con el motivo "Cambio de timbrado". Ya no queda inactivo para volver a activarlo.
  6. **Permisos:**
     - El permiso de timbrados pasa a ser del maestro y del admin del cliente. El operador del estudio lo pierde.
     - En el Facturador, los demás usuarios ven solo el timbrado activo, sin botones.
  7. **KuDE y PDF:** sin cambios mientras no se confirme la regla de la fecha de fin.
- **Estado:** aplicado el 26/11/2026. La fecha de fin sigue (solo se carga antes de activar) hasta confirmarla en Marangatu.

### 4. Establecimientos y puntos de expedición dentro del timbrado

- **Pedido:** los puntos de expedición y el establecimiento son parte del timbrado y se definen según las reglas de la DNIT. En la app figuran como dato de la empresa: investigar y cambiar todo lo relacionado.
- **Cómo funciona según la DNIT:**
  - **Establecimientos:** son los locales **declarados en el RUC**, cada uno con código (001, 002…) y dirección. Se dan de alta en el RUC, no en el timbrado.
  - **Puntos de expedición:**
    - se crean en Marangatu **dentro de cada establecimiento**;
    - el sistema les asigna el código (001, 002…);
    - pueden crearse desde la misma solicitud de timbrado.
  - **Timbrado electrónico:**
    - al solicitarlo en Marangatu (Facturación y Timbrado → Solicitudes → Documentos Electrónicos → Generar) se elige el **establecimiento**, los **puntos de expedición** y, **para cada punto**, los **tipos de documento** habilitados (factura, nota de crédito, nota de débito…);
    - al aprobarse llegan el timbrado y el CSC por el buzón Marandu.
  - **Numeración:**
    - el número del documento es `establecimiento-punto-número` (001-002-0000045);
    - el número de 7 dígitos corre **por timbrado, establecimiento, punto y tipo de documento**, hasta 9.999.999.
  - **CDC y XML:**
    - el establecimiento (`dEst`) y el punto (`dPunExp`) van dentro del CDC y del grupo del timbrado (`gTimb`);
    - deben coincidir exactamente con lo aprobado en Marangatu, o SIFEN rechaza el documento.
- **Cómo está hoy la app:**
  - **Configuración:** la empresa tiene **un solo** establecimiento y **un solo** punto (`establishment`, `point`), cargados en el alta (paso 2) y editables en la ficha de la empresa.
  - **Numeración:** el timbrado guarda los tipos y el próximo número de cada tipo, pero **no** por establecimiento ni por punto.
  - **Uso:** la empresa los aplica al número del documento, al CDC y a la inutilización.
  - **Consecuencias:**
    - no se puede tener más de un punto (por ejemplo, dos cajas o dos vendedores emitiendo);
    - cambiar el establecimiento en la ficha cambiaría los números y los CDC siguientes sin control.
- **Propuesta:**
  1. **Establecimientos en la empresa, como en el RUC:**
     - lista con código, nombre (opcional) y dirección;
     - se cargan al dar de alta la empresa;
     - una vez usados en un timbrado activo no se modifican, solo se dan de baja.
  2. **Puntos de expedición y tipos dentro del timbrado.** Cada timbrado tiene sus **habilitaciones**: establecimiento → puntos → tipos habilitados en cada punto → próximo número de cada tipo. Por ejemplo:
     - 001 / 001: factura, nota de crédito, nota de débito;
     - 001 / 002: factura, nota de crédito.
  3. **Mismas reglas que el cambio 2:**
     - **Cargado:** se puede corregir todo.
     - **Activo:** bloqueado. Solo se puede **agregar** un punto o un tipo que se habilitó después en Marangatu; queda en la auditoría y nunca se quita.
     - **Dado de baja:** definitivo.
  4. **Numeración por timbrado + establecimiento + punto + tipo.** La inutilización pide establecimiento, punto, tipo y rango.
  5. **Punto de cada usuario:**
     - el admin asigna a cada funcionario su punto de expedición (por ejemplo, Caja 1 = 001-001, Caja 2 = 001-002);
     - si tiene más de uno, lo elige al emitir;
     - el punto en uso se ve arriba, junto a la empresa.
  6. **Dirección en el KuDE y el XML:** la del **establecimiento** donde se emite.
  7. **Alta guiada (Admin):**
     - el paso 2 pasa a "Establecimientos" (código y dirección);
     - en el paso del timbrado se cargan los puntos y los tipos de cada uno.
  8. **Ficha de la empresa:**
     - se quita la edición de "Establecimiento y punto";
     - en su lugar, la lista de establecimientos y, dentro del timbrado, sus puntos.
  9. **Migración:** el establecimiento y el punto que hoy tiene cada empresa pasan a ser la primera habilitación de su timbrado. Los números siguen desde donde iban.
- **Relación:** se aplica junto con el **cambio 2** (timbrado protegido), porque cambia la misma estructura.
- **Decidido:** se usan las propuestas.
  - El punto se asigna **por usuario**.
  - Cada punto lleva un **nombre** ("Caja 1", "Caja 2"…) además del código.
  - El KuDE muestra la dirección del establecimiento que emite.
- **Estado:** aplicado el 26/11/2026.
- **Dudas:**
  - ¿El punto de expedición se asigna por usuario (propuesta) o por dispositivo (cada celular o caja es un punto)?
  - Si una empresa tiene varios establecimientos, ¿el KuDE muestra solo la dirección del establecimiento que emite, o también la de la casa matriz? Propuesta: la del establecimiento que emite.
  - ¿Los puntos llevan un nombre interno (por ejemplo, "Caja 1" o "Vendedor Ana") además del código, para reconocerlos fácil?

### 5. Lenguaje de la app según cada tipo de usuario

- **Pedido:** revisar los términos y denominaciones para que sean más neutros y adecuados a cada usuario: admin maestro, admin de la empresa, facturadores y vendedores. Usar un lenguaje propio de una aplicación: menos dirigido (menos órdenes al usuario) y más formal o descriptivo.

- **Diagnóstico (textos actuales):**
  - **Tono dirigido:** unas 140 frases en imperativo con voseo ("Escribí…", "Elegí…", "Tocá…", "Pedile…", "Comunicate…", "Cargalo…"). La mayoría son avisos de error.
    - En el Facturador: 67.
    - En el Admin: 28.
    - En Pedidos: 17.
    - En el núcleo compartido: 30.
  - **Preguntas conversacionales** en el flujo de emisión, copiadas del estilo de una app bancaria: "¿A quién le facturás?", "¿Qué le vendés?", "¿Cómo te paga?", "¿A quién le vendés?".
  - **Términos técnicos que hoy ve el facturador** y no necesita entender:
    - KuDE (58 veces en el Facturador);
    - CDC (44);
    - SIFEN (6);
    - XML (11);
    - "ambiente de prueba";
    - "IdCSC";
    - "módulo";
    - "innominado";
    - "nominación";
    - "simulado/simulación".
  - **Nombres de roles poco claros:** "Admin maestro", "Admin del cliente", "Operador", "Cargador".
  - **Mezcla de nombres para lo mismo:**
    - pedido / nota de pedido;
    - punto de expedición / caja;
    - boleta / factura del servicio;
    - comprobante / documento / KuDE.

- **Qué lee y qué necesita entender cada usuario:**

| Usuario | Qué hace | Qué necesita entender | Qué le sobra hoy |
|---|---|---|---|
| **Admin maestro** (estudio) | Empresas, certificados, timbrados, CSC, ambiente, cobros | Todo el vocabulario técnico y legal (SIFEN, CDC, KuDE, IdCSC, inutilización, XML) | Nada: es el público técnico |
| **Admin de la empresa** (dueño) | Usuarios, cajas, timbrado, productos, preferencias, cuenta del servicio | Timbrado, cajas, tipos de documento, cuenta y vencimientos | IdCSC, ambiente, XML, SIFEN, "módulo" |
| **Facturador** (cajero) | Emitir, cancelar, notas de crédito, consultar | Cliente, productos, condición, número de factura, aprobada o rechazada | KuDE, CDC, SIFEN, XML, "innominado", "simulación" |
| **Vendedor** (notas de pedido) | Cargar notas, enviar el PDF, compartir el QR | Cliente, productos, nota, enviar | "Cargador", "QR del pedido" como algo técnico |

- **Propuesta:**
  1. **Tono general: descriptivo e impersonal.**
     - Los botones y títulos usan acciones en infinitivo o sustantivos: "Emitir factura", "Agregar producto", "Cerrar sesión".
     - Los avisos describen la situación en lugar de ordenar:
       - "Falta el RUC del cliente" en lugar de "Escribí el RUC";
       - "El PIN debe tener de 4 a 6 números" en lugar de "El PIN tiene que tener…";
       - "Disponible para el administrador de la empresa" en lugar de "Pedile al estudio que…".
     - Los textos de ayuda son demostrativos: "La factura se envía por correo al aprobarse".
  2. **Pasos del flujo con títulos en lugar de preguntas:**
     - "¿A quién le facturás?" → **Cliente**;
     - "¿Qué le vendés?" → **Productos**;
     - "¿Cómo te paga?" → **Condición de venta**;
     - "Revisá antes de emitir" → **Revisión**.
     - Debajo de cada título va una línea descriptiva corta.
  3. **Glosario único.** El mismo término en toda la app, con su versión simple para quien no es técnico:

| Concepto | Admin maestro | Admin de empresa, facturador y vendedor |
|---|---|---|
| KuDE | KuDE | Factura (PDF) o "documento" |
| CDC | CDC | Código de control |
| Aprobación de SIFEN | Aprobado por SIFEN | Aprobada por la DNIT |
| Punto de expedición | Caja (punto 001-002) | Caja |
| Ambiente de prueba / producción | Ambiente de prueba / producción | Modo de prueba / (nada en producción) |
| Módulo | Módulo | Función contratada |
| Innominado | Innominado | Consumidor final sin datos |
| Nominación | Nominación | Identificar al comprador |
| Inutilización | Inutilización | (no lo ve) |
| Boleta de pago | Factura del servicio | Cuenta del servicio |
| Pedido | Nota de pedido | Nota de pedido |
| Simulado / simulación | Simulado (prueba) | (no se muestra) |

  4. **Nombres de roles:**
     - Admin maestro → **Administrador general**;
     - Operador → **Operador del estudio**;
     - Admin del cliente → **Administrador de la empresa**;
     - Facturador → **Facturador**;
     - Cargador → **Vendedor**.
  5. **Un archivo de textos compartido** (`shared/textos.js`) con:
     - el glosario;
     - los mensajes comunes;
     - la versión de cada término según el rol.

     Así el lenguaje queda igual en las tres apps y se cambia en un solo lugar. También deja preparada una futura traducción.
  6. **Alcance:** pantallas, botones, avisos, mensajes de error y ayudas de las tres apps. El KuDE y el PDF no cambian, porque sus leyendas las exige la DNIT.

- **Decidido (se aceptan todas las propuestas):**
  - **Trato:** frases **impersonales** siempre que se pueda; si hace falta dirigirse al usuario, **usted**. Se deja el voseo.
  - **Roles:** Administrador general, Operador del estudio, Administrador de la empresa, Facturador, Vendedor.
  - **Emisión:** títulos cortos (Cliente, Productos, Condición de venta, Revisión) en lugar de preguntas.
  - **Admin de la empresa:** términos simples, con el técnico entre paréntesis donde haga falta, por ejemplo "Código de control (CDC)".

- **Análisis ampliado: más cosas que cambian en lo que ven los usuarios**
  1. **Nombres de las apps** (pantalla de inicio del celular y título):
     - Admin → **Administración**;
     - Facturador → **Facturación**;
     - Pedidos → **Notas de pedido**.
  2. **Pestañas de abajo:**
     - Facturador "Nueva" y Pedidos "Nuevo" → **Emitir** y **Nueva nota**;
     - Admin "Panel" → **Inicio**;
     - Facturador "Pedidos" → **Notas** (igual que en Pedidos).
  3. **Estados con nombre completo y uniforme:**
     - Factura "Pendiente" → **Pendiente de envío**;
     - "Rechazada" (factura) y "Rechazado" (nota de pedido) → **Rechazada** en las dos;
     - "Activo · vencido" → **Vencido**;
     - "De baja" y "Dado de baja" → **Dado de baja** en las dos;
     - "Sin compartir" y "Compartido" → **No enviada** y **Enviada**;
     - tipos de documento no disponibles: "Próximamente" → **No disponible**, con el motivo.
  4. **Títulos de pantallas y secciones:**
     - "Últimos comprobantes" → **Últimos documentos**;
     - "KuDE" (sección del detalle) → **Documento**;
     - "Vista previa" → **Revisión**;
     - "Respaldo" y "Respaldo completo" → **Copia de seguridad**;
     - "Cola de envíos a SIFEN" → **Envíos pendientes a SIFEN** (solo el administrador general).
  5. **Ventanas que hoy preguntan en voseo:**
     - "¿Con qué caja emitís?" → **Seleccionar caja**;
     - "¿Cómo te llamás?" → **Nombre del vendedor**;
     - "Crear admin maestro" → **Crear administrador general**;
     - "Nominar la factura" → **Identificar al comprador**.
  6. **Mensajes de "simulación":** hoy aparecen sueltos ("(simulado)", "1103 … (simulación)", "La aprobación de SIFEN es simulada").
     - Se reemplazan por un **único aviso de "Modo de prueba"**, visible arriba mientras la empresa esté en prueba.
     - Los mensajes quedan limpios, por ejemplo "Rechazada por la DNIT: número de timbrado no vigente".
  7. **Botones uniformes:**
     - **Cancelar** para salir sin guardar (hoy se mezclan "Volver", "Cancelar" y "Cerrar");
     - **Guardar** para confirmar datos;
     - el verbo exacto para acciones definitivas: **Emitir**, **Dar de baja**, **Eliminar**.
  8. **Pantallas vacías:** frase corta y uniforme, por ejemplo "Sin documentos emitidos" o "Sin notas de pedido", y un botón con la acción principal.
  9. **Avisos de error:** describen qué falta o qué está mal y, si corresponde, cómo seguir. Por ejemplo:
     - "Falta la fecha de inicio del timbrado";
     - "El RUC no es válido: el dígito verificador no corresponde".
  10. **Avisos de éxito:** en participio y breves: "Cliente guardado", "Factura emitida", "Nota de pedido enviada".
  11. **Pantallas de ingreso y bloqueo:**
      - sin emojis: se usa un ícono de la app;
      - "¿Olvidaste el PIN? Pedile al admin maestro…" → **"Para recuperar el PIN, contacte al administrador de la empresa."**
  12. **Fechas y horas:** formato único `26/11/2026 09:09`, de 24 horas (hoy mezcla "p. m." y "·").
  13. **Abreviaturas de tipos** (FE, NC, ND, AF, NR):
      - en listas, solo para el administrador general;
      - para los demás, el nombre corto: "Factura", "Nota de crédito", etc.
  14. **Textos para lectores de pantalla y accesibilidad:** con el mismo tono impersonal.
  15. **Auditoría:** nombres de las acciones uniformes y en impersonal, por ejemplo "Factura emitida", "Ingreso", "Cierre de sesión", "Timbrado dado de baja".
  16. **Documentación** (README y guías): mismo glosario y mismos nombres de roles.

- **Relación:** el **cambio 6** (qué funciones ve cada usuario) toca las mismas pantallas. Conviene **aplicar el 5 y el 6 juntos**: se revisa cada pantalla una sola vez.
- **Estado:** aplicado el 27/11/2026.
- **Tamaño:** mediano a grande. Toca casi todos los textos de las tres apps, pero no cambia cómo funcionan. Se prueba revisando pantalla por pantalla.


### 6. Vista enfocada por usuario: qué ve, qué controla, qué le sirve y qué no

- **Pedido:** analizar a fondo lo que ve y lo que puede cambiar cada usuario y tipo de usuario, qué controla, qué le sirve y qué no, para que cada uno tenga una **vista enfocada en su función**.

#### 6.1 Cómo está hoy (relevamiento)

| Usuario | App que usa | Qué ve hoy | Qué puede cambiar hoy |
|---|---|---|---|
| **Administrador general** | Administración (y Facturación) | Panel con alertas de todas las empresas, empresas, usuarios, auditoría, tarifas. En Facturación ve todo y descarga el XML. | Todo |
| **Operador del estudio** | Administración | Panel, empresas asignadas, usuarios, auditoría. Ve la sección "Plan y cobros" (sin editar). | Datos técnicos, CSC y usuarios de sus empresas. Ya **no** timbrados (cambio 2). |
| **Administrador de la empresa** | Facturación | Lo mismo que el facturador, más Preferencias, Usuarios, Boletas y los botones de timbrados | Timbrados, productos, preferencias, logo, usuarios de su empresa |
| **Facturador** | Facturación | Inicio con **el total facturado de toda la empresa**, historial de **todas las cajas y usuarios**, y en Ajustes: Empresa, Timbrados, **Certificado y ambiente (IdCSC)**, Productos, Clientes, **Respaldo (descargar y restaurar todos los datos)** | Emitir, cancelar, notas de crédito y débito, remisión, nominación, recibir y rechazar notas de pedido, clientes |
| **Vendedor** | Notas de pedido (sin usuario) | Sus notas, clientes, catálogo, copia de seguridad | Sus notas y clientes |
| **Modo un dispositivo** (sin usuarios) | Facturación | Todo | Todo |

#### 6.2 Problemas encontrados

1. **El facturador ve y puede hacer demasiado:**
   - el total facturado de toda la empresa;
   - los documentos de todas las cajas;
   - datos técnicos (certificado, IdCSC, ambiente);
   - y puede **descargar y restaurar la copia de seguridad de toda la empresa**: se lleva todos los datos o los pisa.
2. **El administrador de la empresa no tiene "su" lugar:**
   - usa la misma pantalla que el cajero, con más secciones mezcladas en Ajustes;
   - no tiene un resumen del negocio (ventas por caja, por usuario o por mes), ni auditoría de su empresa.
3. **Hueco de permisos:** el administrador de la empresa gestiona timbrados, pero **no puede crear cajas** (eso está solo en Administración, donde no entra). Tampoco puede inutilizar números.
4. **El operador del estudio** quedó sin una función clara después del cambio 2: no gestiona timbrados, no da de alta empresas y ve montos de cobro que no le corresponden.
5. **Permisos de todo o nada:** no se puede limitar a un facturador, por ejemplo para que no cancele o que solo vea lo suyo.
6. **El vendedor** podría quedar en la lista de ingreso de Facturación aunque no factura.
7. **Pestañas iguales para todos** dentro de cada app, aunque cada rol usa cosas distintas.

#### 6.3 Propuesta: una vista por rol

**A. Administrador general (estudio) · app Administración**
- **Inicio:** tablero del estudio.
  - Alertas por empresa (timbrado, certificado, rechazos, envíos atrasados).
  - Cobros: deuda, vencidos y suspendidos.
  - Altas en curso.
- **Pestañas:**
  - **Inicio**.
  - **Empresas**.
  - **Cobros** (nuevo: todo lo de planes, pagos y facturar el servicio, que hoy está dentro de cada empresa).
  - **Usuarios**.
  - **Más**: auditoría, tarifas, copia de seguridad general y perfil.
- **Controla:**
  - empresas, alta guiada, certificados, ambiente y CSC;
  - timbrados, cajas e inutilización (puede actuar en nombre de la empresa);
  - usuarios del estudio y de las empresas;
  - tarifas, precios, descuentos y pagos;
  - XML.
- **No necesita:** nada fuera de su alcance. Es el único que ve abreviaturas y términos técnicos (cambio 5).

**B. Operador del estudio · app Administración**
- **Función propuesta:** soporte técnico de las empresas asignadas.
- **Inicio:** alertas de **sus** empresas.
- **Pestañas:** Inicio, Empresas (solo las suyas), Más (auditoría de sus empresas, perfil).
- **Controla:**
  - datos de la empresa;
  - CSC;
  - registro del certificado (sin el archivo);
  - usuarios de sus empresas;
  - seguimiento del alta guiada.
- **No ve:** cobros, tarifas ni montos del plan; empresas que no tiene asignadas.

**C. Administrador de la empresa (dueño) · app Facturación, con vista de gestión**
- **Inicio "Mi negocio":**
  - ventas de hoy y del mes, por caja y por usuario;
  - documentos pendientes o rechazados;
  - notas de pedido por facturar;
  - aviso de la cuenta del servicio.
- **Pestañas:**
  - **Inicio**.
  - **Emitir**.
  - **Documentos** (todas las cajas, con filtro por caja y por usuario).
  - **Notas** (si tiene la función).
  - **Gestión**.
- **Gestión** reemplaza a la mitad de Ajustes:
  - **Equipo:** usuarios, sus cajas y sus permisos (ver 6.4).
  - **Cajas y establecimientos** (se trae de Administración).
  - **Timbrados**: cargar, activar, ampliar, dar de baja e **inutilizar números**.
  - **Productos** y **clientes**.
  - **Preferencias del documento**: condición, moneda, pie del documento, formato e impresión.
  - **Cuenta del servicio**: boletas y estado de cuenta.
  - **Actividad**: auditoría de su empresa (quién emitió, canceló, cambió qué).
  - **Copia de seguridad.**
- **No ve:** IdCSC, ambiente, XML ni SIFEN. El certificado aparece solo como aviso si está por vencer ("El certificado de firma vence el …; el estudio lo renueva").

**D. Facturador (cajero) · app Facturación, vista operativa**
- **Inicio "Mi caja":**
  - caja en uso;
  - lo que **él** emitió hoy (cantidad y total);
  - un botón grande **Emitir**;
  - notas de pedido por facturar;
  - si no puede emitir, un solo aviso claro ("No es posible emitir: el timbrado no está vigente. Contacte al administrador de la empresa").
- **Pestañas:** Inicio, Emitir, Documentos (**solo los que emitió él**), Notas (si corresponde), Perfil.
- **Controla:**
  - emitir;
  - enviar y descargar el PDF;
  - recibir y rechazar notas de pedido;
  - cargar clientes al emitir.
- **Ajustes reducido a:** Mi perfil, caja en uso, apariencia e instalar.
- **No ve:**
  - totales de la empresa;
  - documentos de otras cajas (salvo permiso);
  - timbrados (solo el número que sale en el documento);
  - certificado, ambiente e IdCSC;
  - preferencias;
  - usuarios;
  - copia de seguridad;
  - boletas.

**E. Vendedor · app Notas de pedido**
- **Inicio "Mis notas":** pendientes de enviar y enviadas.
- **Pestañas:** Notas, Nueva nota, Clientes, Perfil.
- **Controla:** sus notas y sus clientes, enviar el PDF y compartir el QR.
- **Ajustes:** perfil (nombre), catálogo, apariencia, instalar y copia de seguridad de **sus** notas (sus datos viven solo en su celular).
- **No ve:** nada de facturación.
- No aparece en la lista de ingreso de Facturación.

**F. Modo un dispositivo** (sin usuarios cargados): funciona como **administrador de la empresa**. Así un negocio chico de una sola persona sigue teniendo todo.

#### 6.4 Permisos finos por usuario (los marca el administrador de la empresa)

| Permiso | Facturador (por defecto) | Vendedor |
|---|---|---|
| Emitir facturas | Sí | — |
| Emitir notas de crédito y débito | **No: exclusivo del administrador** | — |
| Emitir remisión y autofactura (si la empresa las tiene) | Sí | — |
| Cancelar documentos dentro del plazo | **No: exclusivo del administrador** | — |
| Ver documentos de otros usuarios | No (ve solo lo que emitió él) | — |
| Ver totales del día de la empresa | No | — |
| Recibir y facturar notas de pedido | Sí | — |
| Cargar notas de pedido | — | Sí |
| Cajas asignadas | Las que marque el admin | — |

Esto amplía lo que ya existe ("funciones por usuario" y "cajas por usuario") y lo reúne en una sola ficha del usuario.

#### 6.5 Matriz final (resumen)

| Función | Adm. general | Operador | Adm. empresa | Facturador | Vendedor |
|---|:-:|:-:|:-:|:-:|:-:|
| Empresas: alta, certificado, ambiente | ✓ | Datos y CSC | | | |
| Cobros, tarifas, descuentos | ✓ | | Ve su cuenta | | |
| Timbrados, cajas e inutilización | ✓ | | ✓ | Ve el activo | |
| Usuarios y permisos | ✓ | Sus empresas | Su empresa | | |
| Emitir facturas | ✓ | | ✓ | ✓ | |
| Cancelar, notas de crédito y débito | ✓ | | ✓ | | |
| Documentos | Todos | Sus empresas | Todos los de la empresa | Solo los que emitió él | |
| Resumen del negocio | Todas | Sus empresas | ✓ | Solo lo suyo | |
| Actividad (auditoría) | ✓ | Sus empresas | Su empresa | | |
| Productos, clientes, preferencias | ✓ | | ✓ | Clientes al emitir | Sus clientes |
| Notas de pedido | | | ✓ | Recibir y facturar | Cargar y enviar |
| Copia de seguridad | General | | Su empresa | | Sus notas |
| XML sin firma | ✓ | | | | |

#### 6.6 Decisiones del usuario

1. **Documentos del facturador:** ve **solo lo que emitió él**.
2. **Cancelar y emitir notas de crédito y débito:** **exclusivo del administrador** (de la empresa y del estudio). El facturador no lo hace. Si un documento suyo necesita corregirse, lo pide al administrador; la app muestra "Para cancelar o corregir, contacte al administrador de la empresa".
3. **Inutilización:** también la hace el **administrador de la empresa**, con PIN y registro en la actividad.
4. **Operador del estudio:** se mantiene como **soporte técnico de sus empresas asignadas**, sin ver cobros ni tarifas.
5. **Cobros:** pestaña propia del administrador general.
6. **Modo un dispositivo:** funciona como **administrador de la empresa**.

- **Estado:** aplicado el 27/11/2026.

- **Relación:** se aplica junto con el cambio 5 (lenguaje), pantalla por pantalla.
- **Tamaño:** grande. Cambia la navegación de las tres apps, el inicio de cada rol y los permisos. Las funciones existentes se reubican; no se pierde ninguna.

### 7. Timbrado unificado: establecimientos y cajas dentro del timbrado, y cuánto controla el contribuyente

- **Pedido:**
  - Unificar en una sola sección el timbrado, los establecimientos y las cajas (puntos de expedición). Las cajas siempre están vinculadas a un timbrado.
  - Se pueden agregar, pero no eliminar. Se dan de baja cuando se da de baja el timbrado.
  - Decidir cuánto control tiene el contribuyente: un cambio indebido puede provocar rechazos de SIFEN y de la DNIT en las facturas emitidas.

- **Cómo está hoy:**
  - **Secciones separadas.** En Facturación (Gestión) y en Administración hay tres: "Cajas y establecimientos", "Timbrados" e "Inutilización".
  - **Cajas sueltas.** Se crean aparte y después hay que "ampliar" el timbrado para habilitarlas. Una caja o un establecimiento se puede **dar de baja por separado**, aunque su timbrado siga activo.
  - **Control del administrador de la empresa.** Hoy puede, con PIN:
    - cargar, activar, ampliar y dar de baja timbrados;
    - crear cajas y establecimientos;
    - inutilizar números.

- **Riesgos de un cambio indebido** (rechazos de SIFEN):
  - Un código de establecimiento o de caja que no coincide con Marangatu → el CDC y el número no corresponden a lo habilitado.
  - Un tipo de documento marcado que no está habilitado → rechazo por tipo no autorizado.
  - Un número de inicio equivocado → números repetidos o saltos sin inutilizar.
  - Una fecha de inicio errónea → documentos emitidos antes de la vigencia.
  - Una dirección del establecimiento distinta a la del RUC → datos del emisor inconsistentes.
  - Dar de baja por error el timbrado activo → se corta la emisión.

- **Propuesta:**
  1. **Una sola sección "Timbrado"**, con esta estructura:
     ```
     Timbrado Nº 12345678 · Activo · desde 01/11/2026
       Establecimiento 001 · Av. Principal 1234, Asunción
         Caja 1 (001-001): Factura 0000014 · Nota de crédito 0000001 · …
         Caja 2 (001-002): Factura 0000002
       Establecimiento 002 · …
       [Ampliar: agregar caja, establecimiento o tipo]   [Inutilizar números]   [Dar de baja]
     Timbrados anteriores (dados de baja) ▸
     ```
     - Desaparece la sección "Cajas y establecimientos".
     - Las cajas y los establecimientos se **cargan dentro del timbrado**: al cargarlo y al ampliarlo, con código, dirección y nombre de la caja.
  2. **Reglas de las cajas y los establecimientos:**
     - Se **agregan** al cargar o ampliar el timbrado. **No se eliminan ni se dan de baja por separado.**
     - Al **dar de baja el timbrado**, sus cajas quedan dadas de baja con él.
     - Al **cargar un timbrado nuevo**, se proponen las cajas del anterior (mismos códigos), para confirmar o ajustar antes de activar.
     - El código y la dirección quedan fijos una vez activo el timbrado. Solo se puede cambiar el **nombre interno** de la caja ("Caja 1" → "Caja mostrador"), porque no va a SIFEN.
     - La asignación de cajas a los usuarios se mantiene entre timbrados, porque usa el código (001-002).
  3. **Doble control antes de activar.** La pantalla de activación muestra un resumen para comparar con Marangatu → Datos del timbrado:
     - número de timbrado;
     - fecha de inicio;
     - establecimientos con su dirección;
     - cajas;
     - tipos y primer número de cada caja.

     Se marca "Coincide con Marangatu" y se confirma con PIN.
  4. **Cuánto controla cada uno.** Tres niveles posibles:

| Acción | Opción A: todo el estudio (más seguro) | Opción B: mixto (propuesta) | Opción C: como hoy |
|---|---|---|---|
| Ver el timbrado, las cajas y los números | Empresa y estudio | Empresa y estudio | Empresa y estudio |
| Cambiar el nombre interno de una caja | Empresa | Empresa | Empresa |
| Asignar cajas a los usuarios | Empresa | Empresa | Empresa |
| Cargar y activar un timbrado | Estudio | **Estudio** | Empresa |
| Ampliar (agregar caja, establecimiento o tipo) | Estudio | **Empresa solicita, estudio aprueba** | Empresa |
| Inutilizar números | Estudio | **Empresa, con PIN** | Empresa |
| Dar de baja un timbrado | Estudio | **Estudio** | Empresa |

     - **Propuesta: opción B.** El estudio, que conoce las reglas de la DNIT, es el único que carga, activa y da de baja. La empresa opera el día a día: nombres, cajas de sus usuarios e inutilización de un salto propio.
     - Las ampliaciones las **solicita** la empresa desde la app (qué caja o qué tipo y desde qué número) y quedan como alerta en el inicio del estudio para aprobarlas.
     - Sin servidor, la solicitud queda en el dispositivo, igual que la boleta. Con la base de datos llegará al estudio como notificación.
  5. **Bloqueos de seguridad**, que ya existen en parte y se refuerzan:
     - no se emite con una caja que no esté habilitada en el timbrado activo;
     - no se emite fuera de la vigencia;
     - un número de inicio menor que uno ya usado se rechaza;
     - las fechas futuras y los tipos no habilitados se avisan antes de activar.
  6. **Administración (estudio):** la misma sección unificada en la ficha de la empresa, con la bandeja de **solicitudes de ampliación** para aprobar o rechazar con motivo.
  7. **Modo un dispositivo** (sin estudio): funciona como hoy, con todo el control y doble confirmación, porque no hay a quién derivar.

- **Decidido (se aceptan las propuestas):**
  1. Nivel de control **B (mixto)**:
     - el estudio carga, activa y da de baja;
     - la empresa cambia nombres de cajas, las asigna a usuarios e inutiliza con PIN;
     - las ampliaciones se solicitan y las aprueba el estudio (ver cambio 8).
  2. Al cargar un timbrado nuevo **se proponen las cajas del anterior** para confirmarlas.
  3. La empresa **mantiene la inutilización**, con PIN.
  4. El **modo un dispositivo** tiene todo el control, con doble confirmación.
  5. **Nuevo:** el control de timbrados va en una **ventana desplegable separada del resto**, que resalte su importancia:
     - en Gestión, una tarjeta propia arriba, con borde y título destacados: "Timbrado: datos autorizados por la DNIT";
     - cerrada, muestra el resumen (número, estado, cajas, próximo número); al tocarla se despliega el detalle completo y las acciones.
  6. **Nuevo:** una **alerta sencilla para el contribuyente** dentro de esa ventana, con este texto: "Estos datos deben coincidir con lo autorizado por la DNIT en Marangatu. Un cambio indebido puede causar el rechazo de las facturas."
     - También se muestran alertas cortas cuando corresponde, por ejemplo "Timbrado sin cajas habilitadas", "Caja sin tipos habilitados" o "Solicitud de ampliación pendiente de aprobación".
- **Estado:** definido. Las solicitudes de ampliación se definen en el cambio 8, antes de aplicar.
- **Tamaño:** mediano. Reorganiza la sección de timbrado en las dos apps. El modelo de datos actual ya vincula las cajas al timbrado, así que no hay migración de datos.
- **Estado:** aplicado el 30/11/2026.

### 8. Solicitud de timbrado y ampliación cargada por el contribuyente (por definir)

- **Idea del usuario:**
  - El contribuyente es quien maneja su Marangatu.
  - Después de pedir el timbrado o la ampliación en Marangatu y de que la DNIT lo **apruebe**, el contribuyente **carga en la app una solicitud con los datos reales autorizados**.
  - La solicitud **le llega al administrador** del estudio, que la revisa. Con eso crea el timbrado o la ampliación o, directamente, **aprueba** y queda **cargado de forma automática**.
- **Primeras ideas para trabajar después:**
  - **Formulario de la solicitud**, con los mismos campos que Marangatu → Datos del timbrado: número, fecha de inicio, establecimientos, cajas, tipos y primer número.
  - **Comprobante:** se adjunta una captura o el PDF de la aprobación de la DNIT, por ejemplo el mensaje del buzón Marandu.
  - **Revisión del estudio:** ve la solicitud junto con lo que ya tiene cargado, con las diferencias resaltadas, y la aprueba o la rechaza con motivo.
  - **Al aprobar,** el timbrado o la ampliación queda cargado y activo automáticamente, con el registro de quién solicitó y quién aprobó.
  - **Sin servidor,** la solicitud solo existe en el dispositivo. El circuito completo (empresa → estudio) necesita la base de datos.
- **Estado:** idea central confirmada por el usuario.
- **Propuesta de detalle:**
  1. **Una sola bandeja "Solicitudes al estudio".** Reúne todo lo que el contribuyente pide al estudio:
     - **timbrado nuevo** (alta o renovación);
     - **ampliación** (caja, establecimiento o tipo);
     - **baja del timbrado** (por ejemplo, cese de actividades);
     - **cancelación de un documento** (cambio 11);
     - **restablecimiento del PIN** (cambio 11; este se pide desde la pantalla de ingreso).
  2. **Quién solicita:** el administrador de la empresa (o el modo un dispositivo).
     - En Facturación → Gestión → ventana **Timbrado**: botones **Solicitar timbrado nuevo**, **Solicitar ampliación** y **Solicitar baja**.
     - En el detalle de un documento: **Solicitar cancelación**.
  3. **Formulario con los datos que autorizó la DNIT,** los mismos de Marangatu → Datos del timbrado:
     - número de timbrado;
     - fecha de inicio;
     - establecimientos (código y dirección);
     - cajas (código y nombre);
     - tipos y primer número de cada caja.

     En una ampliación solo se cargan las cajas o los tipos nuevos. Se muestra el aviso del recargo: "Cada caja adicional suma Gs 15.000 por mes" (cambio 9).
  4. **Comprobante adjunto:** captura o PDF de la aprobación (buzón Marandu o Marangatu), hasta 2 MB.
  5. **Estados de la solicitud:**
     - **Enviada** → **Aprobada** o **Rechazada** (con motivo);
     - mientras no se revise, el contribuyente la puede **anular**.
  6. **Revisión del estudio** (Administración):
     - alerta en **Inicio** y lista en la ficha de la empresa;
     - el administrador general ve la solicitud **al lado de lo que está cargado**, con las diferencias resaltadas, y el comprobante;
     - **aprueba o rechaza con motivo**.
  7. **Al aprobar, se aplica automáticamente:**
     - **timbrado nuevo:** queda cargado y **activo**; el anterior se da de baja por "Cambio de timbrado";
     - **ampliación:** se agregan las cajas o los tipos al timbrado activo;
     - **baja:** el timbrado queda dado de baja con el motivo pedido;
     - **cancelación:** el documento queda cancelado.
     - En todos los casos queda registrado quién pidió, quién aprobó y cuándo, en la Actividad de ambos.
  8. **Aviso al contribuyente** del resultado (aprobada o rechazada con motivo), como la boleta.
  9. **En la demo:** la solicitud viaja si Facturación y Administración están en el mismo dispositivo. Con la base de datos, llegará al estudio como notificación.
- **Dudas:**
  1. ¿Una sola bandeja para todas las solicitudes (propuesta), o solo para timbrados?
  2. Si la solicitud tiene un error, ¿el estudio **solo aprueba o rechaza** (propuesta: el contribuyente corrige y reenvía, porque los datos de la DNIT son su responsabilidad), o puede **corregir** antes de aprobar?
  3. ¿El comprobante adjunto es **obligatorio** para timbrado nuevo y ampliación? Propuesta: sí.
  4. ¿El contribuyente puede **solicitar la baja** de su timbrado? Propuesta: sí, siempre como solicitud.
- **Estado:** aplicado el 30/11/2026 (solicitudes de timbrado nuevo, ampliación, baja y cancelación; la del PIN va con el cambio 11).

### 9. Recargo por punto de expedición (caja) adicional

- **Pedido:** habilitar un punto de expedición nuevo tiene un recargo en la tarifa. Por ahora, **Gs 15.000 por punto de expedición**.
- **Propuesta:**
  - Nuevo concepto en las tarifas: **"Caja adicional"**, Gs 15.000, con la misma lógica que los demás conceptos:
    - editable en Más → Tarifas;
    - con la casilla "Incluido";
    - con precio propio o incluido por empresa;
    - con descuentos aplicables.
  - **El plan base incluye 1 caja.** Se cobra cada caja adicional **habilitada en el timbrado activo** (las dadas de baja no cuentan).
  - **Cobro mensual**, como el usuario adicional. Aparece como línea del cargo del mes: "2 caja(s) adicional(es) × Gs 15.000".
  - **Aviso al pedir una ampliación** (cambio 8): "Cada caja adicional suma Gs 15.000 por mes al servicio".
  - Los meses cerrados no cambian (como el resto de los cargos).
- **Dudas:**
  1. ¿El plan base incluye **1 caja** y se cobra desde la segunda (propuesta), o se cobra cada caja?
  2. ¿El recargo es **mensual** (propuesta) o un **cargo único** al habilitarla, como el alta?
  3. ¿Se cuenta **por caja** (punto de expedición), también cuando está en otro establecimiento? Propuesta: sí, por caja.
- **Estado:** aplicado el 30/11/2026. Decidido: el plan incluye 1 caja; Gs 15.000 por mes por cada caja adicional del timbrado activo, en cualquier establecimiento.

### 11. Acceso del estudio a la Facturación de un contribuyente: privacidad y advertencia

- **Pedido:**
  - Mostrar una advertencia cuando la cuenta del estudio (administrador general u operador) entra a la Facturación de un contribuyente, porque está entrando al espacio de trabajo del contribuyente.
  - Analizarlo desde la privacidad y revisar si ECC dice algo al respecto.

- **Cómo está hoy:**
  - Desde Administración, el botón **"Abrir en el Facturador"** cambia la empresa activa y abre su Facturación sin ningún aviso. Solo queda un registro en la auditoría del estudio.
  - Dentro de la Facturación del cliente, el administrador general:
    - entra como un usuario más;
    - ve todos los documentos, clientes, productos y la actividad;
    - puede emitir, cancelar y emitir notas de crédito en nombre de la empresa.
  - **El contribuyente no se entera:** en su "Actividad" aparece lo que hizo el estudio, pero sin distinguirlo como un acceso externo.

- **Análisis de privacidad:**
  - **Rol del estudio según la Ley 7593/2025:** frente a los datos de los clientes del contribuyente (RUC, nombres, correos, direcciones, montos), el estudio actúa como **encargado del tratamiento**. Solo puede tratarlos para lo que se acordó (servicio técnico y facturación) y con medidas de seguridad.
  - **Principios a respetar:**
    - **finalidad:** se entra para un motivo concreto;
    - **minimización:** se ve solo lo necesario;
    - **transparencia:** el contribuyente sabe que se entró;
    - **responsabilidad:** queda registro de quién entró, cuándo y para qué.
  - **Riesgo:** sin advertencia ni registro visible, un acceso del estudio no se distingue de uno del propio contribuyente. Un error del estudio (emitir o cancelar) quedaría como si lo hubiera hecho la empresa.

- **Qué dice ECC:** no tiene nada específico sobre el acceso de soporte a cuentas de clientes. Sí trae principios generales que aplican:
  - **mínimo privilegio** (solo los permisos necesarios);
  - **revisiones periódicas de accesos**;
  - **defensa en profundidad**;
  - **fallar de forma segura** (los errores no exponen datos);
  - **registro de auditoría**.

  Esos principios son la base de la propuesta.

- **Primera propuesta (reemplazada):** advertencia al entrar, solo lectura y registro visible. El usuario prefirió ir más a fondo.

- **Nueva dirección (decisión del usuario):**
  - **El estudio no entra a la Facturación de un contribuyente.** Solo entran los usuarios de la propia empresa.
  - Desde **Administración**, el estudio puede **controlar, cancelar o anular ciertas acciones**, sin entrar al espacio del contribuyente.
  - Se agrega un **restablecimiento seguro de la contraseña (PIN) para el contribuyente** (el administrador de la empresa), por correo o con una **solicitud formal al administrador general**. A los demás colaboradores los sigue manejando el propio contribuyente, como hoy.

#### 11.1 El estudio fuera de la Facturación del contribuyente

1. **Se quita "Abrir en el Facturador"** de la ficha de la empresa en Administración.
2. **El administrador general y el operador ya no aparecen** en la lista de ingreso de la Facturación de una empresa cliente.
   - **Excepción:** la **empresa del estudio** (la que emite las facturas del servicio), donde el estudio sí factura.
3. La **factura del servicio** se sigue preparando en la Facturación de la empresa del estudio, como hoy.
4. La **descarga del XML sin firma** (hoy solo para el administrador general dentro de la Facturación) pasa a Administración. Se descarga desde la lista de documentos de la empresa, sin entrar a su espacio.

#### 11.2 Qué controla el estudio desde Administración (sin ver el contenido del negocio)

| Acción | Para qué | Cómo |
|---|---|---|
| **Suspender o reactivar la emisión** de la empresa | Falta de pago (ya existe) o seguridad (acceso comprometido) | Con motivo y PIN; la empresa ve el aviso |
| **Bloquear o desbloquear un usuario** de la empresa | Un acceso indebido o una persona que dejó la empresa | Con motivo; la empresa ve quién lo bloqueó y por qué |
| **Timbrados, cajas e inutilización** | Reglas de la DNIT (cambios 2, 4 y 7) | Ya está en Administración |
| **Estado de los documentos** | Soporte: envíos pendientes, rechazos | Solo número, tipo, fecha, estado, monto y motivo del rechazo. **Sin datos del cliente** (nombre, RUC, correo) |
| **Cancelar un documento** | Solo **a pedido formal del contribuyente** | La empresa lo solicita desde su app; el estudio lo ejecuta y queda registrado (ver duda 1) |
| **Restablecer el PIN del contribuyente** | Recuperación de acceso | Ver 11.3 |

- Todo lo que hace el estudio queda en la **Actividad** del contribuyente, marcado **"por el estudio"**, con persona, motivo y fecha.

#### 11.3 Restablecimiento seguro del PIN del contribuyente (administrador de la empresa)

- **A quién aplica:** solo al **administrador de la empresa**. Los facturadores y vendedores los sigue manejando el propio administrador desde Gestión → Equipo (ya existe).
- **Opción 1, por correo** (método tradicional; requiere el servidor):
  - en la pantalla de ingreso, **"Olvidé mi PIN"** → se envía un código o un enlace al **correo registrado** de la empresa;
  - **un solo uso**, vence en **15 minutos**, con límite de intentos;
  - con el código se define un PIN nuevo;
  - llega un aviso por correo: "Se cambió el PIN de acceso".
- **Opción 2, solicitud formal al administrador general** (funciona en la demo):
  1. En la pantalla de ingreso, **"Olvidé mi PIN" → "Solicitar al estudio"**. El contribuyente completa RUC, nombre del titular, cédula y un teléfono de contacto.
  2. La solicitud aparece en el **Inicio de Administración** como alerta: "Solicitud de restablecimiento de PIN · [empresa]".
  3. El administrador general **verifica la identidad**:
     - por ahora, por teléfono y con la cédula del titular, que debe coincidir con el titular del RUC o con el representante;
     - más adelante, con la verificación de identidad de la app oficial (O1).
  4. Genera un **PIN temporal**, que el contribuyente **debe cambiar en su primer ingreso**. Vence a las 24 horas si no se usa.
  5. Todo queda registrado (quién pidió, quién aprobó, cuándo) y se muestra en la Actividad del contribuyente.
- **Seguridad general:**
  - el estudio **nunca ve** el PIN del contribuyente (solo genera uno temporal);
  - tras 5 intentos fallidos, el ingreso se bloquea 15 minutos;
  - el PIN temporal no se puede reutilizar.
- **En la demo** (sin servidor):
  - la opción 2 funciona si la solicitud y Administración están en el mismo dispositivo, igual que la boleta;
  - la opción 1 queda en "Previstos para más adelante".

- **Decidido:**
  1. **Cancelar documentos:** el estudio cancela **solo a pedido formal** del contribuyente.
  2. El estudio ve el **estado de los documentos sin datos del cliente**.
  3. Para el PIN temporal se verifica **por teléfono y con la cédula del titular** (por ahora).
  4. **Bloqueo de 15 minutos tras 5 intentos fallidos** para **todos los usuarios**.
  5. El **restablecimiento por correo** pasa a "Previstos para más adelante" (necesita el servidor).
- **Estado:** aplicado el 30/11/2026.
- **Tamaño:** mediano a grande. Toca el ingreso a Facturación, Administración (controles nuevos y solicitudes), la Actividad del contribuyente y la pantalla de ingreso.

### 10. Buenas prácticas tomadas de ECC (revisión del repositorio coronelstudio-ux/ECC)

- **Pedido:** consultar el repositorio ECC para ver qué nos falta y qué podríamos aplicar, ahora en la demo o más adelante en la app final.
- **Qué es ECC:** un conjunto de reglas, agentes, comandos, *hooks* y guías para desarrollar con asistentes de IA. Trae reglas de seguridad, pruebas, flujo de trabajo, accesibilidad, rendimiento, bases de datos y despliegue. No es código de facturación: lo útil son sus **prácticas y listas de control**.

#### 10.1 Qué nos falta hoy (comparado con ECC)

| Tema | ECC recomienda | Nuestra demo hoy |
|---|---|---|
| Pruebas de punta a punta | Playwright versionado en el repo, con datos de prueba, y en integración continua | Hay pruebas de navegador, pero quedan **fuera del repositorio** (en una carpeta temporal) |
| Integración continua | Pruebas automáticas en cada envío (CI) | No hay: las pruebas se corren a mano |
| Pruebas visuales | Capturas en 320, 375, 768, 1024 y 1440 px, en modo claro y oscuro | Solo se revisan 320 y 390 px, a mano |
| Accesibilidad | Revisión WCAG 2.2 AA: teclado, contraste, lectores de pantalla | Sin revisión sistemática |
| Seguridad web | Política de contenido (CSP), escapar todo lo dinámico, revisar el uso de `innerHTML` | Se escapan los datos, pero **no hay CSP** y hay 16 usos de `innerHTML` sin auditar |
| Revisión de clics | Recorrer cada botón para ver que sus efectos no se pisen (*click-path audit*) | No se hizo |
| Decisiones registradas | ADR: un archivo por decisión de arquitectura | Las decisiones están en `cambios-previstos.md` |
| Registro de cambios | CHANGELOG con versiones | Solo los commits |
| Política de seguridad | SECURITY.md: cómo reportar problemas y qué datos se tratan | No hay |
| Verificación antes de entregar | Lista fija: sintaxis, pruebas, búsqueda de secretos y revisión del diff | Se hace, pero sin lista escrita |
| Rendimiento | Medición tipo Lighthouse y límites de peso | Sin medir |

#### 10.2 Propuesta para la demo (ahora)

1. **Llevar las pruebas de navegador al repositorio** (`tests/e2e/`), con un solo comando para correrlas. Se unifican las pruebas de emisión, roles, cajas y timbrados, notas de pedido, boleta y XML.
2. **Integración continua con GitHub Actions:** en cada envío corren `node tests/run.js`, la revisión de sintaxis y las pruebas de navegador. Si algo falla, se ve en GitHub.
3. **Pruebas visuales en varios anchos** (320, 375, 768, 1024 y 1440 px), en modo claro y oscuro, sin desbordes horizontales.
4. **Revisión de accesibilidad básica:**
   - etiquetas de todos los campos;
   - navegación con teclado;
   - contraste de los colores;
   - textos para lectores de pantalla.
5. **Seguridad web de la demo:**
   - política de contenido (CSP) en las tres apps;
   - auditoría de los 16 `innerHTML` para confirmar que todo dato del usuario pasa por `esc()`.
6. **Revisión de recorridos de botones** en los flujos críticos: emitir, cancelar, nota de crédito, activar o dar de baja un timbrado, e inutilizar.
7. **CHANGELOG.md**, con las versiones de cada entrega (lo aplicado en cada cambio de la lista).
8. **Lista de verificación escrita** en `CLAUDE.md`, a cumplir antes de cada envío: sintaxis, pruebas unitarias y de navegador, búsqueda de datos reales o secretos, revisión del diff y subir la versión de la caché.

#### 10.3 Propuesta para la app final

Movida a "Previstos para más adelante" (decisión del usuario).

#### 10.4 Lo que no aplica

- Agentes y comandos para otros lenguajes (Go, Rust, Java, etc.), integraciones con Jira, *trading*, salud y el resto de las herramientas propias de ECC.
- Instalar ECC entero en el proyecto: conviene tomar solo las reglas y listas que nos sirven.

- **Decidido:**
  1. Se aplican las propuestas para la demo.
     - **Primero:** 1 (pruebas en el repositorio), 5 (seguridad web) y 8 (lista de verificación). **Aplicados el 29/11/2026.**
     - **Después:** 3 (pruebas visuales), 4 (accesibilidad), 6 (recorrido de botones) y 7 (CHANGELOG). **Aplicados el 30/11/2026.**
  2. **Sin integración continua:** las pruebas se siguen corriendo a mano.
  3. Lo de la app final pasa a "Previstos para más adelante".
- **Estado:** aplicado (salvo integración continua, que el usuario decidió no usar).

### 12. Ingreso a Facturación por RUC, recordado en el dispositivo

- **Pedido:** hoy Facturación abre siempre una sola empresa (la que quedó activa). Para ingresar debería pedirse el **RUC**; después ese RUC queda **por defecto en el celular**, con la opción de **cambiar de empresa**.
- **Cómo está hoy:**
  - Facturación abre la empresa "activa" del dispositivo, que se fija desde Administración o es la de ejemplo.
  - La pantalla de ingreso muestra los usuarios de esa empresa. No hay forma de elegir otra empresa si el usuario no tiene más de una asignada.
  - El PIN del dispositivo (modo sin usuarios) es uno solo para todo el celular.
- **Propuesta:**
  1. **Primer ingreso en un celular:** pantalla "Ingreso a Facturación" con el campo **RUC** (con dígito verificador, validado con el módulo 11).
     - Si el RUC corresponde a una empresa habilitada, se muestra su nombre para confirmar: "Comercial Ejemplo S.A. · RUC 80012345-0 · Continuar".
     - Si no, un mensaje genérico, para no revelar qué RUC existen: "No se encontró una empresa habilitada con ese RUC".
  2. **Después,** el ingreso normal de esa empresa: usuario y PIN, o el PIN del dispositivo si no tiene usuarios.
  3. **El RUC queda recordado en el celular.** Las próximas veces se abre directo el ingreso de esa empresa, con su nombre y RUC arriba y un enlace **"Cambiar empresa"**.
  4. **Cambiar empresa** (desde la pantalla de ingreso o desde Mi perfil): cierra la sesión y vuelve a pedir el RUC.
     - **Empresas recientes:** si en el celular se usaron varias, aparecen como accesos rápidos (nombre y RUC), con la última por defecto. Se pueden quitar de la lista.
  5. **PIN del dispositivo por empresa:** si un celular usa varias empresas sin usuarios, cada una tiene su propio PIN.
  6. **Administración** no cambia (es del estudio). **Notas de pedido** sigue sin RUC hasta la base de datos: sin servidor, un RUC cargado en otro celular no se puede encontrar.
  7. **Sin servidor (demo):** se encuentran solo las empresas registradas en el mismo dispositivo. Con la base de datos, la búsqueda por RUC será en el servidor.
- **Decidido:**
  1. Se recuerdan **varias empresas recientes**, con la última por defecto.
  2. En la demo se mantiene **un solo PIN del dispositivo** para todo el celular.
  3. Se muestra el **nombre de la empresa para confirmar** antes del ingreso.
  4. **Notas de pedido** espera a la base de datos para pedir el RUC.
- **Estado:** aplicado el 30/11/2026.

### 13. Razón social y estado del RUC desde el padrón de la DNIT

- **Pedido del usuario (06/12/2026):** que al cargar un RUC se completen solos el nombre y los datos útiles, con el mismo servicio que usa el sistema del estudio (`apps-script/padron-ruc.gs` del repositorio `sistema-contribuyentes`), con una o varias claves según convenga.
- **Fuente:** el padrón público de la DNIT (≈ 2 millones de RUC) guardado en el Drive del estudio y consultado por un servicio propio que se actualiza solo cada día. Devuelve razón social, DV y estado (`ACTIVO`, `CANCELADO`, `SUSPENSION TEMPORAL`, `BLOQUEADO`). No hay búsqueda por nombre ni listado: se consulta un RUC por vez.
- **Decidido:**
  1. **Clave propia de Facturación** (`crearClave('facturacion', límite)`), distinta de la de la extensión del estudio, con tope diario bajo. **No va en el código ni en el repositorio:** se carga en cada dispositivo que el estudio quiera habilitar (Admin → Más, o Facturación → Gestión). Si se filtra, se revoca sin afectar a las demás.
  2. Solo viaja el RUC que se escribe, en el cuerpo del pedido (nunca en la URL). Los resultados quedan **en memoria** mientras la app está abierta: no se guardan nombres en el dispositivo.
  3. **Propone, no pisa:** en el alta de empresa se completa la razón social si está vacía; si está escrita y difiere de la de la DNIT, se avisa («tiene que ser igual a la de Marangatu») y se ofrece usar la de la DNIT.
  4. **Advierte, no bloquea:** un RUC `CANCELADO`, `BLOQUEADO` o en `SUSPENSION TEMPORAL`, o que no figura en el padrón, se avisa al elegir el cliente y en la revisión previa a emitir.
  5. **Ingreso por RUC (cambio 12) y Pedidos no cambian:** el mensaje genérico de ingreso es a propósito y no depende del padrón.
  6. Sin conexión, sin configurar o con el servicio caído: la app sigue como siempre, con carga manual.
- **Aplicado:**
  - `shared/padron.js`: cliente (consulta, memoria, configuración por dispositivo, avisos). `FE.classify` toma el nombre y el estado del padrón cuando ya se consultó el RUC.
  - Facturador: al escribir un RUC válido en el paso Cliente aparece el nombre y, si corresponde, el estado; aviso en la revisión; configuración en Gestión.
  - Admin: alta de empresa con la razón social de la DNIT; configuración en Más (admin maestro).
  - Política de contenido: se permite `https://script.google.com` y `https://script.googleusercontent.com` en `connect-src` de **Admin y Facturador** (Pedidos y la página de entrada no lo necesitan y quedan igual).
  - Caché del service worker: `admin-v9a` y `facturador-v15a`.
  - Pruebas: 6 unitarias y la de navegador `padron` (servicio simulado con datos ficticios).
- **Ajuste del 06/12/2026 (0.10.1):** (a) el RUC se puede buscar **sin DV**: la consulta se hace solo al tocar *Buscar en la DNIT*, con Enter o al salir del campo (no tecla por tecla), y el padrón completa el DV y la razón social; (b) se quitó el **estado** del RUC de la pantalla y de los avisos (irrelevante para facturar); se mantiene el aviso de RUC que no figura en el padrón.
- **Para tener en cuenta:** la clave queda guardada en el dispositivo (localStorage) como el resto de los datos de la demo; con la base de datos la consulta pasará al servidor y la clave dejará de estar en el dispositivo.
- **Estado:** aplicado el 06/12/2026.
