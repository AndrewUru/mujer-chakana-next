# Gestión administrativa de membresías

Implementación local del 10 de diciembre de 2026. No se han aplicado migraciones a una instancia remota, utilizado cuentas reales, realizado cobros/cancelaciones reales, ni hecho push o despliegue.

## Auditoría inicial

- Git estaba limpio. No se encontraron instrucciones `AGENTS.md` aplicables al proyecto. Se revisaron las rutas administrativas, de suscripción, de pagos y cron; los consumidores de permisos; los tipos y las migraciones relacionadas.
- `perfiles` es la fuente de acceso: `tipo_plan`, `suscripcion_activa`, `fecha_expiracion` y `paypal_subscription_id`. El alta crea el perfil con un trigger. `rol = 'admin'` autoriza la administración; `requireAdmin` valida el token mediante `auth.getUser` y vuelve a consultar el rol en servidor.
- La interfaz antigua cambiaba únicamente `suscripcion_activa` desde el navegador. Podía dejar un perfil gratuito con acceso activo; no tenía motivo, fecha editable ni historial de cambios de membresía.
- RLS restringe perfiles y recursos; `shop_protect_profile_role` protege rol e identidad. `perfiles_protect_billing` impedía a las usuarias normales cambiar suscripción, pero permitía hacerlo directamente a administradoras. Se mantiene la protección del rol y se endurece la de membresía para exigir el servidor también a administradoras.
- Los archivos Premium privados se autorizan mediante `paid_media_can_read`. Los controles de acceso existentes dependen del booleano de suscripción. Los planes mensual y anual comparten Premium.
- PayPal se verificaba en servidor, pero cancelación, webhook y cron borraban el identificador y podían sobrescribir una edición concurrente. La activación aceptaba también `APPROVED`; ahora exige `ACTIVE`.
- Bizum era un flujo manual sin evidencia persistida del método. No se atribuye un pago Bizum a cuentas históricas por deducción. Las tablas de tienda no constituyen una auditoría adecuada de membresías.
- Las fechas existentes son días UTC, con acceso incluido hasta el vencimiento; el cron diario cierra los accesos vencidos. Se conserva esa convención.
- El repositorio tenía pruebas `node:test` que transpilan TypeScript y Playwright instalado, pero no scripts de test/typecheck ni infraestructura de base de datos local. Se añaden scripts; el motor PostgreSQL de pruebas es opcional, instalado fuera de las dependencias de la aplicación.

## Arquitectura

```mermaid
flowchart LR
  Panel[Comunidad y modal] --> API[API administrativa: sesión, rol y validación]
  API --> PP[Consulta de PayPal, solo lectura]
  API --> RPC[RPC con bloqueo de fila y versión]
  RPC --> Perfil[perfiles: acceso y facturación separados]
  RPC --> Auditoria[membership_audit: antes, después y motivo]
  Webhook[Webhook verificado] --> Sync[RPC de sincronización comercial]
  Cron[Cron autorizado] --> Sync
  Cron --> Expirar[RPC de vencimiento con versión]
  Sync --> Perfil
  Expirar --> Perfil
```

`membership.ts` contiene tipos, validación estricta, cálculo de meses naturales y presentación de estado. El cliente lo utiliza para la vista previa; la API vuelve a validar y calcular el resultado con el perfil leído en servidor. No acepta roles ni campos de perfil arbitrarios.

`membershipServer.ts` reutiliza `supabaseAdmin`, el cliente PayPal y `subscriptionAccess`. Consulta el estado comercial y concentra las llamadas a las funciones de base de datos. `supabaseAdmin.ts` incorpora la protección de importación `server-only`.

La migración añade cinco columnas a `perfiles`: versión, indicador de acceso administrativo, método conocido, estado de PayPal y fecha de comprobación. No convierte datos históricos ni modifica datos personales. `membership_manual` evita que la sincronización comercial sobrescriba el acceso concedido administrativamente; el cron sí puede cerrar un acceso manual cuando vence.

`admin_change_membership` bloquea la fila, comprueba de nuevo el rol administrativo, compara la versión y guarda perfil e historial en la misma transacción. La clave de solicitud hace idempotentes los reintentos; reutilizarla con otro contenido se rechaza. Si falla el historial, se revierte también el perfil. El comportamiento de bloqueo se apoya en [los bloqueos de fila de PostgreSQL](https://www.postgresql.org/docs/15/explicit-locking.html).

La auditoría contiene usuaria, administradora, operación, estado anterior/posterior, motivo, fecha y solicitud normalizada, incluida la referencia de Bizum cuando se declara. No contiene los diarios o notas personales. RLS solo permite leerla a administradoras; las usuarias normales no pueden leerla ni modificarla. Los RPC solo admiten ejecución como `service_role`, exclusivamente desde servidor.

## Flujos administrativos

1. Abrir **Administración → Comunidad**, buscar por nombre/correo y filtrar por plan o estado.
2. Elegir **Gestionar membresía**. El gestor vuelve a leer el perfil y consulta PayPal cuando hay vínculo.
3. Seleccionar gratuito/mensual/anual y activa/inactiva. Gratuito fuerza acceso inactivo y ausencia de fecha. Desactivar un plan Premium conserva el plan y su fecha para poder revisarlos o reactivarlo.
4. Una nueva alta mensual recibe un mes natural; una anual, un año. Cambiar entre mensual/anual conserva la fecha existente, salvo fecha explícita. Una fecha vencida no se convierte implícitamente en un nuevo regalo: hay que ampliarla o establecer otra para activar.
5. **+1/+3/+6/+12 meses** parte del vencimiento vigente, o de hoy si ha vencido. Son alternativas de ampliación, no acumulaciones por cada clic. Los meses cortos y años bisiestos se ajustan al último día válido.
6. Para un regalo, indicar el periodo y su motivo, manteniendo **Sin registrar un pago**. Para Premium indefinido, activar la opción y marcar su confirmación expresa.
7. Para Bizum, elegir **Bizum comprobado por la administradora**, introducir una referencia interna del justificante y el motivo. Es evidencia declarada por una persona; no una integración bancaria ni una suma de ingresos.
8. Revisar **Antes/Después** y confirmar. Los errores conservan el formulario y el identificador de solicitud. Si hay conflicto de versión, cerrar y reabrir para consultar los datos actuales.
9. Consultar el historial en el mismo modal; se pagina de 50 en 50. `Escape`, Tab y restauración del foco utilizan el diálogo modal nativo. Durante el guardado se bloquean los envíos y el cierre.

Los indicadores muestran total, gratuitas, mensuales/anuales activas, vencidas, próximas a vencer en 30 días, concesiones administrativas activas registradas y renovación PayPal según la última comprobación almacenada. Las cuentas antiguas sin procedencia comprobada no se cuentan como concesiones manuales verificadas. No se calculan ingresos.

## PayPal y separación de facturación

- La edición administrativa **no crea suscripciones, cobra ni cancela renovaciones**. Solo consulta PayPal y modifica acceso/auditoría.
- Un vínculo `ACTIVE`, `APPROVED`, `APPROVAL_PENDING`, `SUSPENDED` o no verificable bloquea la edición. Solo `CANCELLED` o `EXPIRED` comprobados permiten editar. Son los [estados de suscripción definidos por PayPal](https://developer.paypal.com/api/subscriptions/v1/definitions/subscription/).
- Cancelar renovación sigue siendo un flujo separado de la usuaria, con confirmación explícita. Se verifica el resultado remoto y se conserva el identificador. El acceso pagado se mantiene; el acceso manual no se altera.
- Webhooks autentican la firma y consultan el estado actual de PayPal, evitando confiar en el estado de eventos tardíos. Incluyen notificaciones de pagos recurrentes. Los avisos de contratos históricos ya terminados no reemplazan un vínculo nuevo.
- Cron, activación, cancelación y webhooks usan las mismas protecciones de versión. Un cron que leyó un vencimiento anterior no revoca una ampliación concurrente. Los errores de PayPal no se convierten en bajas administrativas.
- Antes de crear una suscripción desde el SDK se consulta la elegibilidad en servidor. La activación rechaza sustituir un contrato vigente o un acceso manual activo. Una contratación nueva después de finalizar el contrato anterior requiere la activación explícita de la usuaria; la edición administrativa nunca realiza esa sustitución.
- Las llamadas de PayPal tienen límite de espera. No se hicieron llamadas comerciales reales durante las pruebas.

## Archivos

Nuevos:

- `src/lib/membership.ts`, `src/lib/membershipServer.ts`: dominio y coordinación en servidor.
- `src/app/api/admin/memberships/route.ts`: consulta, historial y guardado.
- `src/app/admin/membership-editor.tsx`: formulario, confirmación e historial.
- `supabase/migrations/202612100001_membership_management.sql`: columnas, auditoría, RLS, trigger y RPC.
- `tests/membership.test.cjs`, `tests/membership-database.cjs`, `tests/membership-browser.cjs`, `tests/membership-build.cjs`.
- Este documento y las capturas en `docs/screenshots/membership*.png`.
- `public/membership-cache-cleanup.js`: elimina respuestas sensibles de cachés de versiones anteriores de la PWA.

Modificados:

- `src/app/admin/page.tsx`, `src/app/admin/admin.css`: integración, filtros, indicadores y estilos.
- `src/app/api/admin/users/route.ts`: campos de membresía y paginación completa de perfiles.
- `src/app/api/suscripcion/activar/route.ts`, `src/app/api/suscripcion/cancelar/route.ts`.
- `src/app/api/paypal/webhook/route.ts`, `src/app/api/cron/suscripciones/route.ts`.
- `src/app/suscripcion/page.tsx`, `src/app/suscripcion/gestionar/page.tsx`, `src/components/PayPalSubscriptionButton.tsx`.
- `src/lib/subscriptionAccess.ts`, `src/lib/supabaseAdmin.ts`, `src/lib/paypal.ts`, `src/types/supabase.ts`.
- `next.config.ts`, `src/types/next-pwa.d.ts`: excluyen las consultas administrativas, de suscripción y de perfiles de la caché PWA, conservando el resto de estrategias.
- `package.json`: comandos de verificación. Sin nuevas dependencias de producción. Next añade las carpetas de tipos de los builds aislados a `tsconfig.json`.

## Verificación y límites

Los tests del navegador interceptan las API con perfiles ficticios; no equivalen a una prueba contra una instancia real de Supabase. Los tests SQL ejecutan la migración real sobre una base PostgreSQL aislada con un esquema mínimo equivalente de perfiles/auth, no sobre una copia de producción.

| Comprobación | Resultado observado |
| --- | --- |
| `npm run lint` | Sin errores ni advertencias de ESLint |
| `npm run typecheck` | Código de salida 0 |
| `npm test` | 44 pruebas aprobadas, 0 fallos |
| `npm run test:memberships:db` | 8 pruebas/subpruebas aprobadas, 0 fallos |
| `npm run test:memberships:browser` | Flujos completos aprobados a 1440 y 390 px, sin errores JavaScript |
| API local sin token | `GET /api/admin/memberships` devuelve 401 |
| Build aislado | Compilación, lint, tipos y 50/50 páginas generadas; código de salida 0 |

Criterios de aceptación cubiertos:

| Criterio | Evidencia |
| --- | --- |
| Gratuito a mensual/anual, ambos cambios entre planes y vuelta a gratuito | Pruebas de dominio y SQL; alta mensual en navegador |
| Activar/desactivar, fechas explícitas y extensiones | Dominio, SQL y ampliación en navegador |
| Sin vencimiento con confirmación expresa | Validación, SQL y navegador en ambos tamaños |
| Febrero, años bisiestos y cambio de año | Pruebas de calendario |
| Sesión y rol administrativo reales | Tests de `requireAdmin`, RPC y respuesta HTTP 401 |
| Protección de auditoría y escritura directa del perfil | Tests con rol SQL `authenticated`, incluidos intentos desde una administradora |
| PayPal activo/no verificable impide editar | API, SQL y bloqueo visible en navegador |
| Webhook tardío y cron concurrente | Estado remoto refetch en test de ruta; versión y acceso manual en SQL |
| Auditoría atómica y datos personales preservados | Fallo provocado de inserción revierte perfil; diario y notas permanecen intactos |
| Prevención de duplicados | Repetición de solicitud SQL, rechazo de payload distinto, doble submit en navegador |
| Búsqueda, filtros, historial y teclado | Playwright: Tab dentro del diálogo, Escape y foco restaurado |
| No cobros/cancelaciones por edición administrativa | La ruta administrativa solo consulta PayPal; pruebas con dependencias simuladas |

Capturas con cuentas ficticias: [panel de escritorio](screenshots/memberships-desktop.png), [panel móvil](screenshots/memberships-mobile.png), [formulario de escritorio](screenshots/membership-form-desktop.png), [formulario móvil](screenshots/membership-form-mobile.png), [confirmación de escritorio](screenshots/membership-editor-desktop.png) y [confirmación móvil](screenshots/membership-editor-mobile.png).

Durante la revisión visual se corrigió el centrado del diálogo; la prueba extendida de Tab detectó la salida hacia la barra del navegador, resuelta con un ciclo explícito de foco. La primera espera de Playwright se ajustó al arranque de Next, y se espera y descarta el aviso de cookies antes de interactuar.

La revisión del service worker detectó que su configuración antigua guardaba respuestas de API pese al encabezado HTTP `no-store`. Se aplica `NetworkOnly` a las rutas sensibles y se retiran sus copias anteriores al activar el nuevo worker. Una prueba verifica tanto la regla como la limpieza selectiva, preservando los archivos estáticos. El despliegue debe incluir el nuevo worker y `membership-cache-cleanup.js`.

Comandos reproducibles:

```powershell
npm run lint
npm run typecheck
npm test
npm install --prefix node_modules/.membership-test-tools --no-save --package-lock=false @electric-sql/pglite@0.6.3
npm run test:memberships:db
npm run test:build:isolated
```

El build aislado ejecuta `next build` con claves falsas y un servidor HTTP local que sirve un catálogo vacío de solo lectura. El primer `npm run build` con un dominio ficticio inaccesible compiló y pasó tipos, pero falló en el prerender de `/aprende` por falta de artículos. El servidor de fixture permite verificar también esa fase sin consultar producción. La advertencia de Browserslist sobre su base antigua es preexistente.

Para Playwright, en una terminal:

```powershell
$env:NEXT_PUBLIC_SUPABASE_URL='https://membership-test.invalid'
$env:NEXT_PUBLIC_SUPABASE_ANON_KEY='test-anon-key'
$env:SUPABASE_SERVICE_ROLE_KEY='test-service-key'
$env:NEXT_BUILD_DIR='.next-membership-test'
npm run dev -- --port 3108
```

En otra terminal, `npm run test:memberships:browser`. El test bloquea dominios externos e intercepta las API; genera capturas de escritorio (1440 px) y móvil (390 px). No utilizar una sesión de producción para estas pruebas.

## Migración y despliegue

1. Revisar y respaldar el esquema de la instancia de destino. Confirmar las migraciones anteriores, especialmente `shop_is_admin`, protección de rol y de facturación. No inferir el estado real de Supabase a partir del repositorio.
2. En un entorno de pruebas, aplicar **una vez** `202612100001_membership_management.sql` mediante el mecanismo habitual de migraciones de Supabase o el editor SQL. Es una transacción aditiva; no borra tablas ni filas.
3. Desplegar este código en ese entorno, con `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` y `CRON_SECRET` configuradas. La clave de servicio nunca lleva prefijo `NEXT_PUBLIC_`.
4. Si se prueba PayPal, usar exclusivamente credenciales y planes de Sandbox coherentes con `PAYPAL_API_BASE`, además de su webhook. Los identificadores de plan actuales y los precios se han conservado; no mezclar planes live y credenciales sandbox.
5. Verificar con cuentas ficticias una modificación real, lectura tras recarga, auditoría, rechazo de usuaria normal y cron. Confirmar la configuración diaria del cron y la entrega del webhook.
6. Solo con autorización, coordinar migración y despliegue de producción. **No comenzar a conceder accesos manuales hasta que todo el código nuevo esté desplegado**: los escritores antiguos no conocen la separación de acceso y facturación. Durante la transición, el botón administrativo antiguo queda bloqueado por el trigger.
7. No revertir a los escritores antiguos de PayPal/cron después de empezar a usar concesiones manuales. Ante un problema, deshabilitar temporalmente la edición y corregir hacia delante, conservando perfiles y auditoría.

Pendiente externo: aplicación remota de la migración, despliegue autorizado y prueba integrada con un proyecto Supabase de pruebas y PayPal Sandbox. No se dispone de una instancia remota de prueba autorizada en esta tarea.

Riesgos operativos: la revocación por vencimiento conserva la dependencia del cron diario de la aplicación; una tarea detenida puede prolongar el booleano de acceso. El estado comercial mostrado en la lista es la última comprobación almacenada; el modal vuelve a consultar antes de permitir cambios. Los datos históricos sin evidencia permanecen como «No consta» y requieren revisión humana cuando corresponda.
