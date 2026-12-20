-- Republishing a JIG, resource or playlist used to replace its live row with
-- a copy of the draft that had no search translations, while leaving the
-- translate status at 2 (Success), so the translation job never translated
-- it again. Publishing now carries translations over (or clears the status
-- when the text changed). This repairs the rows already affected by clearing
-- the status, so the job picks them up again.
--
-- Only status 2 is reset: those had translations and lost them. Rows at 0
-- (no language detected) or 1 (translation API error) are left alone on
-- purpose to limit the backfill's cost, even though some of them may have
-- been renamed since and would translate now.

update jig
set name_translate_status = null
from jig_data
where jig_data.id = jig.live_id
  and jig.published_at is not null
  and jig.name_translate_status = 2
  and jig_data.display_name <> ''
  and jig_data.translated_name = '{}'::jsonb;

update jig
set description_translate_status = null
from jig_data
where jig_data.id = jig.live_id
  and jig.published_at is not null
  and jig.description_translate_status = 2
  and jig_data.description <> ''
  and jig_data.translated_description = '{}'::jsonb;

update resource
set name_translate_status = null
from resource_data
where resource_data.id = resource.live_id
  and resource.published_at is not null
  and resource.name_translate_status = 2
  and resource_data.display_name <> ''
  and resource_data.translated_name = '{}'::jsonb;

update resource
set description_translate_status = null
from resource_data
where resource_data.id = resource.live_id
  and resource.published_at is not null
  and resource.description_translate_status = 2
  and resource_data.description <> ''
  and resource_data.translated_description = '{}'::jsonb;

update playlist
set name_translate_status = null
from playlist_data
where playlist_data.id = playlist.live_id
  and playlist.published_at is not null
  and playlist.name_translate_status = 2
  and playlist_data.display_name <> ''
  and playlist_data.translated_name = '{}'::jsonb;

update playlist
set description_translate_status = null
from playlist_data
where playlist_data.id = playlist.live_id
  and playlist.published_at is not null
  and playlist.description_translate_status = 2
  and playlist_data.description <> ''
  and playlist_data.translated_description = '{}'::jsonb;
