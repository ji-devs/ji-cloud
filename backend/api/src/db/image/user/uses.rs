//! Where a person's picture is used.
//!
//! It's read from what is saved, and not counted along the way, so it can't be wrong because some
//! code forgot to count. The function `own_pictures_in` finds the pictures of an activity or a
//! cover, and each table has an index on it.
//!
//! **A new place that can hold such a picture has to be added here.** Otherwise people could delete
//! a picture that it uses. A Custom Activity isn't one: it has its own copy.

use std::collections::HashSet;

use shared::domain::{
    circle::CircleId,
    course::CourseId,
    image::{
        user::{UserImageActivity, UserImagePlace, UserImageUse, UserImageUsesResponse},
        ImageId,
    },
    jig::JigId,
    module::{ModuleId, ModuleKind},
    playlist::PlaylistId,
    resource::ResourceId,
    user::UserId,
};
use sqlx::PgConnection;
use uuid::Uuid;

/// Everything that uses the picture: in the drafts, in what is published, and of other people.
pub async fn uses(
    db: &mut PgConnection,
    user: UserId,
    image: ImageId,
) -> sqlx::Result<UserImageUsesResponse> {
    let rows = sqlx::query!(
        //language=SQL
        r#"
with used as (
    select 'jig' as place, jig.id, data.display_name as name, author_id, draft_id = data.id as is_draft,
           module.id as module_id, module.stable_id, module.kind, module.index
    from jig_data_module module
             join jig_data data on data.id = jig_data_id
             join jig on data.id in (draft_id, live_id)
    where own_pictures_in(contents) @> array [$1::uuid]
    union all
    select 'jig', jig.id, data.display_name, author_id, draft_id = data.id, null, null, null, null
    from jig_data_additional_resource
             join jig_data data on data.id = jig_data_id
             join jig on data.id in (draft_id, live_id)
    where resource_content ->> 'imageId' = $1::uuid::text
    union all
    select 'course', course.id, data.display_name, author_id, draft_id = data.id, null, null, null, null
    from course_data data
             join course on data.id in (draft_id, live_id)
    where data.id in (select course_data_id from course_data_module where own_pictures_in(contents) @> array [$1::uuid]
                      union all
                      select course_data_id from course_data_unit where value ->> 'imageId' = $1::uuid::text
                      union all
                      select course_data_id from course_data_resource where resource_content ->> 'imageId' = $1::uuid::text)
    union all
    select 'playlist', playlist.id, data.display_name, author_id, draft_id = data.id, null, null, null, null
    from playlist_data data
             join playlist on data.id in (draft_id, live_id)
    where data.id in (select playlist_data_id from playlist_data_module where own_pictures_in(contents) @> array [$1::uuid]
                      union all
                      select playlist_data_id from playlist_data_resource where resource_content ->> 'imageId' = $1::uuid::text)
    union all
    select 'resource', resource.id, data.display_name, author_id, draft_id = data.id, null, null, null, null
    from resource_data data
             join resource on data.id in (draft_id, live_id)
    where data.id in (select resource_data_id from resource_data_module where own_pictures_in(contents) @> array [$1::uuid]
                      union all
                      select resource_data_id from resource_data_resource where resource_content ->> 'imageId' = $1::uuid::text)
    union all
    select 'circle', id, display_name, creator_id, true, null, null, null, null
    from circle where image = $1
    union all
    select 'profile', user_id, '', user_id, true, null, null, null, null
    from user_profile where profile_image_id = $1
    union all
    -- Only its own user can choose a picture for a school
    select 'school', school_id, school_name::text, $2::uuid, true, null, null, null, null
    from school where profile_image_id = $1
)
select place as "place!", id as "id!", name as "name!", author_id as "author_id?", is_draft as "is_draft!",
       module_id as "module_id?", stable_id as "stable_id?", kind as "kind?: ModuleKind", index as "index?"
from used
order by is_draft desc, name, id, index
"#,
        image.0,
        user.0,
    )
    .fetch_all(db)
    .await?;

    let mut others: HashSet<(String, Uuid)> = HashSet::new();
    // A published version has the same activities as its draft, under other ids
    let mut seen: HashSet<(String, Uuid, Option<Uuid>)> = HashSet::new();
    let mut uses = Vec::new();
    for row in rows {
        if row.author_id != Some(user.0) {
            others.insert((row.place, row.id));
            continue;
        }
        if !seen.insert((row.place.clone(), row.id, row.stable_id)) {
            continue;
        }
        let place = match row.place.as_str() {
            "course" => UserImagePlace::Course(CourseId(row.id)),
            "playlist" => UserImagePlace::Playlist(PlaylistId(row.id)),
            "resource" => UserImagePlace::Resource(ResourceId(row.id)),
            "circle" => UserImagePlace::Circle(CircleId(row.id)),
            "profile" => UserImagePlace::Profile,
            "school" => UserImagePlace::School,
            _ => match (row.module_id, row.kind, row.index) {
                (Some(id), Some(kind), Some(index)) => {
                    UserImagePlace::Activity(UserImageActivity {
                        jig_id: JigId(row.id),
                        module_id: ModuleId(id),
                        kind,
                        index: index as u16,
                    })
                }
                _ => UserImagePlace::Jig(JigId(row.id)),
            },
        };
        uses.push(UserImageUse {
            place,
            name: row.name,
            is_published_only: !row.is_draft,
        });
    }
    Ok(UserImageUsesResponse {
        uses,
        used_by_others: others.len() as u32,
    })
}
