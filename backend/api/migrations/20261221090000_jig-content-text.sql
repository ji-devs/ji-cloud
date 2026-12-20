-- Search inside JIGs: the text of each published JIG's activities, extracted
-- by the Algolia indexing job, plus the (optional) machine translations of a
-- short excerpt of it.
--
-- One row per live jig_data. `segments` holds one entry per activity that has
-- text, in JIG order: {"module_id", "stable_id", "position", "kind", "text"}.
-- `text` is all segments joined with newlines (used for the hash, the
-- translation excerpt and the cost estimate). `translated_excerpt` maps a
-- Google language code to the translated excerpt; `translated_hash` is
-- "{text_hash}:{languages}" for the text and language list the translations
-- were made from.
--
-- No backfill is needed: the indexing job picks up every published JIG that
-- has no row here yet (without touching `last_synced_at`, so JIGs stay
-- visible in browse while they are reindexed).
create table jig_data_content_text
(
    jig_data_id        uuid primary key references jig_data (id) on delete cascade,
    text               text        not null,
    text_hash          text        not null,
    segments           jsonb       not null default '[]',
    translated_excerpt jsonb       not null default '{}',
    translated_hash    text,
    created_at         timestamptz not null default now(),
    updated_at         timestamptz
);

-- Singleton row of search settings, editable by admins (Search settings page).
-- The old `settings` table was renamed to `algolia_index_settings` long ago,
-- so this is a new table. A missing row means translation is off.
create table search_settings
(
    singleton                       bool primary key default true check (singleton),
    -- Off by default: while off, no activity text is translated or spent.
    content_translation_enabled     bool        not null default false,
    -- Google Translate codes, limited to the 13 JIG languages.
    content_translation_languages   text[]      not null default '{en,iw}',
    -- About $100 at $20 per million characters.
    content_translation_char_budget bigint      not null default 5000000 check (content_translation_char_budget >= 0),
    content_translation_chars_used  bigint      not null default 0 check (content_translation_chars_used >= 0),
    updated_at                      timestamptz
);

insert into search_settings default values;
