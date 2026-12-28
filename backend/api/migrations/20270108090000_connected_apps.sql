-- AI apps that people let into their account, through the MCP server. A row is one yes on the
-- approval page. Tokens and codes are kept only as SHA-256 hashes; deleting the row ends the
-- access at once.

create table connected_app (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references "user"(id) on delete cascade,
  name               text not null,        -- what the app calls itself
  site               text null,            -- the site that gets the access; null: the person's computer
  client_hash        bytea not null,       -- the app's client_id
  redirect_uri       text not null,
  code_challenge     text not null,        -- PKCE, S256
  code_hash          bytea null unique,    -- until the app picks up its tokens, once
  refresh_hash       bytea null unique,    -- null until then
  old_refresh_hash   bytea null unique,    -- the one before, in case the answer with the new one got lost
  refreshed_at       timestamptz null,
  created_at         timestamptz not null default now(),
  last_used_at       timestamptz not null default now()
);

create index on connected_app(user_id);
