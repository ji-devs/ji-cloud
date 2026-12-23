-- JIGs that students make. Each is an ordinary JIG with the teacher as its author, but gated: only
-- the people in db/jig/access.rs can open it, checked on every request.
alter table jig
  add column gated boolean not null default false,
  -- Published JIGs are listed, searched and translated in many places. A gated one never is.
  add constraint jig_gated_unpublished check (not gated or published_at is null);

create table student_jig (
  jig_id       uuid primary key references jig(id) on delete cascade,
  student_id   uuid not null references class_student(id) on delete cascade,
  state        smallint not null default 0 check (state between 0 and 2), -- draft, submitted, approved
  version      integer not null default 1,  -- goes up with every save
  submitted_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index student_jig_student_id_idx on student_jig (student_id);

-- Jigzi admins can look at submitted work. Every time is recorded.
create table student_jig_admin_view (
  id       uuid primary key default gen_random_uuid(),
  jig_id   uuid not null references student_jig(jig_id) on delete cascade,
  admin_id uuid references "user"(id) on delete set null,
  at       timestamptz not null default now()
);
create index student_jig_admin_view_jig_id_idx on student_jig_admin_view (jig_id);

-- Removing a student, a class or a teacher removes the students' JIGs with everything in them.
create function delete_student_jig() returns trigger language plpgsql as $$
begin
  delete from jig where id = old.jig_id;
  return null;
end $$;
create trigger delete_student_jig after delete on student_jig
  for each row execute function delete_student_jig();

create function delete_gated_jig_data() returns trigger language plpgsql as $$
begin
  delete from jig_data where id in (old.draft_id, old.live_id);
  return null;
end $$;
create trigger delete_gated_jig_data after delete on jig
  for each row when (old.gated) execute function delete_gated_jig_data();
