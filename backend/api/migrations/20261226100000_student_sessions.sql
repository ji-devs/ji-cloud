-- KidZone: students signing in. Students are not users, so they have sessions of their own.
create table student_session (
  id          uuid primary key default gen_random_uuid(),
  student_id  uuid not null references class_student(id) on delete cascade,
  token_hash  bytea not null unique,  -- sha256 of the cookie's value
  last_used   timestamptz not null default now(),
  expires_at  timestamptz not null
);
create index student_session_student_id_idx on student_session (student_id);

-- Wrong class codes and passwords, counted per network. A network is stored as a keyed hash, never
-- as an address, and rows are deleted after a day.
create table student_sign_in_miss (
  network  bytea not null,
  at       timestamptz not null default now()
);
create index student_sign_in_miss_network_at_idx on student_sign_in_miss (network, at);
create index student_sign_in_miss_at_idx on student_sign_in_miss (at);
