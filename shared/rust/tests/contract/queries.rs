//! Query-string goldens: one populated request per GET endpoint whose `Req` is not `()`, encoded
//! the way the old client did (serde_qs 0.8.5) and decoded the way the backend does (actix
//! `web::Query`). The future TypeScript query encoder must reproduce `query` from `value`.

use serde::de::DeserializeOwned;
use uuid::Uuid;

use shared::api::endpoints::{
    additional_resource, admin, agent, category, circle, course, html_package, image, jig, locale,
    playlist, resource, search, student, tracing_alphabet, user,
};
use shared::api::ApiEndpoint;
use shared::domain::asset::{AssetId, DraftOrLive, OrderBy, PrivacyLevel, UserOrMe};
use shared::domain::category::{CategoryId, CategoryTreeScope};
use shared::domain::image::ImageSize;
use shared::domain::jig::JigId;
use shared::domain::meta::{
    AffiliationId, AgeRangeId, ImageStyleId, ImageTagIndex, ResourceTypeId,
};
use shared::domain::user::{UserBadge, UserId};

use super::golden::{query, QueryGolden, Typed};

fn id(n: u128) -> Uuid {
    Uuid::from_u128(0x0000_0000_0000_4000_8000_0000_0000_0000 | n)
}

/// Ties a golden to its endpoint at compile time: `req` must be that endpoint's `Req`.
fn q<E: ApiEndpoint>(endpoint: &'static str, req: &E::Req) -> QueryGolden
where
    E::Req: DeserializeOwned + Typed,
{
    query(endpoint, req)
}

#[allow(clippy::too_many_lines)]
pub fn all() -> Vec<QueryGolden> {
    let me = || Some(UserOrMe::Me);
    vec![
        q::<additional_resource::GetDraft>(
            "additional_resource.GetDraft",
            &shared::domain::additional_resource::AssetIdResource {
                asset_id: Some(AssetId::JigId(JigId(id(0x01)))),
            },
        ),
        q::<additional_resource::GetLive>(
            "additional_resource.GetLive",
            &shared::domain::additional_resource::AssetIdResource {
                asset_id: Some(AssetId::PlaylistId(shared::domain::playlist::PlaylistId(
                    id(0x02),
                ))),
            },
        ),
        q::<admin::AdminUserExport>(
            "admin.AdminUserExport",
            &shared::domain::admin::AdminUserExportRequest {
                date_filter_type: shared::domain::admin::DateFilterType::OnlyNew,
                from_date: Some(chrono::DateTime::from_timestamp(1_714_566_600, 0).expect("time")),
                to_date: None,
                blocked: Some(false),
            },
        ),
        q::<admin::SearchSchools>(
            "admin.SearchSchools",
            &shared::domain::admin::SearchSchoolsParams {
                q: Some("hillel".into()),
                verified: Some(true),
                page: 2.into(),
                page_limit: 25.into(),
            },
        ),
        q::<category::Get>(
            "category.Get",
            &shared::domain::category::GetCategoryRequest {
                ids: vec![id(0xc1), id(0xc2)],
                scope: Some(CategoryTreeScope::Descendants),
            },
        ),
        q::<circle::Browse>(
            "circle.Browse",
            &shared::domain::circle::CircleBrowseQuery {
                creator_id: me(),
                users: vec![UserId(id(0x0e))],
                page: Some(1),
                page_limit: Some(10),
                order_by: Some(shared::domain::circle::OrderBy::MemberCount),
            },
        ),
        q::<circle::BrowseMembers>(
            "circle.BrowseMembers",
            &shared::domain::circle::BrowseMembersQuery { admin: Some(true) },
        ),
        q::<circle::Search>(
            "circle.Search",
            &shared::domain::circle::CircleSearchQuery {
                q: "teachers".into(),
                page: Some(0),
                creator_id: me(),
                creator_name: Some("Ana".into()),
                page_limit: Some(5),
            },
        ),
        q::<course::Browse>(
            "course.Browse",
            &shared::domain::course::CourseBrowseQuery {
                is_published: Some(true),
                author_id: me(),
                page: Some(1),
                draft_or_live: Some(DraftOrLive::Draft),
                privacy_level: vec![PrivacyLevel::Public, PrivacyLevel::Unlisted],
                blocked: Some(false),
                page_limit: Some(20),
                resource_types: vec![ResourceTypeId(id(0x70))],
                order_by: Some(shared::domain::course::OrderBy::PlayCount),
            },
        ),
        q::<course::Search>(
            "course.Search",
            &shared::domain::course::CourseSearchQuery {
                q: "aleph".into(),
                page: Some(2),
                language: Some("he".into()),
                privacy_level: vec![PrivacyLevel::Public],
                categories: vec![CategoryId(id(0xc1)), CategoryId(id(0xc2))],
                ..Default::default()
            },
        ),
        q::<image::Browse>(
            "image.Browse",
            &shared::domain::image::ImageBrowseQuery {
                is_published: Some(true),
                size: Some(ImageSize::Sticker),
                page: Some(3),
                page_limit: Some(50),
            },
        ),
        q::<image::Search>(
            "image.Search",
            &shared::domain::image::ImageSearchQuery {
                q: "cat".into(),
                size: Some(ImageSize::Canvas),
                styles: vec![ImageStyleId(id(0x51))],
                age_ranges: vec![AgeRangeId(id(0x71))],
                affiliations: vec![AffiliationId(id(0x72))],
                tags: vec![ImageTagIndex(3), ImageTagIndex(7)],
                is_premium: Some(false),
                ..Default::default()
            },
        ),
        q::<image::recent::List>(
            "image.recent.List",
            &shared::domain::image::recent::UserRecentImageListRequest {
                limit: 12,
                used_as: Some(shared::domain::image::recent::RecentImageUse::Background),
            },
        ),
        q::<agent::ListJigs>(
            "agent.ListJigs",
            &shared::domain::agent::AgentJigListQuery {
                q: Some("Noah & co".to_owned()),
                page: Some(1),
            },
        ),
        q::<agent::SearchImages>(
            "agent.SearchImages",
            &shared::domain::agent::AgentImageSearchQuery {
                q: "red apple".to_owned(),
                page: Some(1),
            },
        ),
        q::<agent::ListOwnImages>(
            "agent.ListOwnImages",
            &shared::domain::agent::AgentOwnImagesQuery {
                q: Some("red apple".to_owned()),
                after: Some(shared::domain::image::ImageId(uuid::Uuid::nil())),
            },
        ),
        q::<agent::ReadSourceFile>(
            "agent.ReadSourceFile",
            &shared::domain::agent::AgentSourceFileQuery {
                path: "src/a & b.md".to_owned(),
            },
        ),
        q::<html_package::AdminList>(
            "html_package.AdminList",
            &shared::domain::html_package::AdminHtmlPackageListQuery {
                status: Some(shared::domain::html_package::HtmlPackageStatus::Rejected),
                page: Some(1),
            },
        ),
        q::<image::user::List>(
            "image.user.List",
            &shared::domain::image::user::UserImageListQuery {
                kind: Some(ImageSize::UserProfile),
                q: Some("red apple".to_owned()),
                after: Some(shared::domain::image::ImageId(uuid::Uuid::nil())),
            },
        ),
        q::<image::ai_edit::ListSessions>(
            "image.ai_edit.ListSessions",
            &shared::domain::image::ai_edit::ImageAiSessionListQuery {
                source_image_id: shared::domain::image::ImageId(id(0x1a)),
            },
        ),
        q::<image::generate::ListGenerated>(
            "image.generate.ListGenerated",
            &shared::domain::image::generate::GeneratedImageListQuery {
                q: "כלב & cat".into(),
            },
        ),
        q::<jig::Browse>(
            "jig.Browse",
            &shared::domain::jig::JigBrowseQuery {
                is_published: Some(true),
                author_id: me(),
                page: Some(1),
                draft_or_live: Some(DraftOrLive::Live),
                privacy_level: vec![PrivacyLevel::Public, PrivacyLevel::Unlisted],
                blocked: Some(false),
                page_limit: Some(20),
                resource_types: vec![ResourceTypeId(id(0x70)), ResourceTypeId(id(0x71))],
                order_by: Some(OrderBy::PublishedAt),
                built_with_ai_creator: Some(true),
            },
        ),
        q::<jig::ListLiked>(
            "jig.ListLiked",
            &shared::domain::jig::ListLikedRequest {
                page: Some(1),
                page_limit: Some(12),
            },
        ),
        q::<jig::ListPlayed>(
            "jig.ListPlayed",
            &shared::domain::jig::ListPlayedRequest {
                page: Some(0),
                page_limit: Some(6),
            },
        ),
        q::<jig::Search>(
            "jig.Search",
            &shared::domain::jig::JigSearchQuery {
                q: "shabbat & friends".into(),
                page: Some(1),
                language: Some("en".into()),
                age_ranges: vec![AgeRangeId(id(0x71))],
                affiliations: vec![AffiliationId(id(0x72))],
                categories: vec![CategoryId(id(0xc1))],
                author_id: Some(UserOrMe::User(UserId(id(0x0e)))),
                privacy_level: vec![PrivacyLevel::Public],
                is_rated: Some(true),
                ..Default::default()
            },
        ),
        q::<jig::codes::JigCodeList>(
            "jig.codes.JigCodeList",
            &shared::domain::jig::codes::JigCodeListRequest {
                jig_id: Some(JigId(id(0x01))),
            },
        ),
        q::<locale::entry::List>(
            "locale.entry.List",
            &shared::domain::locale::ListEntryQuery {
                bundles: vec![id(0xb1), id(0xb2)],
                group_by: shared::domain::locale::ListEntryGroupBy::Bundle,
            },
        ),
        q::<playlist::Browse>(
            "playlist.Browse",
            &shared::domain::playlist::PlaylistBrowseQuery {
                author_id: me(),
                draft_or_live: Some(DraftOrLive::Draft),
                privacy_level: vec![PrivacyLevel::Private],
                resource_types: vec![ResourceTypeId(id(0x70))],
                order_by: Some(OrderBy::CreatedAt),
                ..Default::default()
            },
        ),
        q::<playlist::ListLiked>(
            "playlist.ListLiked",
            &shared::domain::playlist::ListLikedRequest {
                page: Some(2),
                page_limit: None,
            },
        ),
        q::<playlist::Search>(
            "playlist.Search",
            &shared::domain::playlist::PlaylistSearchQuery {
                q: "holidays".into(),
                items: vec![JigId(id(0x01)), JigId(id(0x02))],
                categories: vec![CategoryId(id(0xc1))],
                privacy_level: vec![PrivacyLevel::Public],
                ..Default::default()
            },
        ),
        q::<resource::Browse>(
            "resource.Browse",
            &shared::domain::resource::ResourceBrowseQuery {
                is_published: Some(false),
                author_id: me(),
                order_by: Some(OrderBy::CreatedAt),
                ..Default::default()
            },
        ),
        q::<resource::ListLiked>(
            "resource.ListLiked",
            &shared::domain::resource::ListLikedRequest {
                page: None,
                page_limit: Some(30),
            },
        ),
        q::<resource::Search>(
            "resource.Search",
            &shared::domain::resource::ResourceSearchQuery {
                q: "worksheet".into(),
                resource_types: vec![ResourceTypeId(id(0x70))],
                privacy_level: vec![PrivacyLevel::Public, PrivacyLevel::Unlisted],
                blocked: Some(false),
                ..Default::default()
            },
        ),
        q::<search::WebImageSearch>(
            "search.WebImageSearch",
            &shared::domain::search::WebImageSearchQuery {
                q: "sun".into(),
                image_type: Some(shared::domain::search::ImageType::Clipart),
            },
        ),
        q::<student::LibraryPictures>(
            "student.LibraryPictures",
            &shared::domain::student::StudentPictureQuery {
                q: "כלב & cat".into(),
                page: 2,
            },
        ),
        q::<tracing_alphabet::List>(
            "tracing_alphabet.List",
            &shared::domain::tracing_alphabet::TracingAlphabetListQuery {
                include_hidden: true,
            },
        ),
        q::<user::Browse>(
            "user.Browse",
            &shared::domain::user::UserBrowseQuery {
                user_id: Some(UserId(id(0x0e))),
                page: Some(1),
                page_limit: Some(10),
                badge: vec![UserBadge::JiTeam],
                blocked: Some(true),
                flagged: None,
            },
        ),
        q::<user::SearchUser>(
            "user.SearchUser",
            &shared::domain::user::UserSearchQuery {
                q: "ana".into(),
                user_id: None,
                page: Some(0),
                page_limit: Some(10),
                blocked: None,
                flagged: Some(true),
            },
        ),
        q::<user::UserLookup>(
            "user.UserLookup",
            &shared::domain::user::UserLookupQuery {
                id: None,
                name: Some("ana".into()),
            },
        ),
        q::<user::BrowseFollowers>(
            "user.public_user.BrowseFollowers",
            &shared::domain::user::public_user::BrowsePublicUserFollowersQuery {
                page: Some(1),
                page_limit: Some(10),
            },
        ),
        q::<user::BrowseFollowing>(
            "user.public_user.BrowseFollowing",
            &shared::domain::user::public_user::BrowsePublicUserFollowingsQuery {
                page: Some(1),
                page_limit: Some(10),
            },
        ),
        q::<user::BrowsePublicUser>(
            "user.public_user.BrowsePublicUser",
            &shared::domain::user::public_user::UserBrowseQuery {
                page: Some(1),
                page_limit: Some(10),
                circles: vec![shared::domain::circle::CircleId(id(0xc0))],
                order_by: Some(shared::domain::user::public_user::OrderBy::AssetCount),
                badge: vec![UserBadge::MasterTeacher, UserBadge::JiTeam],
            },
        ),
        q::<user::BrowseUserJigs>(
            "user.public_user.BrowseUserJigs",
            &shared::domain::user::public_user::BrowsePublicUserJigsQuery {
                page: Some(0),
                page_limit: Some(4),
            },
        ),
        q::<user::BrowsePlaylists>(
            "user.public_user.BrowseUserPlaylists",
            &shared::domain::user::public_user::BrowsePublicUserPlaylistsQuery {
                page: Some(0),
                page_limit: Some(4),
            },
        ),
        q::<user::BrowseResources>(
            "user.public_user.BrowseUserResources",
            &shared::domain::user::public_user::BrowsePublicUserResourcesQuery {
                page: Some(0),
                page_limit: Some(4),
            },
        ),
        q::<user::Search>(
            "user.public_user.SearchPublicUser",
            &shared::domain::user::public_user::SearchPublicUserQuery {
                q: "ana".into(),
                languages_spoken: vec!["en".into(), "he".into()],
                persona: vec!["Teacher".into()],
                ..Default::default()
            },
        ),
    ]
}

/// GET endpoints with a request type that deliberately have no golden. Empty: every one has one.
pub const EXCLUDED: &[(&str, &str)] = &[];
