-- Whose sound files AI apps uploaded, to limit them for a day. `user_audio_library.user_id` has always
-- been empty, and stays so: with it, a user who has recordings couldn't be deleted.
create table agent_audio (
  audio_id   uuid primary key references user_audio_library(id) on delete cascade,
  user_id    uuid not null references "user"(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index agent_audio_user_id_created_at_idx on agent_audio (user_id, created_at);
