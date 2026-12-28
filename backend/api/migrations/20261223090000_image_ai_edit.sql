-- "Edit a copy with AI" (admin): sessions that edit a copy of a library image with Recraft,
-- chatting with an assistant. The source image is never changed; saving creates a new image.
--
-- Every foreign key to image_metadata and "user" is nullable with `on delete set null`, so admins
-- can still delete images (db::image::delete turns a constraint failure into a 409) and accounts
-- (a plain delete from "user"). Money is integer micro-dollars (1 Recraft credit = 1,000).
-- Rows are kept when a copy is discarded (only the files go): they are the audit trail and the
-- cost record.

create table image_ai_session (
  id                   uuid primary key default gen_random_uuid(),
  source_image_id      uuid null references image_metadata(id) on delete set null,
  created_by           uuid null references "user"(id) on delete set null,
  current_variation_id uuid null,              -- FK added below
  status               smallint not null default 0, -- 0 active, 1 discarded
  spend_micro_usd      bigint not null default 0,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
select trigger_updated_at('image_ai_session');

create table image_ai_run (
  id                     uuid primary key default gen_random_uuid(),
  session_id             uuid not null references image_ai_session(id) on delete cascade,
  created_by             uuid null references "user"(id) on delete set null,
  message                text not null,
  mask_key               text null,
  base_variation_id      uuid null,            -- FK added below
  recraft_calls          jsonb not null default '[]',
  assistant_text         text null,
  cost_micro_usd         bigint not null default 0,
  recraft_cost_micro_usd bigint not null default 0,
  status                 smallint not null default 0, -- 0 running, 1 done, 2 failed, 3 cancelled
  status_text            text null,
  error                  text null,
  cancel_requested_at    timestamptz null,
  created_at             timestamptz not null default now(),
  finished_at            timestamptz null
);

create table image_ai_variation (
  id                  uuid primary key default gen_random_uuid(),
  session_id          uuid not null references image_ai_session(id) on delete cascade,
  parent_variation_id uuid null references image_ai_variation(id) on delete set null,
  n                   int not null,            -- 0 = Source, then 1, 2, … per session, never reused
  storage_key         text not null,
  is_source           boolean not null default false,
  has_alpha           boolean not null,
  width               int not null,
  height              int not null,
  created_by_run_id   uuid null references image_ai_run(id) on delete set null,
  removed_at          timestamptz null,
  saved_as_image_id   uuid null references image_metadata(id) on delete set null,
  created_at          timestamptz not null default now(),
  unique (session_id, n)
);

alter table image_ai_session
  add foreign key (current_variation_id) references image_ai_variation(id) on delete set null;
alter table image_ai_run
  add foreign key (base_variation_id) references image_ai_variation(id) on delete set null;

alter table image_metadata
  add column derived_from_image_id uuid null references image_metadata(id) on delete set null;

create index on image_ai_session(source_image_id);
create index on image_ai_variation(session_id);
create index on image_ai_variation(saved_as_image_id);
create index on image_ai_run(session_id);
create index on image_metadata(derived_from_image_id);
