-- Papelito — Ampliación de temas visuales de Costa Rica
-- Agrega 'dia_madre', 'fiestas_patrias', 'oficina' y 'ano_nuevo' a las restricciones CHECK
-- de suggested_theme, selected_theme y manual_theme_override en la tabla exchanges.
-- NOTA: No se aplica automáticamente sobre bases existentes; pendiente de ejecución controlada.

DO $$
DECLARE
  constraint_row record;
BEGIN
  FOR constraint_row IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'exchanges'::regclass
      AND contype = 'c'
      AND (
        pg_get_constraintdef(oid) LIKE '%suggested_theme%'
        OR pg_get_constraintdef(oid) LIKE '%selected_theme%'
        OR pg_get_constraintdef(oid) LIKE '%manual_theme_override%'
      )
  LOOP
    EXECUTE format('ALTER TABLE exchanges DROP CONSTRAINT IF EXISTS %I', constraint_row.conname);
  END LOOP;
END $$;

ALTER TABLE exchanges
  ADD CONSTRAINT exchanges_suggested_theme_check CHECK (
    suggested_theme IN (
      'navidad', 'amistad', 'cumpleanos', 'general',
      'dia_madre', 'fiestas_patrias', 'oficina', 'ano_nuevo'
    )
  ),
  ADD CONSTRAINT exchanges_selected_theme_check CHECK (
    selected_theme IN (
      'navidad', 'amistad', 'cumpleanos', 'general',
      'dia_madre', 'fiestas_patrias', 'oficina', 'ano_nuevo'
    )
  ),
  ADD CONSTRAINT exchanges_manual_theme_override_check CHECK (
    manual_theme_override IS NULL
    OR manual_theme_override IN (
      'navidad', 'amistad', 'cumpleanos', 'general',
      'dia_madre', 'fiestas_patrias', 'oficina', 'ano_nuevo'
    )
  );
