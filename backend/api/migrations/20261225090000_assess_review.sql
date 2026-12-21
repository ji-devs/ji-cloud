-- AI Creator · Assess & Review JIGs.
--
-- An Assess & Review JIG keeps one question bank; its activity modules hold a copy of the
-- bank's questions, dealt out again on every play. `jig_data.assess_review` marks such a JIG
-- (null for every other JIG). The bank is per jig_data row, so the draft and the live copy each
-- have one; publishing copies it along with the rest of the JIG data.
--
-- `ai_creator_source` keeps uploaded lesson material for a while (cleaned lazily after 7 days),
-- and `ai_creator_job` is a build in progress, advanced one unit of work per request.
-- Every foreign key cascades, so users and JIGs can still be deleted.

alter table jig_data add column assess_review jsonb;

create table jig_question_bank (
  jig_data_id uuid primary key references jig_data(id) on delete cascade,
  bank        jsonb not null,
  updated_at  timestamptz not null default now()
);
select trigger_updated_at('jig_question_bank');

create table ai_creator_source (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references "user"(id) on delete cascade,
  name        text not null,
  kind        text not null,          -- pdf | text | link
  mime        text,
  bytes       bytea,                  -- the original PDF (sent to the model on the first batch)
  text        text not null,          -- extracted text, at most 100,000 characters
  pages       int,
  created_at  timestamptz not null default now()
);
create index ai_creator_source_user_idx on ai_creator_source (user_id, created_at);

create table ai_creator_job (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references "user"(id) on delete cascade,
  jig_id        uuid not null references jig(id) on delete cascade,
  brief         jsonb not null,
  source_ids    uuid[] not null,
  state         jsonb not null,       -- step, counts, questions so far, error, cost
  running_until timestamptz,          -- lease held while one `advance` call works
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
select trigger_updated_at('ai_creator_job');
create index ai_creator_job_user_idx on ai_creator_job (user_id);
