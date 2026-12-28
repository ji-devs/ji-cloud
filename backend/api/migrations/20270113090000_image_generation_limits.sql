-- The limits of a day for "Generate with AI", which admins can change.
alter table image_generation_settings
    -- by one person; each time makes 4 pictures, so 25 times are 100. null: no limit
    add column max_per_day       int null default 25 check (max_per_day >= 0),
    -- what everybody's pictures together may cost
    add column max_total_dollars int not null default 50 check (max_total_dollars >= 0);
