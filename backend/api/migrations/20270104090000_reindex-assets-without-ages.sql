-- The search index now gives an asset without ages every age, because it is shown as "All Ages".
-- An old date makes the indexing job pick these up again; null would hide them from browse until then.
update jig_data
set last_synced_at = '1970-01-01'
where last_synced_at is not null
  and id in (select live_id from jig)
  and not exists (select 1 from jig_data_age_range where jig_data_id = jig_data.id);

update resource_data
set last_synced_at = '1970-01-01'
where last_synced_at is not null
  and id in (select live_id from resource)
  and not exists (select 1 from resource_data_age_range where resource_data_id = resource_data.id);

update playlist_data
set last_synced_at = '1970-01-01'
where last_synced_at is not null
  and id in (select live_id from playlist)
  and not exists (select 1 from playlist_data_age_range where playlist_data_id = playlist_data.id);
