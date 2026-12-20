-- Alphabets added by teachers for the Tracing module, shared with every teacher.
create table tracing_alphabet (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 40),
  direction   smallint not null,          -- 0 ltr, 1 rtl
  source      smallint not null,          -- 0 font, 1 pictures
  has_case    boolean not null default false,
  -- cascade: account deletion is a plain delete from "user"; the creator's languages go with it
  created_by  uuid not null references "user"(id) on delete cascade,
  hidden      boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz
);
create unique index tracing_alphabet_name_visible on tracing_alphabet (lower(name)) where not hidden;

create table tracing_glyph (
  alphabet_id uuid not null references tracing_alphabet(id) on delete cascade,
  idx         smallint not null,
  label       text not null check (char_length(label) between 1 and 20),
  letter_case smallint,                   -- null, 0 upper, 1 lower
  guide       jsonb not null,             -- Guide
  strokes     jsonb not null default '[]',-- Vec<Stroke>
  lane_width  real not null default 160,
  primary key (alphabet_id, idx)
);
