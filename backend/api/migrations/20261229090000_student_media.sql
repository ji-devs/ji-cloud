-- Pictures and recordings that students add to their JIGs. The files are in the `user` library.
create table student_media (
  id         uuid primary key default gen_random_uuid(),
  student_id uuid not null references class_student(id) on delete cascade,
  -- The JIG it's in. Null until that JIG is saved, and again once it's taken out of it. Those are
  -- removed after a day.
  jig_id     uuid references student_jig(jig_id) on delete cascade,
  kind       smallint not null check (kind between 0 and 1), -- picture, recording
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index student_media_student_id_idx on student_media (student_id);
create index student_media_jig_id_idx on student_media (jig_id);

-- Files whose row is gone, whatever removed it (a JIG, a student, a class or a teacher). They're
-- deleted from storage by db/student_media.rs.
create table student_media_to_delete (
  id   uuid primary key,
  kind smallint not null,
  at   timestamptz not null default now()
);
create function delete_student_media() returns trigger language plpgsql as $$
begin
  insert into student_media_to_delete (id, kind) values (old.id, old.kind);
  return null;
end $$;
create trigger delete_student_media after delete on student_media
  for each row execute function delete_student_media();
