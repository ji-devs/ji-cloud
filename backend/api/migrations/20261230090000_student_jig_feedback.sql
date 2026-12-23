-- What a teacher says about a student's JIG, and the link that lets the family play an approved one.
create table student_jig_feedback (
  id         uuid primary key default gen_random_uuid(),
  jig_id     uuid not null references student_jig(jig_id) on delete cascade,
  sticker    smallint check (sticker between 0 and 5),
  comment    text not null default '',
  created_at timestamptz not null default now(),
  constraint student_jig_feedback_not_empty check (sticker is not null or comment <> '')
);
create index student_jig_feedback_jig_id_idx on student_jig_feedback (jig_id);

-- A new random token with every approval, so an old link never works again. It's kept as it is,
-- because the student can look their link up at any time.
alter table student_jig
  -- When it was approved last, to tell the teacher about one that was changed since
  add column approved_at       timestamptz,
  add column family_token      uuid unique,
  add column family_expires_at timestamptz,
  add constraint student_jig_family_approved check (family_token is null or state = 2),
  add constraint student_jig_family_expires
    check ((family_token is null) = (family_expires_at is null));
