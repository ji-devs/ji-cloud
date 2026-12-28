-- How often a day one person can use "Generate with AI", which admins can change. Each time makes 4 pictures, so 25 times
-- are 100 pictures. null: no limit.
alter table image_generation_settings
    add column max_per_day int null default 25 check (max_per_day >= 0);
