-- Reverses the translation backfill in 20261220120000 (since withdrawn), which
-- ran only on sandbox. It set name/description translate status from 2 back to
-- null for published assets that had lost their translations, so the
-- translation job would translate all of them again. That is too costly, so
-- those rows go back to 2. New edits are still translated going forward.
--
-- Only touches databases where 20261220120000 ran: elsewhere (including
-- production) the subquery is null and nothing matches. Rows republished since
-- it ran are left alone. Rows the job already translated no longer have '{}'
-- and are left alone too. Caveat: a row that was already waiting for the job
-- (status null, never translated) before 20261220120000 ran can't be told apart
-- and is set to 2 as well.

update jig
set name_translate_status = 2
from jig_data
where jig_data.id = jig.live_id
  and jig.published_at < (select installed_on from _sqlx_migrations where version = 20261220120000)
  and jig.name_translate_status is null
  and jig_data.display_name <> ''
  and jig_data.translated_name = '{}'::jsonb;

update jig
set description_translate_status = 2
from jig_data
where jig_data.id = jig.live_id
  and jig.published_at < (select installed_on from _sqlx_migrations where version = 20261220120000)
  and jig.description_translate_status is null
  and jig_data.description <> ''
  and jig_data.translated_description = '{}'::jsonb;

update resource
set name_translate_status = 2
from resource_data
where resource_data.id = resource.live_id
  and resource.published_at < (select installed_on from _sqlx_migrations where version = 20261220120000)
  and resource.name_translate_status is null
  and resource_data.display_name <> ''
  and resource_data.translated_name = '{}'::jsonb;

update resource
set description_translate_status = 2
from resource_data
where resource_data.id = resource.live_id
  and resource.published_at < (select installed_on from _sqlx_migrations where version = 20261220120000)
  and resource.description_translate_status is null
  and resource_data.description <> ''
  and resource_data.translated_description = '{}'::jsonb;

update playlist
set name_translate_status = 2
from playlist_data
where playlist_data.id = playlist.live_id
  and playlist.published_at < (select installed_on from _sqlx_migrations where version = 20261220120000)
  and playlist.name_translate_status is null
  and playlist_data.display_name <> ''
  and playlist_data.translated_name = '{}'::jsonb;

update playlist
set description_translate_status = 2
from playlist_data
where playlist_data.id = playlist.live_id
  and playlist.published_at < (select installed_on from _sqlx_migrations where version = 20261220120000)
  and playlist.description_translate_status is null
  and playlist_data.description <> ''
  and playlist_data.translated_description = '{}'::jsonb;
