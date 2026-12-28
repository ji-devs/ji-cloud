-- What admins show to, or hide from, everybody who isn't an admin. Without a row, the default of
-- `domain::visibility` applies.

create table site_visibility (
  item       text primary key, -- such as 'module/memory' or 'feature/ai-creator'
  is_visible bool not null,
  updated_at timestamptz not null default now()
);
