-- The search index now holds the English translations in a field of their own. The indexing job writes everything again
-- that it wrote before, and says so here. Only an API that writes the new field does that: marks in last_synced_at could
-- be taken away by the older one, which still runs while a new one starts.
alter table image_metadata
    add column has_english_index boolean not null default false;
alter table jig_data
    add column has_english_index boolean not null default false;

-- A search asks whether any are still waiting.
create index image_metadata_waits_for_english_index on image_metadata (id)
    where last_synced_at is not null and not has_english_index;
create index jig_data_waits_for_english_index on jig_data (id)
    where last_synced_at is not null and not has_english_index;
