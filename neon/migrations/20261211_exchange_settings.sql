-- Papelito — additive migration (2026-12-11): what each exchange includes,
-- chosen by its organizer. Compatible with PostgreSQL 15+ / Neon and PGlite.
--
-- An exchange without a row behaves exactly as before this migration
-- («Completo»: ideas with photos, tastes, anonymous messages, budget poll and
-- attendance; ideas visible only to the giver). Turning a part off hides it
-- and deletes nothing: wishes, photos, messages, votes and answers stay
-- stored and reappear when the part is turned back on.
--
-- change_notice / change_notice_at: the last change made after a draw, shown
-- to the group until the next draw. It describes settings only; it never
-- contains wishes, names or messages.
CREATE TABLE IF NOT EXISTS exchange_settings (
  exchange_id uuid PRIMARY KEY REFERENCES exchanges(id) ON DELETE CASCADE,
  level text NOT NULL DEFAULT 'completo'
    CHECK (level IN ('solo_sorteo', 'con_ideas', 'completo', 'a_medida')),
  ideas_enabled boolean NOT NULL DEFAULT true,
  ideas_public boolean NOT NULL DEFAULT false,
  ideas_note text NOT NULL DEFAULT '' CHECK (length(ideas_note) <= 160),
  tastes_enabled boolean NOT NULL DEFAULT true,
  messages_enabled boolean NOT NULL DEFAULT true,
  gathering_enabled boolean NOT NULL DEFAULT true,
  revision integer NOT NULL DEFAULT 0 CHECK (revision >= 0),
  change_notice text CHECK (change_notice IS NULL OR length(change_notice) <= 600),
  change_notice_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
