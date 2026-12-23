-- ClassMate: a teacher's classes (KidZones) and the students in them.
create table class (
  id          uuid primary key default gen_random_uuid(),
  teacher_id  uuid not null references "user"(id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 70),
  -- Same range as jig_code.code. /kids takes both kinds of code in one box, so a class code never
  -- matches a play code: both are handed out under one advisory lock (see db/entry_code.rs).
  code        integer not null unique check (code >= 0 and code <= 999999),
  age_range   smallint not null,          -- 0 up to 6, 1 7 to 9, 2 10 and over
  modules     smallint[] not null,        -- ModuleKind; what students can create next
  archived_at timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index class_teacher_id_idx on class (teacher_id);

create table class_student (
  id              uuid primary key default gen_random_uuid(),
  class_id        uuid not null references class(id) on delete cascade,
  idx             integer not null,       -- order in the class, and on the printed cards
  name            text not null check (char_length(name) between 1 and 60),
  character       smallint not null check (character between 0 and 4),
  -- Teachers reprint cards, so both are readable by the server: encrypted, never logged.
  password_enc    text not null,
  card_token_enc  text not null,
  card_token_hash bytea not null unique,  -- sha256 of the card token, to find a scanned card
  failed_tries    integer not null default 0,
  wait_until      timestamptz,
  created_at      timestamptz not null default now(),
  unique (class_id, idx)
);
