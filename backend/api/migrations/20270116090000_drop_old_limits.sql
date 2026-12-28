-- What 20270115090000_site_limits.sql took over into site_limit. Nothing reads it any more.

drop table html_package_limits;

alter table image_generation_settings
    drop column max_per_day,
    drop column max_total_dollars;
