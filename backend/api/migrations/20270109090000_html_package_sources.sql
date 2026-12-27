-- The source of a Custom Activity: what it was made from. It is uploaded and checked like a package, but never plays.

alter table html_package
  add column kind smallint not null default 0; -- db::html_package::PackageKind

-- Which source an activity has. It isn't in the activity's body, which every player can read and every copy carries.
create table html_package_source (
  jig_id            uuid not null references jig(id) on delete cascade,
  stable_module_id  uuid not null, -- jig_data_module.stable_id
  source_id         uuid null references html_package(id) on delete set null, -- it passed its check
  package_id        uuid null, -- the package that the activity had when that source was uploaded
  upload_id         uuid null references html_package(id) on delete set null, -- becomes the source when it passes
  upload_package_id uuid null, -- as package_id, for the upload
  primary key (jig_id, stable_module_id)
);

create index on html_package_source(source_id);
create index on html_package_source(upload_id);
