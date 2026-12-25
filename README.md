# Papelito — Amigo secreto (PWA)

Aplicación web progresiva en español diseñada para organizar intercambios de regalos (amigos secretos) en Costa Rica, con estética festiva propia, asignaciones privadas atómicas, temas por ocasión y listas de deseos seleccionables.

[![CI](https://github.com/kennethgeo/papelito/actions/workflows/ci.yml/badge.svg)](https://github.com/kennethgeo/papelito/actions/workflows/ci.yml)

**Estado: corte de alojamiento realizado el 2 de noviembre de 2026.** Dirección pública: [papelitocr.pages.dev](https://papelitocr.pages.dev). Pages envía las peticiones al Worker que ejecuta la aplicación. El titular desactivó Netlify; se verificó HTTP 404 en la dirección anterior. Los cron de Cloudflare están activos: retención diaria a medianoche de Costa Rica y recordatorios cada hora entre 09:00 y 17:59, con un tope de envíos por ejecución. Quedan pendientes la primera ejecución real y una prueba autenticada completa con Google, correo y passkeys. Las passkeys y las suscripciones Web Push deben registrarse de nuevo en el origen nuevo. La base exclusiva tiene 27 tablas de aplicación; las migraciones se verifican antes de ejecutarse. Las funciones y sus límites están en [SIGUIENTE_TANDA.md](SIGUIENTE_TANDA.md); las recomendaciones restantes están en [PENDIENTES_PRODUCTO.md](PENDIENTES_PRODUCTO.md).

El estado del corte, los límites gratuitos y la reversión están en [CLOUDFLARE_MIGRATION.md](CLOUDFLARE_MIGRATION.md); la arquitectura de la URL corta está en [CLOUDFLARE_PAGES.md](CLOUDFLARE_PAGES.md). Reactivar Netlify requiere desactivar primero los cron de Cloudflare para evitar tareas duplicadas.

Operación diaria: publicación, verificación, reversión y tareas programadas en [docs/OPERACION.md](docs/OPERACION.md); migraciones en [docs/MIGRACIONES.md](docs/MIGRACIONES.md); pruebas y sus límites en [docs/PRUEBAS.md](docs/PRUEBAS.md); dependencias en [docs/DEPENDENCIAS.md](docs/DEPENDENCIAS.md); decisiones y funciones pendientes en [docs/PROPUESTAS.md](docs/PROPUESTAS.md).

Para probar la demo con **Node.js 24**:

```bash
npm ci
npm run dev -- --hostname 127.0.0.1 --port 3040
```

Abrí [la demo local](http://127.0.0.1:3040/?mode=demo). Funciona con datos de ejemplo y sin credenciales. Para habilitar cuentas y persistencia real, seguí la guía de conexión y completá las variables de `.env.example` en un archivo `.env.local` privado.

---

## 1. Arquitectura técnica

- **Frontend & Server:** Next.js 16 (App Router + Turbopack), React 19, TypeScript en modo estricto.
- **Alojamiento:** Cloudflare Workers. `vinext` empaqueta la app para el Worker `papelitocr`; el proyecto Pages `papelitocr` sirve `papelitocr.pages.dev` y reenvía cada petición al Worker por service binding. El Worker privado `papelitocr-jobs` ejecuta retención y recordatorios (`cloudflare/scheduler.ts`). Las fotos se reducen con el binding `IMAGES`. No se usa KV. En Workers, las consultas individuales van por HTTP de Neon y cada transacción abre y cierra su propia conexión dentro de la petición.
- **Seguridad web:** cabeceras `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` y `Content-Security-Policy-Report-Only` (`next.config.ts`); `no-store` en `/api/`, `/auth/` y `/unirse/`. El proxy de `/api/auth/*` rechaza sesiones revocadas y falla cerrado si no puede comprobarlas.
- **Estilos:** CSS propio con variables de diseño, mobile-first desde 320 px, safe-areas de pantalla y tipografías autoalojadas con licencia abierta (`Bricolage Grotesque` y `Source Sans 3` bajo SIL OFL 1.1).
- **Firma visual:** Papelito, con ilustraciones vectoriales propias de sobres y notas, paleta ciruela `#46245D`, violeta `#7043A2`, amarillo `#F7D85B`, lila `#EDE5F5`, blanco `#FFFEFC` y verde `#D8E5C5`. Ver `DIRECCION_VISUAL.md`.
- **Autenticación & Persistencia:**
  - **Neon PostgreSQL** (`@neondatabase/serverless`) exclusivo en servidor (`server-only`) con transacciones SQL explícitas (`BEGIN` / `COMMIT` / `ROLLBACK`) y bloqueos por fila (`FOR UPDATE`).
  - **Neon Auth — Managed Better Auth** (`@neondatabase/auth`) para autenticación SSR con correo y contraseña (`signIn.email`, `signUp.email`, recuperación de contraseña y verificación OTP condicional) y Google OAuth mediante petición `POST` segura (`authClient.signIn.social`). La aceptación de Términos y Consentimiento Informado se registra en base de datos una sola vez por cuenta y versión legal después de autenticarse.
  - **Autorización por fila en repositorios de servidor:** cada participante aprobado solo puede consultar su propio papelito asignado en la versión activa del sorteo y los deseos que su destinatario haya vinculado explícitamente al intercambio.
  - **Protección de tokens de invitación:** la base de datos almacena únicamente el hash SHA-256 (`token_hash`) para validación pública y el texto cifrado AES-256-GCM (`encrypted_token`) con clave derivada en servidor (`INVITATION_TOKEN_SECRET` o `NEON_AUTH_COOKIE_SECRET` de al menos 32 caracteres) para que el organizador recupere su enlace activo. Si se rota el secreto de servidor, los tokens anteriores no se descifran y el organizador puede generar un enlace nuevo desde la interfaz («Renovar enlace»).
  - No se simulan credenciales ni resultados de red: cuando las variables externas no están configuradas, la aplicación informa con honestidad y mantiene disponible el modo demostración (`/?mode=demo`).
- **Algoritmo de sorteo:** un solo círculo aleatorio con todo el grupo (nadie le regala a quien le regala, ni se cierran grupos más chicos), con azar criptográfico (`crypto.randomInt`). Si las restricciones no permiten ese círculo, el sorteo se rechaza con un mensaje claro; hasta 16 personas la imposibilidad es exacta y en grupos más grandes la búsqueda está acotada. Antes, un matching bipartito (Kuhn y condición de Hall) detecta si alguien queda sin pareja posible. La regla se aplica a los sorteos nuevos; los ya hechos no se modifican.
- **PWA:** Web App Manifest (`manifest.webmanifest`), iconos propios (SVG y PNG 192/512), `apple-touch-icon`, y Service Worker (`sw.js`) con pantalla offline (`offline.html`) que protege los datos privados impidiendo su almacenamiento en cachés públicas.

---

## 2. Comandos de desarrollo y verificación

```bash
# Ejecutar verificación estricta de tipos TypeScript
npm run type-check

# Ejecutar linter oficial ESLint 9
npm run lint

# Ejecutar pruebas unitarias del algoritmo de sorteo importando el módulo real
npm run test:draw

# Ejecutar pruebas de integración de backend contra PostgreSQL real (PGlite, NODE_ENV=test)
npm run test:backend
npm run test:selected

# Aplicar o verificar de forma segura el esquema public en Neon usando DATABASE_URL_UNPOOLED
npm run db:migrate

# Probar conectividad real, esquema y CRUD transaccional con ROLLBACK en Neon (sin dejar filas residuales)
npm run test:neon

# Compilación de producción con Turbopack y Partial Prerendering
npm run build

# Bundle de Workers, prueba en workerd y comprobación de configuración (sin publicar)
npm run build:vinext
npm run test:workerd
npm run deploy:vinext -- --dry-run
npm run check:cloudflare:jobs

# Endurecimiento (PGlite) y concurrencia (PostgreSQL real temporal)
npm run test:hardening
npm run test:concurrency

# Navegador sobre next start y sobre workerd
npm run test:e2e
npm run test:e2e:workerd
```

La lista completa y lo que cada suite no demuestra están en [docs/PRUEBAS.md](docs/PRUEBAS.md).

---

## 3. Esquema SQL en Neon PostgreSQL

La migración oficial de producción para Neon PostgreSQL se encuentra en:
`neon/migrations/20261016_init_papelito_neon.sql`

*(La migración inicial de referencia histórica de Supabase se conserva en `supabase/migrations/` únicamente como archivo documental pasivo).*

Las migraciones posteriores son aditivas. Desde el 2 de noviembre de 2026 se registran en `papelito_schema_migrations` con su SHA-256; un archivo ya aplicado no se puede editar. El orden, la compatibilidad y la recuperación están en [docs/MIGRACIONES.md](docs/MIGRACIONES.md).

Tablas incluidas en `neon/migrations/20261016_init_papelito_neon.sql`:
- `profiles`: perfil público (`user_id` de texto compatible con Better Auth, `alias`, `full_name`, `avatar_color`).
- `consent_records`: bitácora auditable de aceptación y revocación (`revoked_at`) de términos y privacidad con versión explícita.
- `exchanges`: grupos de intercambio con fechas, cierre de inscripción evaluado en zona horaria `America/Costa_Rica`, presupuesto, moneda (`CRC`/`USD`), tema y `current_draw_version`.
- `invitations`: enlaces criptográficos sin texto plano (`token_hash` SHA-256 + `encrypted_token` AES-256-GCM), revocación (`revoked_at`), expiración y control atómico de cupos (`use_count` / `max_uses`).
- `memberships`: participantes por intercambio (`pending`, `approved`, `rejected`) y bandera `is_organizer`.
- `exclusions`: restricciones direccionales configuradas por el organizador entre miembros aprobados antes del sorteo.
- `draw_versions` y `assignments`: historial versionado de sorteos y pares protegidos (`giver_id` $\neq$ `receiver_id`, biyección garantizada; un solo círculo en los sorteos nuevos).
- `wishes`, `wish_selections` y `gift_purchases`: deseos personales, selección explícita por evento y reserva confidencial por parte del donante asignado.
- `privacy_requests`: solicitudes de exportación o eliminación de datos (derechos ARCO).

---

## 4. Guía de conexión: Neon CLI + Migración + Google OAuth + Cloudflare

> **Regla de aislamiento:** Este repositorio está vinculado mediante `.neon`, `neon.ts` y `EXPECTED_NEON_CONFIG` exclusivamente al proyecto dedicado de **Papelito** en Neon (`org-solitary-voice-24830396` / `spring-frog-51248337`, AWS PostgreSQL 18 `free_v3`, rama `production` `br-royal-tooth-b4ru7kif`, endpoint directo `ep-frosty-hall-b42n8gmw.c-6.us-east-2.aws.neon.tech`, base `neondb`). No reutilices ni conectes bases de datos de otras aplicaciones.

### Paso 1: Provisionar servicios con Neon CLI y aplicar migración
El repositorio incluye `neon.ts` (`auth: true`). El vínculo `.neon` es local y está excluido de Git. En una copia nueva del repositorio, después de autenticar la CLI, ejecuta `neon link --org-id org-solitary-voice-24830396 --project-id spring-frog-51248337 --branch production -y` para crear ese vínculo y descargar las variables privadas.

1. Autentica la CLI oficial de Neon en tu máquina:
   ```bash
   neon login
   ```
2. Provisiona los servicios declarados en `neon.ts` (`postgres` y `auth`) y sincroniza las variables en `.env.local`:
   ```bash
   neon deploy
   ```
3. Revisa tu archivo `.env.local` (basándote en `.env.example`) y asegúrate de definir:
   - `DATABASE_URL`: conexión **pooled** (`ep-frosty-hall-b42n8gmw-pooler.c-6.us-east-2.aws.neon.tech/neondb`) para el runtime de la aplicación.
   - `DATABASE_URL_UNPOOLED`: conexión **directa** (`ep-frosty-hall-b42n8gmw.c-6.us-east-2.aws.neon.tech/neondb`, sin `-pooler`) requerida para migraciones DDL.
   - `NEON_AUTH_BASE_URL`: URL base de Neon Auth (Managed Better Auth).
   - `NEON_AUTH_COOKIE_SECRET`: secreto aleatorio de al menos 32 caracteres (`openssl rand -hex 32`).
   - `INVITATION_TOKEN_SECRET`: secreto aleatorio de al menos 32 caracteres para el cifrado de tokens de invitación en servidor (`openssl rand -hex 32`).
4. Ejecuta la migración verificada sobre Neon:
   ```bash
   npm run db:migrate
   ```
   - Verifica que `.neon` apunte exactamente al proyecto y rama autorizados de Papelito y valida que tanto `DATABASE_URL` como `DATABASE_URL_UNPOOLED` correspondan exclusivamente al host directo `ep-frosty-hall-b42n8gmw.c-6.us-east-2.aws.neon.tech` y base `neondb`, rechazando esquemas `public` ajenos o parciales.
   - Si `public` está vacío, aplica `neon/migrations/20261016_init_papelito_neon.sql` dentro de una transacción; si existe el esquema anterior, aplica `20261017_retention_and_lifecycle.sql`; si las 12 tablas ya tienen sus columnas esperadas, realiza `no-op` sin ejecutar `DROP`, `TRUNCATE` ni `DELETE`.
5. Verifica la conectividad real y el esquema con la prueba transaccional no destructiva:
   ```bash
   npm run test:neon
   ```
   - Reutiliza `validateMigrationUrls` antes de cualquier consulta para exigir el par `DATABASE_URL` / `DATABASE_URL_UNPOOLED` del endpoint autorizado, usa el cliente real (`src/lib/db/client.ts`), ejecuta operaciones CRUD de `profiles` y `wishes` dentro de `dbTransaction`, fuerza `ROLLBACK` y comprueba `0` filas residuales para sus UUID de prueba. *(Nota: esta prueba valida SQL y transacciones en Neon; no sustituye la prueba E2E interactiva de Google OAuth en navegador).*

### Paso 2: Google OAuth propio — configurado

El proyecto independiente de Google Cloud es `papelito-costa-rica`, con audiencia externa en producción y cliente web «Papelito Web». El ID y el secreto están guardados en Neon Auth, fuera del repositorio. El callback autorizado es exactamente:

```text
<NEON_AUTH_BASE_URL>/callback/google
```

Este flujo usa redirección de servidor; no necesita agregar orígenes JavaScript del navegador. Los destinos de regreso de la app se autorizan por separado en Neon Auth: `http://127.0.0.1:3040`, `http://localhost:3040` y `https://papelitocr.pages.dev` (producción). `https://papelitocr.netlify.app` era el origen anterior: revisar si sigue en la lista y retirarlo cuando ya no se necesite para la reversión documentada. Al añadir un dominio propio, actualizar sus destinos exactos y la marca de Google; no usar comodines. Google puede mostrar `neon.tech` por el host del callback: publicar la audiencia no equivale a verificar una marca con dominio propio.

La recuperación por enlace y la verificación obligatoria por OTP se probaron con entrega real confirmada por el titular. El remitente propio se deja pendiente por su decisión; actualmente se usa el proveedor compartido de Neon.

### Paso 3: Despliegue en Cloudflare (actual)

La publicación es automática: cada push a `main` pasa por `verify` y solo entonces el job `deploy-web` de `.github/workflows/ci.yml` publica el Worker `papelitocr`, verifica rutas y versión y, si falla, muestra cómo revertir. Las tareas programadas se publican con el flujo manual `Cloudflare scheduled jobs`. Los secretos (`DATABASE_URL`, `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET`, `INVITATION_TOKEN_SECRET` y, si se usan, `PUSH_VAPID_*`) viven en Cloudflare; `PAPELITO_APP_URL` y `NEXT_PUBLIC_APP_URL` usan `https://papelitocr.pages.dev`. Sin ese origen, las passkeys se rechazan en producción en lugar de adivinar un dominio. Detalles en [docs/OPERACION.md](docs/OPERACION.md) y [CLOUDFLARE_MIGRATION.md](CLOUDFLARE_MIGRATION.md).

### Histórico: despliegue anterior en Netlify (solo para la reversión documentada)
El proyecto incluye `netlify.toml` preconfigurado con Node 24, servidor Next.js (SSR/App Router, sin export estático), cabeceras de seguridad y `Cache-Control: no-store` para `/api/*`, `/auth/*` y `/unirse/*`.
1. Conecta el repositorio en **Netlify** (`Add new site -> Import an existing project`).
2. En **Site configuration -> Environment variables**, define:
   - `DATABASE_URL`: cadena de conexión PostgreSQL **pooled** (`-pooler`) de Neon para el runtime.
   - `DATABASE_URL_UNPOOLED`: cadena de conexión PostgreSQL **directa** (sin `-pooler`) si ejecutas migraciones desde CI/CD.
   - `NEON_AUTH_BASE_URL`: URL base de Neon Auth.
   - `NEON_AUTH_COOKIE_SECRET`: secreto aleatorio de al menos 32 caracteres (`openssl rand -hex 32`).
   - `INVITATION_TOKEN_SECRET`: secreto aleatorio de al menos 32 caracteres para el cifrado de tokens de invitación en servidor (`openssl rand -hex 32`).
   - `NEXT_PUBLIC_APP_URL`: URL pública HTTPS de tu sitio en Netlify (ej. `https://papelito-cr.netlify.app`).
3. Ejecuta el despliegue (`npm run build`).

---

## 5. Textos legales y privacidad (Costa Rica — Ley N.° 8968)

La aplicación incluye borradores funcionales informativos accesibles públicamente en `/terminos`, `/privacidad`, `/consentimiento` y `/almacenamiento`, diseñados bajo los principios de separación de consentimiento, minimización de datos y derechos ARCO en Costa Rica. Antes de operar públicamente con usuarios reales, el titular del despliegue debe completar la identidad jurídica y el domicilio del responsable y revisar los textos. El nombre público es Papelito Costa Rica y el correo de soporte/privacidad es kennethgeo97@gmail.com. La configuración está en `src/lib/legal/constants.ts`. Estos textos constituyen borradores operativos y no representan una certificación legal.

## Operación de privacidad y retención

### Eliminar un intercambio desde la aplicación

La persona organizadora **actual** puede abrir el detalle → «Administrar intercambio» → «Cerrar o eliminar» (al final del menú) → «Eliminar intercambio», tanto para grupos abiertos como sorteados o cerrados. La pantalla enumera el impacto, exige escribir el nombre exacto y marcar una confirmación irreversible. El servidor verifica una sesión iniciada en los últimos 15 minutos, la organización actual, el nombre, el estado y el número total de miembros dentro de una transacción. Si alguno cambió, se rechaza y hay que actualizar el detalle. La eliminación usa las claves foráneas `ON DELETE CASCADE` para datos del grupo; una edición vinculada queda con `previous_exchange_id = NULL`. Se conservan las cuentas y listas personales de deseos de otros participantes. Se intenta borrar la copia privada local del navegador del organizador. Las copias de otros dispositivos y los respaldos siguen sus propios plazos; ver `/privacidad`.

**Diferencia con cerrar:** «Finalizar» y «Cancelar» revocan invitaciones y conservan el historial 12 meses. «Eliminar» quita inmediatamente el grupo de la base activa para todos sus miembros y no se puede deshacer. No se registra un inventario adicional de nombres o asignaciones tras eliminarlo. La versión legal `2026-10-31.1` vuelve a solicitar consentimiento vigente. `npm run test:lifecycle` verifica permiso, confirmación, sesión reciente, cambios entre vista y operación, cascadas, edición vinculada y conservación de deseos personales. El piloto debe comprobar la experiencia con usuarios y dispositivos reales antes de decidir si publicarla.

El organizador puede finalizar un intercambio sorteado, cancelar uno activo o transferir la organización a otro participante aprobado. El cierre revoca invitaciones y registra `closed_at`. El Worker privado `papelitocr-jobs` elimina diariamente, a medianoche de Costa Rica, los grupos cerrados hace 12 meses (meses calendario), junto con sus datos dependientes. Las cuentas y listas personales tienen un ciclo separado. No hay un endpoint HTTP público para ejecutar esta tarea; su resultado queda en los registros del Worker (`retention-cleanup`). Antes del corte esta tarea era una Scheduled Function de Netlify; su código se conserva para la reversión.

La solicitud de baja en Mi cuenta exige un ingreso en los últimos 15 minutos, frase y confirmación expresa. La pantalla explica y pide autorización antes de transferir grupos activos o cancelar grupos sin otros aprobados. **Registrar una solicitud no borra inmediatamente la cuenta:** el operador debe revisar y procesar las solicitudes dentro del plazo indicado en la política.

```bash
npm run privacy:delete -- --list
npm run privacy:delete -- --request-id UUID
npm run privacy:delete -- --request-id UUID --execute
```

El segundo comando simula sin cambios. El tercero borra primero el usuario y sus sesiones mediante la CLI oficial de Neon; confirma su ausencia y elimina sus datos de la app en una transacción. Requiere `neon login` vigente y las variables locales de la base exclusiva de Papelito. Un fallo de Auth conserva la solicitud y los datos. Si Auth se eliminó pero falla la transacción posterior, se puede reintentar el mismo request-id. Una solicitud antigua que todavía organiza grupos activos con terceros se bloquea: revisar su impacto y transferir primero, o añadir `--confirm-organizer-transfer` de manera consciente.

Los sorteos activos afectados por una baja se invalidan y se borran sus asignaciones; las otras personas conservan sus cuentas. El nuevo organizador debe repetir el sorteo con un motivo registrado. No se escriben ni se borran usuarios de `neon_auth` mediante SQL.

Ver la evidencia y los límites de la comprobación en [CIERRE_FUNCIONAL_VERIFICACION.md](CIERRE_FUNCIONAL_VERIFICACION.md). `npm run test:lifecycle` cubre cierre, permisos, transferencia, reintentos de baja y retención con PostgreSQL aislado, además de las pruebas existentes.

## Preparación del piloto festivo

La creación usa dos pasos y fechas dinámicas. La app agrupa sus lecturas, actualiza al volver o recuperar conexión y permite compartir cada deseo en intercambios específicos. La PWA ofrece ayuda de instalación y actualización sin cachear información privada.

Cada intercambio tiene un nivel que elige quien organiza: «Solo el sorteo» (a quién le toca, presupuesto y fecha), «Con ideas» (suma ideas con fotos y gustos), «Completo» (también mensajes anónimos, encuesta de presupuesto y asistencia) o «A medida» (cada parte por separado). Se elige al crear y se cambia en cualquier momento desde «Cómo funciona este intercambio». Apagar una parte la oculta sin borrar nada; si se cambia después del sorteo, el grupo ve un aviso. Con las ideas apagadas, quien organiza puede indicar dónde se comparten (por ejemplo, un chat del grupo). Con las ideas encendidas, puede hacer que todo el grupo las vea. Quien ya abrió su papelito ve las ideas y gustos de su persona desde el mismo intercambio, sin volver a abrirlo. La tabla `exchange_settings` llega con `20261211_exchange_settings.sql` y se prueba con `npm run test:settings`.

La ampliación del 18 de octubre añade mensajes anónimos entre las personas de una asignación vigente, gustos opcionales, nuevas ediciones con exclusiones del historial vinculado y QR local. Mi cuenta permite activar/desactivar Web Push por dispositivo y enviar un aviso de prueba. El panel y la entrada pública tienen un botón de instalación con alternativa guiada. El registro completo de ideas se conserva en [PENDIENTES_PRODUCTO.md](PENDIENTES_PRODUCTO.md).

`npm run db:migrate` aplica la migración aditiva `20261018_social_and_reminders.sql`, conservando datos y verificando 15 tablas. Web Push utiliza VAPID con claves opcionales propias o derivación HKDF con propósito separado del secreto de invitaciones existente. La clave privada solo se usa en el servidor. `push-reminders` corre cada hora en el Worker privado `papelitocr-jobs`, sin endpoint público. Envía entre 09:00 y 17:59 de Costa Rica, con un tope por ejecución dentro de los límites de Workers Free; lo que no cabe sale en la hora siguiente. Deduplica y retira suscripciones vencidas (ver [docs/OPERACION.md](docs/OPERACION.md)). Las notificaciones no contienen nombres ni mensajes. En iPhone/iPad es necesario abrir una PWA instalada en una versión compatible. La entrega final depende del servicio push y los permisos del dispositivo.

```bash
npm run test:social
```

Esta prueba usa PostgreSQL aislado, comprobación de cifrado Web Push y un transporte simulado: no envía avisos a personas. Comprueba confidencialidad de conversaciones, gustos, tres ediciones sin repetir parejas, fallo explícito ante imposibilidad, límites, consentimiento, deduplicación, retirada de suscripciones vencidas y calendario de recordatorios.

```bash
npm run test:ux
npm run test:journey
npm run test:pwa
npm run build
npx playwright install chromium
npm run test:e2e
```

Las pruebas de navegador arrancan una instancia de producción separada en 3041 sin conexión a servicios reales. Cubren escritorio y teléfonos emulados de 320/390 px. El recorrido de cuatro participantes usa repositorios reales sobre PostgreSQL aislado; la prueba SQL de Neon continúa disponible por separado con rollback. Ver alcance, resultados y el recorrido remoto completado con cuentas ficticias de Auth en [MEJORAS_PILOTO.md](MEJORAS_PILOTO.md). El piloto con personas y teléfonos físicos lo realiza el titular.


Prueba remota opcional (requiere CLI Neon autenticada y la compilación ya generada):

```bash
npm run test:neon:e2e -- --sanitized-clone
```

Crea una copia temporal de Papelito, elimina de ella las cuentas y los datos copiados antes de abrir la app, verifica que quede vacía, ejecuta el recorrido con cuatro cuentas ficticias y elimina la rama. El puerto de esa prueba es 3042; no usa el localhost de trabajo en 3040. No se debe interrumpir el proceso durante la limpieza; la rama también caduca en dos horas.
