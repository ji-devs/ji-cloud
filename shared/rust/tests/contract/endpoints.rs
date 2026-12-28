//! The endpoint registry: one entry per `impl ApiEndpoint`, keyed by module path. Req/Res/Err and
//! the path come from the trait, so the registry cannot drift from the Rust definitions; the part
//! accessors (`p.0`, `p.1`, ..) are compile-checked against each endpoint's `Path` tuple struct.

use std::any::TypeId;

use shared::api::endpoints::{
    account, additional_resource, admin, agent, ai_creator, animation, audio, billing, category,
    circle, class, connected_app, course, html_package, image, jig, limits, locale, media, meta,
    module, pdf, playlist, resource, say_it, search, session, student, tracing_alphabet, user,
    visibility, word_puzzles,
};
use shared::api::{ApiEndpoint, PathParts};
use ts_rs::TS;

use super::emit::{cfg, Reach};

/// Documented irregularities, each with the source line that shows it.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Flag {
    /// `Req = ()` but the handler reads the request body as raw bytes (actix `Payload`).
    RawBody(&'static str),
    /// The handler reads `Req` from the query string even though the method is not GET.
    ReqInQuery(&'static str),
    /// Some success branches answer with this status and an empty body although `Res` is not `()`.
    EmptySuccessBody(u16, &'static str),
    /// The success body is an Excel file, not JSON.
    ExcelFile(&'static str),
    /// A success branch answers with this status and a JSON body of another type than `Res`
    /// (named by its exported TypeScript name).
    SuccessBodyDiffers(u16, &'static str, &'static str),
}

/// How a path part value becomes a path segment (`PathPart::get_path_string`).
pub trait PathPartTs {
    /// TypeScript type of the value the caller passes.
    fn ts() -> String;
    /// `uuid` (hyphenated, as-is), `decimal`, `serde-string` (the value's own JSON string), `unimplemented` (the Rust impl panics).
    const FORMAT: &'static str;
}

macro_rules! uuid_parts {
    ($($t:ty),* $(,)?) => {$(
        impl PathPartTs for $t {
            fn ts() -> String { <$t as TS>::name(&cfg()) }
            const FORMAT: &'static str = "uuid";
        }
    )*};
}

uuid_parts!(
    shared::domain::additional_resource::AdditionalResourceId,
    shared::domain::connected_app::ConnectedAppId,
    shared::domain::html_package::HtmlPackageId,
    shared::domain::ai_creator::AiCreatorJobId,
    shared::domain::animation::AnimationId,
    shared::domain::audio::AudioId,
    shared::domain::billing::SchoolId,
    shared::domain::billing::SchoolNameId,
    shared::domain::category::CategoryId,
    shared::domain::circle::CircleId,
    shared::domain::class::ClassId,
    shared::domain::class::GivenJigId,
    shared::domain::class::StudentId,
    shared::domain::course::CourseId,
    shared::domain::course::unit::CourseUnitId,
    shared::domain::image::ImageId,
    shared::domain::image::ai_edit::ImageAiRunId,
    shared::domain::image::ai_edit::ImageAiSessionId,
    shared::domain::image::ai_edit::ImageAiVariationId,
    shared::domain::image::generate::ImageGenerationId,
    shared::domain::jig::JigId,
    shared::domain::jig::curation::CommentId,
    shared::domain::jig::report::ReportId,
    shared::domain::module::ModuleId,
    shared::domain::pdf::PdfId,
    shared::domain::playlist::PlaylistId,
    shared::domain::resource::ResourceId,
    shared::domain::resource::curation::CommentId,
    shared::domain::resource::report::ReportId,
    shared::domain::student::FeedbackId,
    shared::domain::tracing_alphabet::TracingAlphabetId,
    shared::domain::user::UserId,
);

impl PathPartTs for uuid::Uuid {
    fn ts() -> String {
        "string".into()
    }
    const FORMAT: &'static str = "uuid";
}

macro_rules! decimal_parts {
    ($($t:ty),*) => {$(
        impl PathPartTs for $t {
            fn ts() -> String { "number".into() }
            const FORMAT: &'static str = "decimal";
        }
    )*};
}
decimal_parts!(i16, i32, u16, u32);

/// The derived `PathPart` formats the inner i32, not JigCode's zero-padded `ToString`.
impl PathPartTs for shared::domain::jig::codes::JigCode {
    fn ts() -> String {
        <Self as TS>::name(&cfg())
    }
    const FORMAT: &'static str = "decimal";
}

macro_rules! serde_string_parts {
    ($($t:ty),*) => {$(
        impl PathPartTs for $t {
            fn ts() -> String { <$t as TS>::name(&cfg()) }
            const FORMAT: &'static str = "serde-string";
        }
    )*};
}
serde_string_parts!(
    shared::domain::asset::AssetType,
    shared::domain::session::OAuthUrlKind,
    shared::domain::session::GetOAuthUrlServiceKind
);

impl PathPartTs for url::Url {
    fn ts() -> String {
        "string".into()
    }
    const FORMAT: &'static str = "unimplemented";
}

pub struct Part {
    pub ts: String,
    pub format: &'static str,
}

pub fn part<P, T: PathPartTs>(_field: fn(P) -> T) -> Part {
    Part {
        ts: T::ts(),
        format: T::FORMAT,
    }
}

pub struct Entry {
    /// the defining module path of the endpoint type, from `std::any::type_name`
    pub key: String,
    /// last segment of the `Path` type's name
    pub path_type: String,
    pub method: &'static str,
    pub path: &'static str,
    pub parts: Vec<Part>,
    pub req: String,
    pub res: String,
    pub err: String,
    pub req_is_unit: bool,
    pub flags: Vec<Flag>,
    /// adds the endpoint's Req/Res/Err to a reachability walk
    pub reach: fn(&mut Reach),
}

impl Entry {
    pub fn new<E>(parts: Vec<Part>, flags: Vec<Flag>) -> Self
    where
        E: ApiEndpoint + 'static,
        E::Req: TS + 'static,
        E::Res: TS,
        E::Err: TS,
    {
        let cfg = cfg();
        let full = std::any::type_name::<E>();
        let key = full
            .strip_prefix("shared::api::endpoints::")
            .unwrap_or_else(|| panic!("{full} is not an endpoint type"))
            .replace("::", ".");
        let path_type = std::any::type_name::<E::Path>()
            .rsplit("::")
            .next()
            .unwrap_or_default()
            .to_owned();
        Self {
            key,
            path_type,
            method: E::METHOD.as_str(),
            path: <E::Path as PathParts>::PATH,
            parts,
            req: <E::Req as TS>::name(&cfg),
            res: <E::Res as TS>::name(&cfg),
            err: <E::Err as TS>::name(&cfg),
            req_is_unit: TypeId::of::<E::Req>() == TypeId::of::<()>(),
            flags,
            reach: |r| {
                r.root::<E::Req>();
                r.root::<E::Res>();
                r.root::<E::Err>();
            },
        }
    }

    /// Placeholder names in path order (`/v1/{asset_type}/module/{module_id}` -> asset_type, module_id).
    pub fn part_names(&self) -> Vec<&'static str> {
        self.path
            .split('{')
            .skip(1)
            .map(|s| s.split('}').next().expect("closing brace"))
            .collect()
    }

    /// Where `Req` travels: `query` for GET, `json` body otherwise, `none` when it is `()`.
    pub fn req_in(&self) -> &'static str {
        if self.req_is_unit {
            "none"
        } else if self.method == "GET"
            || self.flags.iter().any(|f| matches!(f, Flag::ReqInQuery(_)))
        {
            "query"
        } else {
            "json"
        }
    }
}

macro_rules! ep {
    ($e:path, [$($i:tt),*] $(, $flag:expr)* $(,)?) => {
        Entry::new::<$e>(
            vec![$(part(|p: <$e as ApiEndpoint>::Path| p.$i)),*],
            vec![$($flag),*],
        )
    };
}

/// Sorted by key; each key comes from its endpoint type, so the two cannot disagree.
pub fn all() -> Vec<Entry> {
    let mut entries = vec![
        ep!(account::CreateSchoolAccount, []),
        ep!(account::DeleteSchoolAccount, [0]),
        ep!(account::GetIndividualAccount, []),
        ep!(account::GetSchoolAccount, [0]),
        ep!(account::UpdateSchoolAccount, [0]),
        ep!(additional_resource::Create, []),
        ep!(additional_resource::Delete, [0]),
        ep!(additional_resource::GetDraft, [0]),
        ep!(additional_resource::GetLive, [0]),
        ep!(additional_resource::Update, [0]),
        ep!(
            admin::AdminJigExport,
            [],
            Flag::ExcelFile("backend/api/src/http/endpoints/admin.rs:119,133")
        ),
        ep!(
            admin::AdminPlaylistExport,
            [],
            Flag::ExcelFile("backend/api/src/http/endpoints/admin.rs:128,133")
        ),
        ep!(admin::AdminSendPasswordReset, [0]),
        ep!(admin::AdminSwitchToBasicAuth, [0]),
        ep!(
            admin::AdminUserExport,
            [],
            Flag::ExcelFile("backend/api/src/http/endpoints/admin.rs:110,133")
        ),
        ep!(admin::CreateSchoolName, []),
        ep!(admin::CreateUpdateSubscriptionPlans, []),
        ep!(admin::DeleteUserAccount, [0]),
        ep!(admin::GetAdminSchoolAccount, [0]),
        ep!(admin::GetImageGenerationSettings, []),
        ep!(admin::GetSchoolNames, []),
        ep!(admin::GetSearchSettings, []),
        ep!(admin::Impersonate, [0]),
        ep!(admin::ImportSchoolNames, []),
        ep!(admin::InviteUsers, []),
        ep!(admin::RemoveUserFromSchool, [0]),
        ep!(admin::SearchSchools, []),
        ep!(admin::SetAccountTierOverride, [0]),
        ep!(admin::SetInternalSchoolName, [0]),
        ep!(admin::UpdateImageGenerationSettings, []),
        ep!(admin::UpdateSchoolName, [0]),
        ep!(admin::UpdateSearchSettings, []),
        ep!(admin::VerifySchool, []),
        ep!(ai_creator::Advance, [0]),
        ep!(ai_creator::Approve, [0]),
        ep!(ai_creator::AssessReviewTheme, [0]),
        ep!(ai_creator::AssessReviewUpdate, [0]),
        ep!(ai_creator::Build, []),
        ep!(ai_creator::CancelBuild, [0]),
        ep!(ai_creator::Chat, []),
        ep!(ai_creator::GetBuildStatus, [0]),
        ep!(ai_creator::QuestionBankGetDraft, [0]),
        ep!(ai_creator::QuestionBankGetLive, [0]),
        ep!(ai_creator::QuestionBankUpdate, [0]),
        ep!(ai_creator::Regenerate, [0]),
        ep!(ai_creator::Shorten, [0]),
        // the handler also reads a `SourceFileQuery` from the query string, which `Req` does not say
        ep!(
            ai_creator::SourceFile,
            [],
            Flag::RawBody("backend/api/src/http/endpoints/ai_creator.rs:130")
        ),
        ep!(ai_creator::SourceLink, []),
        ep!(ai_creator::Suggestions, []),
        ep!(animation::Create, []),
        ep!(animation::Delete, [0]),
        ep!(animation::Get, [0]),
        ep!(
            animation::Upload,
            [0],
            Flag::RawBody("backend/api/src/http/endpoints/animation.rs:93")
        ),
        ep!(
            audio::user::Create,
            [],
            Flag::RawBody("backend/api/src/http/endpoints/audio.rs:42")
        ),
        ep!(audio::user::Delete, [0]),
        ep!(audio::user::Get, [0]),
        ep!(audio::user::List, []),
        ep!(
            audio::user::Upload,
            [0],
            Flag::RawBody("backend/api/src/http/endpoints/audio.rs:59")
        ),
        ep!(billing::AdminUpgradeSubscriptionPlan, []),
        ep!(billing::CreateCustomerPortalLink, []),
        ep!(billing::CreateSetupIntent, []),
        ep!(billing::CreateSubscription, []),
        ep!(billing::UpdateSubscriptionCancellation, []),
        ep!(billing::UpdateSubscriptionPaused, []),
        ep!(billing::UpgradeSubscriptionPlan, []),
        ep!(category::Create, []),
        ep!(category::Delete, [0]),
        ep!(category::Get, []),
        ep!(category::Update, [0]),
        ep!(circle::Browse, []),
        ep!(circle::BrowseMembers, [0]),
        ep!(circle::Create, []),
        ep!(circle::Delete, [0]),
        ep!(circle::Get, [0]),
        ep!(circle::JoinCircle, [0]),
        ep!(circle::LeaveCircle, [0]),
        ep!(circle::RemoveMember, [0, 1]),
        ep!(circle::Search, []),
        ep!(circle::Update, [0]),
        ep!(class::AddFeedback, [0, 1]),
        ep!(class::AddStudents, [0]),
        ep!(class::ApproveCreation, [0, 1]),
        ep!(class::Archive, [0]),
        ep!(class::Create, []),
        ep!(class::Delete, [0]),
        ep!(class::DeleteCreation, [0, 1]),
        ep!(class::DeleteFeedback, [0, 1, 2]),
        ep!(class::DeleteStudent, [0, 1]),
        ep!(class::Get, [0]),
        ep!(class::Give, [0]),
        ep!(class::List, []),
        ep!(class::ListCreations, [0]),
        ep!(class::ListGiven, [0]),
        ep!(class::NewGivenCode, [0, 1]),
        ep!(class::NewPassword, [0, 1]),
        ep!(class::PlayCreation, [0, 1]),
        ep!(class::SetEarlyAccess, [0]),
        ep!(class::StopSharing, [0, 1]),
        ep!(class::TakeBack, [0, 1]),
        ep!(class::Update, [0]),
        ep!(class::UpdateGiven, [0, 1]),
        ep!(class::UpdateStudent, [0, 1]),
        ep!(course::Browse, []),
        ep!(course::Clone, [0]),
        ep!(course::CourseAdminDataUpdate, [0]),
        ep!(course::Create, []),
        ep!(course::Delete, [0]),
        ep!(course::GetDraft, [0]),
        ep!(course::GetLive, [0]),
        ep!(course::Play, [0]),
        ep!(course::Publish, [0]),
        ep!(course::Search, []),
        ep!(course::ShareUrl, [0]),
        ep!(course::UpdateDraftData, [0]),
        ep!(course::unit::Create, [0]),
        ep!(course::unit::Delete, [0, 1]),
        ep!(course::unit::GetDraft, [0, 1]),
        ep!(course::unit::GetLive, [0, 1]),
        ep!(course::unit::Update, [0, 1]),
        ep!(image::Browse, []),
        ep!(image::Create, []),
        ep!(image::Delete, [0]),
        ep!(image::Get, [0]),
        ep!(image::PutImageUsage, [0]),
        ep!(image::Search, []),
        ep!(image::UpdateMetadata, [0]),
        ep!(
            image::Upload,
            [0],
            Flag::RawBody("backend/api/src/http/endpoints/image.rs:71")
        ),
        ep!(image::ai_edit::CancelRun, [0, 1, 2]),
        ep!(image::ai_edit::CreateSession, [0]),
        ep!(image::ai_edit::DeleteSession, [0, 1]),
        ep!(image::ai_edit::DeleteVariation, [0, 1, 2]),
        ep!(image::ai_edit::GetRun, [0, 1, 2]),
        ep!(image::ai_edit::GetSession, [0, 1]),
        ep!(image::ai_edit::ListSessions, []),
        ep!(image::ai_edit::Save, [0, 1]),
        ep!(image::ai_edit::SendMessage, [0, 1]),
        ep!(image::ai_edit::SetCurrent, [0, 1]),
        ep!(image::generate::Generate, []),
        ep!(image::generate::ListGenerated, []),
        ep!(image::generate::Use, [0]),
        ep!(image::recent::Delete, [0]),
        ep!(image::recent::List, []),
        ep!(image::recent::Put, []),
        ep!(image::tag::Create, [0]),
        ep!(image::tag::Delete, [0]),
        ep!(image::tag::List, []),
        ep!(image::tag::Update, [0]),
        ep!(
            image::user::Create,
            [],
            Flag::RawBody("backend/api/src/http/endpoints/image/user.rs:25"),
            Flag::ReqInQuery("backend/api/src/http/endpoints/image/user.rs:29")
        ),
        ep!(image::user::Delete, [0]),
        ep!(image::user::Get, [0]),
        ep!(image::user::List, []),
        ep!(image::user::Uses, [0]),
        ep!(
            image::user::Upload,
            [0],
            Flag::RawBody("backend/api/src/http/endpoints/image/user.rs:46")
        ),
        ep!(jig::Browse, []),
        ep!(jig::Clone, [0]),
        ep!(jig::Count, []),
        ep!(jig::Create, []),
        ep!(jig::Delete, [0]),
        ep!(jig::Featured, []),
        ep!(jig::FeaturedUpdate, []),
        ep!(jig::GetDraft, [0]),
        ep!(jig::GetJigPlaylists, [0]),
        ep!(jig::GetLive, [0]),
        ep!(jig::JigAdminDataUpdate, [0]),
        ep!(jig::JigAdminTransfer, []),
        ep!(jig::Like, [0]),
        ep!(jig::Liked, [0]),
        ep!(jig::ListLiked, []),
        ep!(jig::ListPlayed, []),
        ep!(jig::Play, [0]),
        ep!(jig::Publish, [0]),
        ep!(jig::RemoveResource, [0]),
        ep!(jig::Search, []),
        ep!(jig::ShareUrl, [0]),
        ep!(jig::Trending, []),
        ep!(jig::Unlike, [0]),
        ep!(jig::UpdateDraftData, [0]),
        ep!(jig::UserPlay, [0]),
        ep!(
            jig::codes::Create,
            [],
            Flag::SuccessBodyDiffers(
                201,
                "JigCodeResponse",
                "backend/api/src/http/endpoints/jig/codes.rs:28"
            )
        ),
        ep!(jig::codes::GetJigCode, [0]),
        ep!(jig::codes::JigCodeList, []),
        ep!(jig::codes::JigCodeSessions, [0]),
        ep!(jig::codes::JigsWithCodes, []),
        ep!(jig::codes::Update, [0]),
        ep!(jig::codes::instance::Complete, []),
        ep!(jig::codes::instance::Create, []),
        ep!(jig::curation::CreateComment, [0]),
        ep!(jig::curation::GetComment, [0, 1]),
        ep!(jig::curation::GetCuration, [0]),
        ep!(jig::curation::UpdateCuration, [0]),
        ep!(jig::report::Create, [0]),
        ep!(jig::report::Get, [0, 1]),
        ep!(locale::bundle::List, []),
        ep!(locale::entry::Create, []),
        ep!(locale::entry::Delete, [0]),
        ep!(locale::entry::Get, [0]),
        ep!(locale::entry::List, []),
        ep!(locale::entry::Update, [0]),
        ep!(locale::item_kind::List, []),
        ep!(media::Create, []),
        ep!(media::DeleteId, [0]),
        ep!(media::DeleteUrl, [0]),
        ep!(media::GetId, [0]),
        ep!(media::GetUrl, [0]),
        ep!(meta::Get, []),
        ep!(module::Create, []),
        ep!(module::Delete, [0]),
        ep!(module::GetDraft, [0, 1]),
        ep!(module::GetLive, [0, 1]),
        ep!(module::Update, [0]),
        ep!(
            pdf::user::Create,
            [],
            Flag::RawBody("backend/api/src/http/endpoints/pdf.rs:42")
        ),
        ep!(pdf::user::Delete, [0]),
        ep!(pdf::user::Get, [0]),
        ep!(pdf::user::List, []),
        ep!(
            pdf::user::Upload,
            [0],
            Flag::RawBody("backend/api/src/http/endpoints/pdf.rs:59")
        ),
        ep!(playlist::Browse, []),
        ep!(playlist::Clone, [0]),
        ep!(playlist::Create, []),
        ep!(playlist::Delete, [0]),
        ep!(playlist::Featured, []),
        ep!(playlist::FeaturedUpdate, []),
        ep!(playlist::GetDraft, [0]),
        ep!(playlist::GetLive, [0]),
        ep!(playlist::Like, [0]),
        ep!(playlist::Liked, [0]),
        ep!(playlist::ListLiked, []),
        ep!(playlist::PlaylistAdminDataUpdate, [0]),
        ep!(playlist::Publish, [0]),
        ep!(playlist::Search, []),
        ep!(playlist::ShareUrl, [0]),
        ep!(playlist::Unlike, [0]),
        ep!(playlist::UpdateDraftData, [0]),
        ep!(playlist::View, [0]),
        ep!(resource::Browse, []),
        ep!(resource::Clone, [0]),
        ep!(resource::Count, []),
        ep!(resource::Create, []),
        ep!(resource::Delete, [0]),
        ep!(resource::GetDraft, [0]),
        ep!(resource::GetLive, [0]),
        ep!(resource::Like, [0]),
        ep!(resource::Liked, [0]),
        ep!(resource::ListLiked, []),
        ep!(resource::Publish, [0]),
        ep!(resource::ResourceAdminDataUpdate, [0]),
        ep!(resource::Search, []),
        ep!(resource::Unlike, [0]),
        ep!(resource::UpdateDraftData, [0]),
        ep!(resource::View, [0]),
        ep!(resource::curation::CreateComment, [0]),
        ep!(resource::curation::GetComment, [0, 1]),
        ep!(resource::curation::GetCuration, [0]),
        ep!(resource::curation::UpdateCuration, [0]),
        ep!(resource::report::Create, [0]),
        ep!(resource::report::Get, [0, 1]),
        ep!(search::CreateKey, []),
        ep!(search::WebImageSearch, []),
        ep!(session::Create, []),
        ep!(session::CreateOAuth, []),
        ep!(session::Delete, []),
        ep!(session::GetOAuthUrl, [0, 1]),
        ep!(student::AdminPlayJig, [0]),
        ep!(student::CardSignIn, []),
        ep!(student::CreateJig, []),
        ep!(student::DeleteJig, [0]),
        ep!(student::EntryCode, []),
        ep!(student::GetJig, [0]),
        ep!(student::LibraryPictures, []),
        ep!(student::ListGiven, []),
        ep!(student::ListJigs, []),
        ep!(student::Me, []),
        ep!(student::OpenFamilyLink, []),
        ep!(student::PlayGiven, [0]),
        ep!(student::PlayJig, [0]),
        ep!(student::SaveJig, [0]),
        ep!(student::SignIn, []),
        ep!(student::SignOut, []),
        ep!(student::SubmitJig, [0]),
        ep!(
            student::UploadPicture,
            [],
            Flag::RawBody("backend/api/src/http/endpoints/student_picture.rs:67")
        ),
        ep!(
            student::UploadRecording,
            [],
            Flag::RawBody("backend/api/src/http/endpoints/student_picture.rs:103")
        ),
        ep!(tracing_alphabet::Create, []),
        ep!(tracing_alphabet::Delete, [0]),
        ep!(tracing_alphabet::Get, [0]),
        ep!(tracing_alphabet::Hide, [0]),
        ep!(tracing_alphabet::List, []),
        ep!(tracing_alphabet::Unhide, [0]),
        ep!(tracing_alphabet::Update, [0]),
        ep!(tracing_alphabet::UpdateGlyph, [0, 1]),
        ep!(user::Browse, []),
        ep!(user::ChangePassword, []),
        ep!(user::Create, []),
        ep!(user::Delete, []),
        ep!(user::ResetEmail, []),
        ep!(user::ResetPassword, []),
        ep!(user::SearchUser, []),
        ep!(user::SwitchToBasicAuth, []),
        ep!(user::UserLookup, []),
        ep!(
            user::VerifyEmail,
            [],
            Flag::EmptySuccessBody(204, "backend/api/src/http/endpoints/user.rs:335,363")
        ),
        ep!(
            user::VerifyResetEmail,
            [],
            Flag::SuccessBodyDiffers(
                200,
                "ResetEmailResponse",
                "backend/api/src/http/endpoints/user.rs:816"
            )
        ),
        ep!(user::CreateColor, []),
        ep!(user::DeleteColor, [0]),
        ep!(user::GetColors, []),
        ep!(user::UpdateColor, [0]),
        ep!(user::CreateFont, []),
        ep!(user::DeleteFont, [0]),
        ep!(user::GetFonts, []),
        ep!(user::UpdateFont, [0]),
        ep!(user::CreateProfile, []),
        ep!(user::Profile, []),
        ep!(user::PatchProfile, []),
        ep!(user::PatchProfileAdminData, [0]),
        ep!(user::BrowseFollowers, [0]),
        ep!(user::BrowseFollowing, [0]),
        ep!(user::BrowsePublicUser, []),
        ep!(user::BrowseUserJigs, [0]),
        ep!(user::BrowsePlaylists, [0]),
        ep!(user::BrowseResources, [0]),
        ep!(user::Follow, [0]),
        ep!(user::GetPublicUser, [0]),
        ep!(user::Search, []),
        ep!(user::Unfollow, [0]),
        ep!(agent::CheckHtmlPackage, [0]),
        ep!(agent::CheckSource, [0, 1]),
        ep!(agent::CreateHtmlPackage, []),
        ep!(agent::CreateHtmlPackageFromText, []),
        ep!(agent::CreateJig, []),
        ep!(agent::CreateModule, [0]),
        ep!(agent::CreateSource, [0, 1]),
        ep!(agent::CreateSourceFromText, [0, 1]),
        ep!(agent::DeleteModule, [0, 1]),
        ep!(agent::DownloadSource, [0, 1]),
        ep!(agent::GenerateImage, []),
        ep!(agent::GetHtmlPackage, [0]),
        ep!(agent::GetJig, [0]),
        ep!(agent::GetSource, [0, 1]),
        ep!(agent::ListJigs, []),
        ep!(agent::ListOwnImages, []),
        ep!(agent::ReadSourceFile, [0, 1]),
        ep!(agent::SearchImages, []),
        ep!(agent::StartAudioUpload, []),
        ep!(agent::StartImageUpload, []),
        ep!(agent::UpdateJig, [0]),
        ep!(agent::UpdateModule, [0, 1]),
        ep!(
            agent::UploadAudio,
            [],
            Flag::RawBody("backend/api/src/http/endpoints/agent.rs:658"),
            Flag::ReqInQuery("backend/api/src/http/endpoints/agent.rs:662"),
        ),
        ep!(
            agent::UploadImage,
            [],
            Flag::RawBody("backend/api/src/http/endpoints/agent.rs:553"),
            Flag::ReqInQuery("backend/api/src/http/endpoints/agent.rs:557"),
        ),
        ep!(connected_app::Approve, []),
        ep!(connected_app::Delete, [0]),
        ep!(connected_app::List, []),
        ep!(connected_app::Request, []),
        ep!(html_package::AdminList, []),
        ep!(html_package::AdminRecheck, [0]),
        ep!(html_package::AdminUpdate, [0]),
        ep!(html_package::Check, [0]),
        ep!(html_package::CheckSource, [0, 1]),
        ep!(html_package::CopySource, [0, 1]),
        ep!(html_package::Create, []),
        ep!(html_package::CreateSource, [0, 1]),
        ep!(html_package::DeleteSource, [0, 1]),
        ep!(html_package::DownloadSource, [0, 1]),
        ep!(html_package::Get, [0]),
        ep!(html_package::GetLimits, []),
        ep!(html_package::GetPrompt, []),
        ep!(html_package::GetSource, [0, 1]),
        ep!(html_package::UpdatePrompt, []),
        // the handler also reads a `ListenQuery` from the query string, which `Req` does not say
        ep!(
            say_it::Listen,
            [],
            Flag::RawBody("backend/api/src/http/endpoints/say_it.rs:128")
        ),
        ep!(say_it::SuggestSayings, []),
        ep!(limits::AdminGet, []),
        ep!(limits::AdminUpdate, []),
        ep!(limits::Get, []),
        ep!(visibility::AdminGet, []),
        ep!(visibility::AdminUpdate, []),
        ep!(visibility::GetHidden, []),
        ep!(word_puzzles::SuggestClues, []),
        ep!(word_puzzles::SuggestWords, []),
    ];
    entries.sort_by(|a, b| a.key.cmp(&b.key));
    entries
}
