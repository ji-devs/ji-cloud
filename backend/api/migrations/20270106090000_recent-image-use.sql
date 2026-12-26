-- What a person chose the image for. Those from before have neither, and show in both lists.
alter table user_recent_image
    add column used_as_picture boolean not null default false,
    add column used_as_background boolean not null default false;
