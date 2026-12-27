-- People can see their own pictures ("My pictures"), where each is used, and delete those that aren't.

-- The name of the uploaded file, to find it by. Empty for older pictures.
alter table user_image_library add column name text not null default '';

create index user_image_library_user_id_created_at_idx on user_image_library (user_id, created_at desc, id desc);

-- The pictures of people that an activity or a cover uses. Activities have many formats, but a picture is always an id
-- with "lib": "User" next to it. All ids of such an activity count, so that none is missed: an id of something else is
-- never that of a picture. Changing this function needs a new build of the indexes below.
create function own_pictures_in(contents jsonb) returns uuid[]
    language sql immutable parallel safe as
$$
select case
           when strpos(contents::text, '"User"') = 0 then '{}'::uuid[]
           else coalesce((select array_agg(distinct found[1]::uuid)
                          from regexp_matches(contents::text, '([0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})', 'g') found),
                         '{}'::uuid[])
           end
$$;

create index jig_data_module_own_pictures_idx on jig_data_module using gin (own_pictures_in(contents));
create index course_data_module_own_pictures_idx on course_data_module using gin (own_pictures_in(contents));
create index playlist_data_module_own_pictures_idx on playlist_data_module using gin (own_pictures_in(contents));
create index resource_data_module_own_pictures_idx on resource_data_module using gin (own_pictures_in(contents));
create index user_profile_profile_image_id_idx on user_profile (profile_image_id);
