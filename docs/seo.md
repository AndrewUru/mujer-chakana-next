# SEO de Ginergética

## Dominio y páginas públicas

El dominio canónico es `https://www.ginergetica.com`. `src/lib/seo.ts` centraliza
la identidad y la creación de títulos, descripciones, canónicas y tarjetas sociales.
La portada, `/manual`, `/recursos`, `/suscripcion`, `/maiku`, los cuatro reinos
(`/maiku/agua`, `/tierra`, `/fuego`, `/aire`), `/red-rubi` y `/guias` tienen metadatos
propios y están en el sitemap. Los reinos se generan en el build y cualquier otro
devuelve 404. `/mi-camino` muestra la selección de cada cuenta y lleva `noindex`.
La portada usa un título absoluto con la marca (la plantilla del layout no se aplica
a ella) y contiene datos estructurados `WebSite` con su `Organization` como `publisher`.

`next.config.ts` redirige permanentemente `/register` a `/auth/register` y las
peticiones al dominio sin `www` a su equivalente con `www`, conservando ruta y consulta.
Si el proveedor de hosting tiene una redirección del dominio anterior a Next.js,
hay que comprobar también allí que sea permanente: la configuración de la aplicación
no puede cambiar una respuesta emitida antes por el proveedor.

## Indexación y recursos

- `/robots.txt` permite rastrear el HTML y anuncia `/sitemap.xml`. Solo excluye `/api/`.
- Las zonas de cuenta, administración, diario, perfil, ciclo, rituales y gestión de
  suscripción llevan `noindex, nofollow`. No se bloquean en robots.txt para que los
  buscadores puedan leer esa instrucción. Esto no sustituye a la autenticación.
- El sitemap contiene las cuatro páginas públicas y los recursos activos visibles
  con la clave anónima de Supabase. No inventa fechas de modificación.
- El servidor solo envía los campos descriptivos de los recursos al HTML. La lectura
  admite instalaciones sin las columnas opcionales de portada o arquetipo y filtra
  explícitamente los campos antes de serializarlos. Nunca usa una clave de servicio
  ni incluye las URL de archivos en el HTML público.
- Las fichas públicas muestran título y descripción desde el servidor; la autorización
  y la carga del archivo continúan en el cliente con la sesión existente.
- Un ID de formato inválido devuelve un 404 real. Si Supabase no devuelve un registro
  anónimamente, no se puede distinguir entre uno privado por RLS y uno inexistente:
  esa URL se sirve con `noindex`, conservando la consulta autenticada del cliente.
  Si tampoco existe para esa sesión, la navegación termina en `/recursos/no-disponible`,
  que devuelve 404 en una petición de documento. No se publica ese ID en el sitemap.
- Los errores de conexión con Supabase no se convierten en falsos 404 ni en sitemaps vacíos.

La biblioteca carga también sus tarjetas públicas desde el servidor. Los planes
pueden consultarse sin sesión; el pago es por Bizum y los botones de PayPal solo se
cargan, tras comprobar la cuenta, si `NEXT_PUBLIC_PAYPAL_ENABLED` es `true`. No se han cambiado los importes ni la lógica de aprobación del pago.

## Artículos (/aprende)

Los artículos viven en la tabla `articulos` (migración `202612060001_articulos.sql`) y
se editan en `/admin/aprende`. Flujo: borrador → en revisión → publicado. Solo lo
publicado es legible sin sesión, y solo sus columnas públicas: las notas de revisión y
quién aprobó nunca salen del admin. Al publicar, la base de datos registra quién aprobó
y cuándo; la dirección de un artículo ya publicado no se puede cambiar.

- Firma por defecto: **Samarí Luz**. No usar "Samari": es el nombre del asistente de IA.
- `/aprende` y cada artículo se regeneran cada 5 minutos (ISR): un cambio publicado
  tarda como máximo eso en verse. Sin artículos publicados, `/aprende` lleva `noindex`.
- Cada artículo emite `Article` (autora como `Person`, fechas de publicación y de
  modificación del contenido) y `BreadcrumbList`; el índice, `CollectionPage`.
- El sitemap incluye `/aprende` y los artículos con su fecha de modificación real.
- El Markdown lo interpreta `src/lib/articles/markdown.tsx` como elementos React: no
  admite HTML y los enlaces solo pueden ser rutas internas o `https://`.
- El editor muestra comprobaciones orientativas (búsqueda en título, descripción y
  primer párrafo; longitudes; subtítulos; enlaces internos).

## Verificación local

Con los demás servidores Next detenidos:

```sh
node scripts/verify-seo.mjs
npx tsc --noEmit
npm run build
```

La prueba de integración inicia Next en el puerto 3100 y una API local con datos
ficticios. Comprueba HTML, metadatos, sitemap, robots, redirecciones, estados 404,
ausencia de URL de archivos premium en el HTML y acceso de una sesión simulada.
No escribe datos en Supabase ni realiza pagos. `SEO_TEST_PORT` permite cambiar el puerto.

## Después del despliegue

1. Comprobar redirecciones y metadatos en el dominio de producción.
2. Verificar la propiedad en Google Search Console mediante DNS o, si se usa una
   etiqueta HTML, configurar `GOOGLE_SITE_VERIFICATION` con el valor real y desplegar.
   Sin ese valor no se emite ninguna etiqueta de verificación de ejemplo.
3. Enviar `https://www.ginergetica.com/sitemap.xml` e inspeccionar una URL de cada tipo.
4. Comprobar qué recursos permite leer anónimamente la política RLS. Si se necesitan
   más fichas públicas, crear una vista de metadatos o una política específica;
   no hacer públicos los archivos premium para resolver el SEO.
5. Medir Core Web Vitals en producción y revisar posteriormente cobertura,
   impresiones y clics. La implementación no garantiza posiciones ni indexación.
