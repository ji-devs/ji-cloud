-- Finds the JIGs with exactly the name that is searched for. A hash index, as names have no length limit.
create index jig_data_exact_name_idx on jig_data using hash (lower(btrim(display_name)));
