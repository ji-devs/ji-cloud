-- How much people can upload in a day as Custom Activities, which admins can change.

create table html_package_limits (
  singleton         bool primary key default true check (singleton),
  max_uploads       int null check (max_uploads >= 0), -- by one user, of activities and of sources each; null: no limit
  max_user_dollars  int not null default 5 check (max_user_dollars >= 0),   -- for the checks of one user's uploads
  max_total_dollars int not null default 50 check (max_total_dollars >= 0), -- the same for everybody together
  updated_at        timestamptz null
);

insert into html_package_limits default values;

-- What the checks of the last day cost is asked at every upload and check.
create index on html_package(updated_at);
