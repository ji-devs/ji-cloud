-- Custom Activities: folders of web files that people upload, and the prompt their check uses.
-- The files are in the html-packages bucket. Rows are kept after a rejection: they are the
-- record of what was refused and what the checks cost (integer micro-dollars).

create table html_package (
  id             uuid primary key default gen_random_uuid(),
  author_id      uuid null references "user"(id) on delete set null,
  name           text not null,
  files          jsonb not null,              -- [{"path", "size"}]
  total_bytes    bigint not null,
  status         smallint not null default 0, -- shared::domain::html_package::HtmlPackageStatus
  report         jsonb not null default '{}', -- db::html_package::Report
  prompt_id      int null,                    -- the prompt of the last check; null: the default
  tries          int not null default 0,      -- checks started since the last time it was asked for
  checks         int not null default 0,      -- checks that were ever started
  cost_micro_usd bigint not null default 0,
  running_until  timestamptz null,            -- the lease of the check that is running
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
select trigger_updated_at('html_package');

create index on html_package(author_id, created_at);
create index on html_package(created_at);

create table html_package_prompt (
  id         int generated always as identity primary key,
  text       text not null,
  author_id  uuid null references "user"(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table html_package
  add foreign key (prompt_id) references html_package_prompt(id) on delete set null;
