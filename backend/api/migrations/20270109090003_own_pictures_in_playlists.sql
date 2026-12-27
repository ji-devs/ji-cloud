-- Finds the playlists that use a picture of a person: see 20270109090000_own_pictures.sql.
create index playlist_data_module_own_pictures_idx on playlist_data_module using gin (own_pictures_in(contents));
