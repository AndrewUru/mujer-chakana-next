# Actualización Maikú del 29 de noviembre de 2026

La implementación conserva el menú principal y las rutas actuales, con nombres revisados, según la decisión de Andrés. Maikú, Red Rubí, Mi Camino, Guías y privacidad se abren desde la biblioteca y Mi espacio. Los cambios están en el repositorio; las tres migraciones nuevas todavía no se han aplicado al servicio remoto.

## Criterio de implementación

Los documentos son requisitos y referencias de producto, no instrucciones para ejecutar acciones externas. La reunión delimita los cambios inmediatos; la columna E de `04-TEXTOS` aporta el texto final y la columna G aporta notas. Las celdas vacías, pendientes y comentarios entre paréntesis no se publican como copy. Los documentos 00 y 02 fijan el vocabulario; 04-F define la independencia de los ritmos. El mapa de cuatro secciones queda sustituido por la decisión expresa de conservar el menú actual.

Las extracciones consultables están en `sources/`. `editorial.json` conserva las filas y `editorial-applied.json` registra sustituciones automáticas iniciales; este último no es una certificación exhaustiva de todas las revisiones manuales. Los arquetipos originales no se reescriben: las discrepancias Aire/Fuego de la hoja editorial necesitan decisión de Dirección.

## Cambios disponibles en código

- Mi Centro: configuración visible, registro directo, enlace al arquetipo del día, mini galería semanal, reino y recorrido legibles, prácticas por reino.
- Configuración: lunar, menstrual o ambos; fecha y duración opcionales; ciclo irregular; observación corporal voluntaria; siete caminos editables y eliminables; intención y recorrido independiente. Guardar vuelve a Mi Centro.
- Luna astronómica, observación corporal y recorrido de 28 días calculados por separado. No se infiere ovulación ni se reinicia un periodo automáticamente. La fecha civil se calcula en la zona horaria configurada.
- Recomendaciones de reino: observación corporal declarada hoy, si existe; en otro caso, Luna exterior. El motivo es visible. Los enlaces directos de prácticas respetan el acceso actual; la biblioteca permite explorar alternativas. Mi Camino filtra sus recursos sin inferir edad ni maternidad.
- Biblioteca: filtros combinables por reino, camino, tema, formato, acceso y favoritos. Un solo registro por recurso, sin duplicar archivos por programa o reino.
- Diario: registro sin IA por defecto; reflexión opcional. Acceso preparado al imprimible y exportación de perfil, preferencias y registros.
- Maikú: plantilla común de los cuatro reinos y catálogo de programas; Red Rubí autónoma, activación opcional y agenda; Guías con filtros por país, idioma y modalidad y vigencia de certificación.
- Administración: clasificación y preparación de recursos, estados editoriales, versiones, recuperación de clasificación como borrador, previsualización autenticada, convocatorias y fichas de Guías. La edición de archivos sigue en el gestor existente. Conflictos de versión impiden sobrescribir una clasificación más reciente.
- Favoritos sincronizados por usuaria, con importación de los antiguos favoritos locales. Si aún no existe la tabla nueva, se mantiene el almacenamiento local.
- Asistente identificado como virtual, marco doctrinal explícito y contexto que distingue presencia lunar de recorrido. Los modelos y contratos comerciales existentes se conservan.
- Movimiento reducido: no se monta WebGL en Mi Centro; escena del Moonboard limitada a 30 fps. Se conserva el control de pausa.

## Datos, permisos y compatibilidad

| Área | Persistencia | Acceso |
|---|---|---|
| Perfil y plan | `perfiles`, existentes | Se conservan las políticas y protecciones de facturación existentes |
| Experiencia | `preferencias_ciclicas`, nueva | Lectura propia; escritura exclusivamente mediante RPC autenticado |
| Guardado | `guardar_experiencia` | Actualiza perfil y preferencias en una transacción; usa `auth.uid()` y no acepta cambios comerciales |
| Recursos | `recursos`, ampliada | Mantiene sus permisos anteriores y añade una restricción editorial |
| Historial | `recurso_versiones`, nueva | Solo administración; copia anterior al editar |
| Programas y Guías | `catalogo_maiku`, nueva | Lectura pública de publicados; escritura administrativa |
| Favoritos | `recurso_favoritos`, nueva | Solo la propietaria |
| Diario | `registros`, existente | Conserva permisos y borrado existentes |

El primer paso de migración fija la fecha histórica del recorrido antes de permitir editar la fecha menstrual. Desactivar el seguimiento borra la configuración corporal actual y la fecha de perfil, sin borrar entradas históricas del diario. La exportación de privacidad comprende perfil descriptivo, preferencias y registros; no equivale a una exportación completa de cuenta, compras o conversaciones.

Los nuevos datos íntimos no se envían a programas, reservas ni catálogos comerciales. La reflexión de IA es una acción voluntaria. El chat mantiene el contexto de los seis registros recientes cuando la usuaria conversa con el asistente.

## Patrimonio comprobado y archivos pendientes

La instantánea de solo lectura contiene **28 arquetipos y 8 recursos**, con sus identificadores. Se descargaron **70 de 72 archivos referenciados**, 216.657.425 bytes, con SHA-256 individual. Dos enlaces antiguos devolvieron 404 y no tienen sustituto identificado en los buckets de recursos consultados:

| Recurso | Identificador | Archivo antiguo |
|---|---|---|
| Diario lunar mensual | `486cb2e6-fa03-4db2-babe-4df9e9f389a9` | `/pdfs/manual-moonboard.pdf` |
| Guía de Activación Rubí | `a88a899c-e03e-428d-8e58-c7a7ebc4d0f5` | `/pdfs/guia-chakana.pdf` |

La migración marca esos archivos como pendientes solo si mantienen esas URLs. Conserva las fichas y derechos; el visor muestra el estado pendiente en lugar de cargar un PDF roto. Cuando se reciba un archivo correcto, se sustituye en Recursos y se marca «Archivo disponible y comprobado» en Patrimonio.

El archivo local está en `.next-maiku-backup/`, excluido de Git. Incluye URLs de contenido; debe custodiarse como copia privada. No es una copia completa de usuarios, facturación ni de toda la base de datos. La verificación detecta correctamente los dos archivos ausentes: no se declara una restauración completa.

Para repetir el archivo en una carpeta distinta y evitar sobrescribir esta evidencia:

```powershell
node scripts/maiku-snapshot.mjs .next-maiku-backup-fecha
node scripts/maiku-backup-assets.mjs .next-maiku-backup-fecha
node scripts/maiku-verify-backup.mjs .next-maiku-backup-fecha
```

El primer script requiere las variables de Supabase del servidor; solo lee. Los siguientes descargan y verifican, sin escribir en ningún servicio remoto.

## Estado del plan de desarrollo

«Implementado» significa código local y pruebas indicadas; no significa publicado ni aprobado por Dirección.

| ID | Estado y cierre necesario |
|---|---|
| T01 | Repositorio e infraestructura inventariados. Importes de proveedor y mantenimiento pendientes de presupuesto real. |
| T02 | Modelo y políticas del repositorio revisados. Auditoría completa de políticas instaladas y cuentas reales pendiente en staging. |
| T03 | 28 arquetipos, 8 fichas y 70 archivos exportados. Faltan los 2 archivos indicados. |
| T04 | Hashes verificados y migraciones probadas en PostgreSQL aislado. Falta restauración integral de producción en staging. |
| T05 | Pruebas aisladas de PostgreSQL y navegador con datos ficticios. No existe un proyecto remoto de staging nuevo. |
| T06 | Asistente revisado: identidad, fuentes, contexto, límites y separación comercial. Facturación real pendiente. |
| T07 | Menú confirmado por Andrés; revisión del conjunto por Dirección pendiente. |
| T08 | Ficha ampliada y gestor implementados. Requiere migraciones. |
| T09 | Relaciones múltiples y taxonomías implementadas. Clasificación de contenido adicional pendiente de edición. |
| T10 | Versiones, publicación y previsualización implementadas para administradoras. Roles editoriales distintos de admin pendientes de definición. |
| T11 | Biblioteca y filtros implementados; las ocho fichas se conservan. |
| T12 | Adaptado a la decisión de conservar el menú actual; nuevos espacios enlazados sin cambiar rutas antiguas. |
| T13 | Registro directo y configuración visibles implementados. |
| T14 | Catálogo administrable implementado, sin convocatorias inventadas. |
| T15 | Campo y validación HTTPS implementados. Faltan destinos reales de reserva/inscripción. |
| T16 | Derechos comerciales preservados y comprobados en fixtures. Validación de cuentas históricas reales pendiente en staging. |
| T17 | Pruebas móvil/escritorio; aprobación de Dirección pendiente. |
| T18 | Siete caminos voluntarios, persistencia y eliminación implementados. |
| T19 | Plantilla de cuatro reinos implementada. |
| T20 | Luna, cuerpo y recorrido independientes implementados y probados. |
| T21 | Sin menstruación, datos ausentes y ciclos irregulares implementados. |
| T22 | Prioridad corporal declarada/exterior, explicación y filtros de acceso implementados. No hay estimación clínica automática. |
| T23 | Camino de la Belleza enlazado con catálogo contextual. Faltan programas y ritos publicados. |
| T24 | Red Rubí, acceso a Activación y agenda implementados. Falta el archivo válido y las convocatorias reales. |
| T25 | Identidad del asistente y marco 00/02 implementados. Revisión doctrinal humana pendiente. |
| T26 | Privacidad, exportación y borrado de configuración actual implementados. Borrado integral de cuenta y auditoría legal de retención no incluidos. |
| T27 | Pruebas técnicas disponibles; piloto y aprobación pendientes. |
| T28 | Directorio y filtros implementados. Faltan Guías, certificaciones verificadas y reservas reales. |
| T29 | Se conserva la verificación de suscripciones PayPal en servidor existente. Nuevas compras de programas no integradas: falta proveedor/contrato. |
| T30 | Integración académica y sesiones pendiente de sistemas y contratos de acceso. |
| T31 | Favoritos sincronizados implementados y probados. |
| T32 | Analítica comercial nueva no activada. Faltan eventos, finalidad y destino acordados; no se exportan datos íntimos. |
| T33 | Regresión local, RLS, fixtures y archivo con hashes. Falta ensayo completo de rollback remoto y de integraciones nuevas. |
| T34 | Documentación local preparada. Publicación y aceptación pendientes. |

## Validación y comandos

Las pruebas de navegador interceptan todas las operaciones de Supabase y generación de mensajes del cliente; no crean usuarias, diarios, favoritos ni convocatorias reales. Las lecturas públicas del servidor continúan siendo de solo lectura. PostgreSQL se prueba con PGlite y roles independientes; no reproduce por sí solo toda la configuración del proyecto remoto.

```powershell
node --test tests/experience-domain.test.cjs
# Instalar @electric-sql/pglite en el entorno de pruebas o indicar su ruta:
$env:PGLITE_MODULE_PATH='ruta/al/modulo/@electric-sql/pglite'
node tests/experience-database.cjs
$env:NEXT_BUILD_DIR='.next-maiku-review'
npm run dev -- --port 3129
# En otra terminal:
$env:TEST_BASE_URL='http://localhost:3129'
node tests/experience-browser.cjs
```

Los casos cubren fechas locales, horario de verano, cambio de periodo, 16 combinaciones interior/exterior, ausencia de datos, aislamiento de usuarias, guardado atómico, favoritos sin duplicación, derechos de plan, borradores ocultos, registro sin IA y navegación a 375/1280 px. Las capturas se guardan en la carpeta temporal `maiku-experience-review`.

## Publicación por etapas

1. Preparar un proyecto de staging con el esquema real y datos de prueba; obtener copia completa de base de datos y almacenamiento y demostrar restauración. No confundir la copia de catálogo con ese respaldo.
2. Verificar que existen las migraciones anteriores, `shop_is_admin()`, los roles y las políticas actuales. Aplicar en orden `202611290001_experience.sql`, `202611290002_catalogue.sql`, `202611290003_editorial.sql` mediante el sistema de migraciones. No ejecutar dos veces manualmente las políticas.
3. Desplegar este código en staging y repetir la prueba con cuenta gratuita, mensual, anual y administradora; revisar publicaciones, archivos, zonas horarias y derechos históricos.
4. Incorporar los cuatro PDFs definitivos, audios semanales pendientes, imprimible, Activación Rubí, textos finales y destinos de programas. El catálogo permite hacerlo sin cambiar código.
5. Tras la revisión del resultado, publicar migraciones y código de forma coordinada. El setup nuevo requiere el RPC; antes de aplicar la migración informa de que no puede guardar. No publicar solo el frontend.
6. Verificar lectura/guardado y accesos reales después del despliegue. Conservar el respaldo y el despliegue anterior.

Para revertir una publicación editorial, recuperar su clasificación en Patrimonio y guardarla como borrador. Para revertir código, conservar las tablas nuevas: no eliminarlas ni copiar masivamente `recorrido_inicio` sobre `fecha_inicio`. El frontend antiguo confundía esas fechas y no es un rollback funcional completo para nuevas cuentas lunares. La vuelta al esquema anterior requiere una transformación revisada sobre la copia y un ensayo previo.

## Costes y mantenimiento

Servicios observados en el código: Next.js/Vercel, Supabase Auth/Postgres/Storage, OpenAI y PayPal. No se crearon suscripciones ni servicios nuevos. Las tarifas y consumos reales no se deducen del código y deben completarse desde facturación.

El chat mantiene un límite de 40 solicitudes/hora y 450 tokens de salida; la reflexión, 12/hora y 180 tokens. Los contadores dependen de la función existente `consume_rate_limit`; su comportamiento actual permite continuar si falla el contador, por lo que no constituye un tope de gasto garantizado. El proveedor recibe `store: false`; esto no sustituye la revisión de su política de retención. No se invocó el modelo de pago durante las pruebas.

La revisión editorial periódica debe comprobar vigencia de certificaciones, destinos de reserva, archivos y contenido publicado. Los datos íntimos no deben añadirse a enlaces, campañas ni catálogos.
