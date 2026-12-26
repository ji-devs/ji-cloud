-- The search index now holds the English translations in a field of their own. An old date makes the indexing job write
-- every picture and every live JIG again; null would hide them from browse until then.
update image_metadata
set last_synced_at = '1970-01-01'
where last_synced_at is not null;

update jig_data
set last_synced_at = '1970-01-01'
where last_synced_at is not null
  and id in (select live_id from jig);

-- A search asks whether any are still waiting.
create index image_metadata_waits_for_index on image_metadata (id) where last_synced_at = '1970-01-01';
create index jig_data_waits_for_index on jig_data (id) where last_synced_at = '1970-01-01';
