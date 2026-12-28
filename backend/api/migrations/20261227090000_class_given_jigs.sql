-- JIGs a teacher gave to a class, and which students finished them.
create table class_given_jig (
  id           uuid primary key default gen_random_uuid(),
  class_id     uuid not null references class(id) on delete cascade,
  -- Null once the JIG is deleted. The row stays, so the teacher keeps the played record.
  jig_id       uuid references jig(id) on delete set null,
  title        text not null,             -- as it was when given, for after the JIG is deleted
  code         integer unique references jig_code(code) on delete set null,
  instructions text not null default '' check (char_length(instructions) <= 400),
  created_at   timestamptz not null default now(),
  unique (class_id, jig_id)
);
create index class_given_jig_jig_id_idx on class_given_jig (jig_id);

create table class_given_jig_play (
  id          uuid primary key default gen_random_uuid(),
  given_id    uuid not null references class_given_jig(id) on delete cascade,
  student_id  uuid not null references class_student(id) on delete cascade,
  -- The play's scores. They go with the JIG; finished_at stays.
  session_id  uuid unique references jig_code_session(id) on delete set null,
  finished_at timestamptz
);
create index class_given_jig_play_given_id_idx on class_given_jig_play (given_id, student_id);
create index class_given_jig_play_student_id_idx on class_given_jig_play (student_id);
