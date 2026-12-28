-- The limits that admins set: how much, how large and how often. Without a row, the default of
-- `domain::limits` applies.

create table site_limit (
  name       text primary key,       -- such as 'pictureMb'
  value      int check (value >= 0), -- null: no limit
  updated_at timestamptz not null default now()
);

-- The limits of a day that admins could already change, if they did.
insert into site_limit (name, value)
select 'packageUploadsPerDay', max_uploads from html_package_limits where max_uploads is not null
union all
select 'packageUserDollarsPerDay', max_user_dollars from html_package_limits where max_user_dollars <> 5
union all
select 'packageTotalDollarsPerDay', max_total_dollars from html_package_limits where max_total_dollars <> 50
union all
select 'imagesPerDay', max_per_day from image_generation_settings where max_per_day is distinct from 25
union all
select 'imagesTotalDollarsPerDay', max_total_dollars from image_generation_settings where max_total_dollars <> 50;

-- The table html_package_limits, and the columns max_per_day and max_total_dollars of
-- image_generation_settings, aren't used any more. The API that is replaced still reads them while
-- this one starts, so a later migration has to drop them.
