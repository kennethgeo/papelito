# Migraciones de base de datos

Papelito usa una sola base Neon PostgreSQL (proyecto exclusivo, ver `README.md`). Los archivos SQL están en `neon/migrations/` y solo se aplican con `npm run db:migrate`, que usa `DATABASE_URL_UNPOOLED` (conexión directa) y valida antes que el destino sea el proyecto, la rama y el host autorizados.

## Cómo decide `db:migrate`

1. **Esquema histórico (hasta el 18 de octubre).** `scripts/db-migrate.mjs` detecta el estado por tablas y columnas, no por un registro: base vacía → `20261016_init_papelito_neon.sql`; esquema anterior → `20261017_retention_and_lifecycle.sql`; después aplica las ampliaciones aditivas `20261018_social_and_reminders.sql` y `20261018_z_selected_features.sql` cuando faltan sus tablas o columnas. Si todo está presente, no hace nada. Nunca ejecuta `DROP`, `TRUNCATE` ni `DELETE` sobre datos.
2. **Migraciones versionadas (desde el 2 de noviembre).** `VERSIONED_MIGRATIONS` lista cada archivo nuevo con las columnas que debe dejar. La tabla `papelito_schema_migrations (name, sha256, applied_at)` registra lo aplicado. Cada migración corre en su propia transacción: si falla o no deja las columnas esperadas, se revierte completa y no se registra.
3. **Archivos inmutables.** Si un archivo ya aplicado cambió (SHA-256 distinto), `db:migrate` se detiene sin tocar nada. Para corregir algo se crea una migración nueva.

Para agregar una migración: crear `neon/migrations/AAAAMMDD_descripcion.sql` aditiva y compatible con PGlite, añadirla al final de `VERSIONED_MIGRATIONS` con sus columnas esperadas y ejecutar las suites (`test:backend`, `test:journey`, `test:lifecycle` y `test:hardening` aplican todos los archivos en orden; `test:concurrency` usa PostgreSQL real).

## `20261102_idempotency_and_limits.sql`

| | |
| --- | --- |
| Cambios | Columnas `client_request_id uuid` (nulas) en `exchanges` y `wishes`; índices únicos parciales `uq_exchanges_client_request (organizer_id, client_request_id)` y `uq_wishes_client_request (user_id, client_request_id)` con `WHERE client_request_id IS NOT NULL`; índices `idx_wishes_user (user_id)` e `idx_exchanges_organizer_status (organizer_id, status)` |
| Datos existentes | No se modifican: las filas actuales quedan con `NULL`, que los índices parciales ignoran |
| Para qué | Reintentar la misma creación (respuesta de red incierta) devuelve el intercambio o deseo ya creado en vez de duplicarlo; los índices sirven a los cupos (20 intercambios activos por organizador, 100 deseos por persona) |
| Bloqueos | `CREATE INDEX` sin `CONCURRENTLY` (no se permite dentro de una transacción): bloquea escrituras en `exchanges` y `wishes` mientras se construye. Con el volumen del piloto dura milisegundos |

### Orden (obligatorio)

El código de esta versión escribe `client_request_id`. **Si se publica antes de migrar, crear intercambios y deseos falla.** Como fusionar en `main` publica automáticamente, el orden es:

1. Crear un punto de recuperación en Neon (rama o instantánea de `production`).
2. `npm run db:migrate` contra producción. Debe mostrar `20261102_idempotency_and_limits.sql` como aplicada.
3. Repetir `npm run db:migrate`: debe informar que las migraciones versionadas están al día (comprueba el registro).
4. Fusionar el PR; `deploy-web` publica después de `verify`.

La migración es compatible con el código anterior (lo ignora), así que entre los pasos 2 y 4 producción sigue funcionando sin cambios.

### Recuperación

- **Falla durante la migración:** la transacción se revierte y no queda nada aplicado ni registrado. Corregir la causa (conexión, permisos) y repetir.
- **Hay que revertir el código:** no hace falta tocar la base; la versión anterior no usa las columnas nuevas. Usar `wrangler rollback` como indica `docs/OPERACION.md`.
- **Hay que revertir el esquema (solo en emergencia, y después de revertir el código a una versión que no use estas columnas):**

  ```sql
  BEGIN;
  DROP INDEX IF EXISTS uq_exchanges_client_request, uq_wishes_client_request, idx_wishes_user, idx_exchanges_organizer_status;
  ALTER TABLE exchanges DROP COLUMN IF EXISTS client_request_id;
  ALTER TABLE wishes DROP COLUMN IF EXISTS client_request_id;
  DELETE FROM papelito_schema_migrations WHERE name = '20261102_idempotency_and_limits.sql';
  COMMIT;
  ```

  Solo se pierden los identificadores de reintento; ningún intercambio ni deseo.
- **Daño inesperado de datos:** restaurar desde el punto de recuperación del paso 1. No borrar ni rotar secretos durante la recuperación.

No hay migraciones nuevas para el resto de las correcciones de esta entrega (sesiones, errores, recordatorios, CSP): no cambian el esquema.


## `20261106_organization.sql`

Añade las tablas `exchange_organization`, `exchange_attendance` y `exchange_waitlist`, y las columnas `memberships.rules_read_version` y `memberships.rules_read_at`. Sus registros se eliminan en cascada con la membresía o el intercambio. La migración es aditiva, idempotente y compatible con la versión anterior de la app; no cambia aprobaciones ni asignaciones existentes. Se aplica y registra antes de publicar el código que la utiliza. Los índices y columnas no contienen datos de terceros ni recursos de otras aplicaciones.

El esquema histórico de 24 tablas se verifica antes de las migraciones versionadas; el esquema completo pasa a 27 tablas de aplicación, además del registro administrativo. Tras aplicar la migración se verifica también el esquema completo. Revertir el código no requiere borrar estas tablas ni sus datos.

## `20261113_represented_personal_links.sql`

| | |
| --- | --- |
| Cambios | Columna `profiles.represented_access` (`managed` o `personal`, nula en las filas existentes) y tabla `represented_access_links` (hash SHA-256 del secreto del enlace, fechas de creación, revocación y apertura, y número de aperturas). Índice único parcial: un solo enlace activo por persona |
| Datos existentes | No se modifican. Las personas representadas que ya existen quedan con `represented_access` nulo, que la app trata como `managed`: quien las representa sigue viendo su asignación, igual que antes |
| Para qué | Una persona inscrita por otra (por ejemplo, una persona adulta mayor) abre su propio papelito con un enlace personal, sin cuenta, y su asignación no se envía a la cuenta de quien la representa |
| Esquema | 28 tablas de aplicación, además del registro administrativo. `db:migrate` reconoce la tabla nueva como propia |

**El archivo cambió antes de aplicarse.** La primera versión de esta rama usaba `represented_kind` (`child`/`senior`). Se renombró antes de abrir el PR, cuando todavía no debía estar aplicada en ninguna base. Si alguien la aplicó en una rama de prueba de Neon, `db:migrate` se detiene ahí con «cambió después de aplicarse»: hay que descartar esa rama de prueba. En producción no debe estar aplicada.

**Orden:** como en las anteriores, aplicar y registrar la migración **antes** de fusionar. El código nuevo lee `represented_access` y la tabla de enlaces; si se publica sin migrar, fallan «Personas a mi cargo» y los enlaces personales. La migración es compatible con el código anterior, que la ignora.

**Recuperación:** revertir el código no requiere tocar la base. Reversión de emergencia del esquema, solo después de revertir el código (se pierden los enlaces y la elección de quién abre cada papelito; nadie pierde su asignación):

```sql
BEGIN;
DROP TABLE IF EXISTS represented_access_links;
ALTER TABLE profiles DROP COLUMN IF EXISTS represented_access;
DELETE FROM papelito_schema_migrations WHERE name = '20261113_represented_personal_links.sql';
COMMIT;
```

## `20261211_exchange_settings.sql`

| | |
| --- | --- |
| Cambios | Tabla `exchange_settings` (una fila por intercambio, borrada en cascada con él): nivel (`solo_sorteo`, `con_ideas`, `completo`, `a_medida`), interruptores de ideas, ideas visibles para todo el grupo, gustos, mensajes anónimos y encuesta/asistencia, nota de dónde se comparten las ideas (hasta 160 caracteres), revisión para cambios concurrentes y último aviso de cambio (hasta 600 caracteres) con su fecha |
| Datos existentes | No se modifican. Un intercambio sin fila funciona como «Completo», igual que antes: con ideas solo para quien regala, gustos, mensajes, encuesta y asistencia |
| Para qué | Quien organiza elige qué tan detallado es su intercambio. Apagar una parte la oculta y bloquea cambios nuevos sobre ella; no borra ideas, fotos, marcas de compra, mensajes, votos ni respuestas, que vuelven a verse al encenderla |
| Esquema | 29 tablas de aplicación, además del registro administrativo. `db:migrate` reconoce la tabla nueva como propia |

**Orden:** aplicar y registrar la migración **antes** de fusionar. El código nuevo consulta `exchange_settings` en la lista de intercambios, el detalle, el papelito, las fotos, los mensajes, la encuesta y la asistencia; sin la tabla, esas pantallas fallan. La migración es compatible con el código anterior, que la ignora.

**Recuperación:** revertir el código no requiere tocar la base. Reversión de emergencia del esquema, solo después de revertir el código (se pierde la configuración elegida: todos los intercambios vuelven a funcionar como «Completo» y las ideas vuelven a verse solo por quien regala):

```sql
BEGIN;
DROP TABLE IF EXISTS exchange_settings;
DELETE FROM papelito_schema_migrations WHERE name = '20261211_exchange_settings.sql';
COMMIT;
```

## `20261216_exchange_themes.sql`

| | |
| --- | --- |
| Cambios | Amplía las tres restricciones `CHECK` de `exchanges` (`suggested_theme`, `selected_theme` y `manual_theme_override`) para aceptar `'dia_madre'`, `'fiestas_patrias'`, `'oficina'` y `'ano_nuevo'` además de los cuatro temas originales |
| Datos existentes | No se modifican ni se reescriben filas existentes |
| Para qué | Permitir guardar e intercambiar celebraciones típicas de Costa Rica (`Día de la Madre`, `Fiestas Patrias`, `Oficina y Equipo`, `Año Nuevo`) con integridad referencial en PostgreSQL |
| Interruptor | `PAPELITO_EXTRA_THEMES` declarado en `cloudflare.config.ts` (`"0"`, apagado por defecto; `"1"` lo enciende). Mientras siga apagado, solo se ofrecen y aceptan los 4 temas originales y las sugerencias por fecha mantienen Navidad del 20 de noviembre al 31 de diciembre |
| Esquema | Sin tablas ni columnas nuevas; solo reemplaza los `CHECK` de tema en `exchanges` |

**Estado:** aplicada en producción el 19 de diciembre de 2026, con el punto de recuperación `backup-before-exchange-themes-20261219` en Neon. Se verificaron las tres restricciones `CHECK` y el registro en `papelito_schema_migrations` (SHA-256 `7052283f…`), y el interruptor quedó activado en `cloudflare.config.ts`.

### Orden obligatorio de activación

Como fusionar a `main` publica producción automáticamente sin correr migraciones, los 4 temas nuevos nacen resguardados detrás de `PAPELITO_EXTRA_THEMES` (desactivado por defecto) para que fusionar antes de migrar nunca falle al crear o editar intercambios:

1. **Aplicar la migración:** crear un punto de recuperación en Neon y ejecutar `npm run db:migrate` contra producción (registra `20261216_exchange_themes.sql` en `papelito_schema_migrations`).
2. **Verificarla:** volver a correr `npm run db:migrate` para confirmar que informa las migraciones al día y validar las tres restricciones `CHECK` actualizadas en `exchanges`.
3. **Activar el interruptor:** abrir un PR que cambie `PAPELITO_EXTRA_THEMES: bindings.text("0")` a `bindings.text("1")` en `cloudflare.config.ts` y fusionarlo; la publicación automática de `main` lo lleva al Worker web. No definirlo a mano en el panel de Cloudflare: el despliegue no usa `--keep-vars`, así que Wrangler borra las variables del panel y deja solo las declaradas en `cloudflare.config.ts` (seguiría apagado en la siguiente publicación). Si luego se apaga el interruptor, cualquier intercambio ya guardado con uno de los 4 temas nuevos sigue viéndose con su tema sin fallar, y solo se impide seleccionarlos en creaciones o cambios nuevos. En modo demo siempre están disponibles porque no dependen de PostgreSQL.
