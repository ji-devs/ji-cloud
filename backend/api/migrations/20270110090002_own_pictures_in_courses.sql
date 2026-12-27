-- Finds the courses that use a picture of a person: see 20270110090000_own_pictures.sql.
create index course_data_module_own_pictures_idx on course_data_module using gin (own_pictures_in(contents));
