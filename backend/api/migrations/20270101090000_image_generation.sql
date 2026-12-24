-- "Generate with AI" in the image picker: the settings admins can change, each generation (for
-- its options and what it cost), and which pictures in a user's library came from one.

create table image_generation_settings
(
    singleton  bool primary key default true check (singleton),
    -- shared::domain::image::generate::ImageGenerationModel; 0 is Recraft V4.1
    model      int2        not null default 0,
    updated_at timestamptz
);

insert into image_generation_settings default values;

create table image_generation
(
    id             uuid primary key     default uuid_generate_v1mc(),
    user_id        uuid        not null references "user" (id) on delete cascade,
    prompt         text        not null,
    style          text        not null,
    shape          text        not null,
    transparent    bool        not null,
    model          int2        not null,
    -- Recraft-hosted URLs, valid for about a day; empty until (unless) it succeeds
    options        text[]      not null default '{}',
    -- the listed price while it runs, then what was charged
    cost_micro_usd bigint      not null,
    created_at     timestamptz not null default now()
);

create index image_generation_created_at_idx on image_generation (created_at);
create index image_generation_user_id_idx on image_generation (user_id);

alter table user_image_library
    add column generation_id uuid references image_generation (id) on delete set null;

create index user_image_library_generation_id_idx on user_image_library (generation_id)
    where generation_id is not null;
