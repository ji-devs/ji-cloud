-- A teacher can also say the instructions for a JIG they give.
alter table class_given_jig
  add column instructions_audio uuid references user_audio_library(id) on delete set null;
create index class_given_jig_instructions_audio_idx on class_given_jig (instructions_audio);
