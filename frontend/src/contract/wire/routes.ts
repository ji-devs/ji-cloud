// The Route value of frontend/apps/crates/utils/src/routes.rs, and the shape of its to_string / from_url table.
//
// Owns: a TypeScript mirror of `enum Route` and every enum and struct it holds, plus the row types of
// fixtures/routes.json, which records, for every variant, the URL Route::to_string gives and what Route::from_url
// makes of that URL again (including the forms that do not round-trip and the URLs that crash). The implementation of
// to_string / from_url is lib/routes; it is tested against that table.
// External contract: every public URL, path segment and query or hash parameter, e.g. /admin/features-jigs,
// draft_or_live, play_token, players_name, is_student, quota, direction, scoring, drag_assist, draft=true and
// iframe_data (bookmarks, shared links, the pages server). Consumers: lib/routes and everything that links.
// Cases: none of its own (the consuming slices add them); routes.test.ts checks the table against these types.
//
// Value form: the Rust value, not a serde form. A unit variant is its name ("Landing"); a variant with one field is
// { Name: value }; with several, { Name: [a, b] }. Struct fields keep their Rust names. Option is `T | null`; Box is
// transparent; id newtypes (JigId(Uuid), JigCode(u32)) are their inner value. Enums inside keep their Rust variant
// names ("Draft", "RightToLeft", "SchoolLevel1Annually"); the URL spellings are in the table, not in the type.
import type {
  AffiliationId,
  AgeRangeId,
  AiCreatorJobId,
  CategoryId,
  CircleId,
  ClassId,
  ConnectedAppRequest,
  CourseId,
  CourseUnitId,
  ImageId,
  ImageStyleId,
  ImageTagIndex,
  JigCode,
  JigId,
  ModuleId,
  PlaylistId,
  ResourceId,
  SchoolId,
  UserId,
} from "../generated/types";

/** shared::domain::asset::DraftOrLive, by variant name. */
export type RouteDraftOrLive = "Draft" | "Live";
/** shared::domain::jig::player::TextDirection, by variant name. */
export type RouteTextDirection = "LeftToRight" | "RightToLeft";
/** shared::domain::billing::PlanType, by variant name. */
export type RoutePlanType =
  | "IndividualBasicMonthly"
  | "IndividualBasicAnnually"
  | "IndividualProMonthly"
  | "IndividualProAnnually"
  | "SchoolLevel1Monthly"
  | "SchoolLevel2Monthly"
  | "SchoolLevel3Monthly"
  | "SchoolLevel4Monthly"
  | "SchoolUnlimitedMonthly"
  | "SchoolLevel1Annually"
  | "SchoolLevel2Annually"
  | "SchoolLevel3Annually"
  | "SchoolLevel4Annually"
  | "SchoolUnlimitedAnnually";
/** shared::domain::module::ModuleKind, by variant name (equal to its serde name). */
export type RouteModuleKind =
  | "Cover"
  | "Flashcards"
  | "Matching"
  | "Memory"
  | "Poster"
  | "TappingBoard"
  | "Tracing"
  | "Video"
  | "CardQuiz"
  | "DragDrop"
  | "Legacy"
  | "ResourceCover"
  | "FindAnswer"
  | "WordPuzzles"
  | "Embed"
  | "HtmlPackage"
  | "AlefBetWheel"
  | "ShoreshWheel"
  | "DigSite"
  | "SayIt";
/** shared::domain::image::ImageSize, by variant name. */
export type RouteImageSize = "Canvas" | "Sticker" | "UserProfile";

/** shared::domain::asset::AssetId. */
export type RouteAssetId = { JigId: JigId } | { PlaylistId: PlaylistId } | { ResourceId: ResourceId } | { CourseId: CourseId };

/** utils::asset::JigPlayerOptions (frontend/apps/crates/utils/src/asset.rs:183). */
export type JigPlayerOptions = {
  draft_or_live: RouteDraftOrLive;
  play_token: string | null;
  players_name: string | null;
  is_student: boolean;
  quota: boolean;
  direction: RouteTextDirection | null;
  scoring: boolean | null;
  drag_assist: boolean | null;
};
/** utils::asset::PlaylistPlayerOptions (asset.rs:227). */
export type PlaylistPlayerOptions = { draft_or_live: RouteDraftOrLive; is_student: boolean };
/** utils::asset::CoursePlayerOptions (asset.rs:236). */
export type CoursePlayerOptions = { draft_or_live: RouteDraftOrLive; is_student: boolean };

/** SearchQueryParams (routes.rs:72). */
export type SearchQueryParams = {
  q: string;
  language: string | null;
  is_rated: boolean | null;
  user_id: UserId | null;
  age_ranges: AgeRangeId[];
  affiliations: AffiliationId[];
  categories: CategoryId[];
};
/** CommunitySearchQuery (routes.rs:167). */
export type CommunitySearchQuery = { q: string };
/** LoginQuery (routes.rs:248). */
export type LoginQuery = { redirect: string; basic_tried_oauth: boolean };
/** RegisterQuery (routes.rs:233). */
export type RegisterQuery = { login_before_register: boolean };
/** WelcomeParams (routes.rs:108). */
export type WelcomeParams = { subscribed: boolean };
/** SetupIntentStatus (routes.rs:125). */
export type SetupIntentStatus = "Succeeded" | "Processing" | "RequiresPaymentMethod";
/** StripeRedirectParams (routes.rs:114). */
export type StripeRedirectParams = {
  setup_intent: string | null;
  setup_intent_client_secret: string | null;
  redirect_status: SetupIntentStatus | null;
};
/** shared::domain::session::OAuthUserProfile, in Rust field names. */
export type RouteOAuthUserProfile = {
  email: string;
  name: string | null;
  profile_picture: string | null;
  given_name: string | null;
  family_name: string | null;
  locale: string | null;
};
/** shared::domain::image::ImageSearchQuery, in Rust field names. */
export type RouteImageSearchQuery = {
  q: string;
  size: RouteImageSize | null;
  page: number | null;
  styles: ImageStyleId[];
  age_ranges: AgeRangeId[];
  affiliations: AffiliationId[];
  categories: CategoryId[];
  tags: ImageTagIndex[];
  tags_priority: ImageTagIndex[];
  is_premium: boolean | null;
  is_published: boolean | null;
  page_limit: number | null;
};
/** OauthData (routes.rs:423). */
export type OauthData = { Google: string };

export type HomePricingRoute = "Individual" | "Schools";
export type HomePlanRoute = "Basic" | "Pro" | "School";
export type HomeRoute = "Home" | { Search: SearchQueryParams | null } | "Help" | { Pricing: HomePricingRoute } | { Plan: HomePlanRoute };

export type UserRoute =
  | "NoAuth"
  | "Settings"
  | "Likes"
  | "Pictures"
  | { RegisterOauth: OauthData }
  | { LoginOauth: OauthData }
  | { Login: LoginQuery }
  | { Register: RegisterQuery }
  | { ContinueRegistration: RouteOAuthUserProfile | null }
  | { SendEmailConfirmation: string }
  | { VerifyEmail: string }
  | { PasswordReset: string }
  | { SchoolStart: [RoutePlanType, string | null] }
  | "SchoolEnd"
  | { Subscribe1: [RoutePlanType, string | null] }
  | { Subscribe2: [RoutePlanType, StripeRedirectParams | null, string | null] }
  | { Welcome: WelcomeParams }
  /** An AI app asks for access. The address comes from the app; what it leaves out is empty. */
  | { ConnectApp: ConnectedAppRequest };

export type CommunityMembersRoute = "List" | { Member: UserId };
export type CommunityCirclesRoute = "List" | { Circle: CircleId };
export type CommunityRoute =
  | "Landing"
  | { Search: CommunitySearchQuery }
  | { Members: CommunityMembersRoute }
  | { Circles: CommunityCirclesRoute }
  | "Courses";

/** Family is a JIG that a student shared with their family; its secret is after the "#". */
export type KidsRoute = { StudentCode: string | null } | "Family";
export type ClassroomCodesRoute = "Jigs" | { JigCodes: JigId } | { JigCodeSession: [JigId, JigCode] };
/** Home is ClassMate, Classes the teacher's KidZones, Class one KidZone. */
export type ClassroomRoute = "Home" | "Classes" | { Class: ClassId } | { Codes: ClassroomCodesRoute };

export type AdminJigCurationRoute = "Table" | { Jig: JigId };
export type AdminResourceCurationRoute = "Table" | { Resource: ResourceId };
export type AdminCourseCurationRoute = "Table" | { Course: CourseId };
export type AdminPlaylistCurationRoute = "Table" | { Playlist: PlaylistId };
export type AdminSchoolsRoute = "Table" | { School: SchoolId };
export type AdminUsersRoute = "Table" | { User: UserId };
export type AdminRoute =
  | "Landing"
  | "FeaturedJigs"
  | "FeaturedPlaylists"
  | "Categories"
  | "Locale"
  | { JigCuration: AdminJigCurationRoute }
  | { ResourceCuration: AdminResourceCurationRoute }
  | { CourseCuration: AdminCourseCurationRoute }
  | { PlaylistCuration: AdminPlaylistCurationRoute }
  | { Schools: AdminSchoolsRoute }
  | "Images"
  | { Users: AdminUsersRoute }
  | { ImageSearch: RouteImageSearchQuery | null }
  | "ImageAdd"
  | "ImageTags"
  | { ImageMeta: [ImageId, boolean] }
  | "Export"
  | "SearchSettings"
  | "ImageGeneration"
  | "CustomActivities"
  | "Visibility"
  | "Limits";

export type JigEditRoute = "Landing" | { Module: ModuleId } | "Publish" | "AiCreator" | "QuestionBank" | "AssessReview";
export type ResourceEditRoute = "Landing" | { Cover: ModuleId };
export type PlaylistEditRoute = "Landing" | { Cover: ModuleId } | "Publish";
export type CourseEditRoute = "Landing" | { Unit: CourseUnitId | null } | { Cover: ModuleId } | "Publish";
export type AssetEditRoute =
  | { Jig: [JigId, JigEditRoute] }
  | { Resource: [ResourceId, ResourceEditRoute] }
  | { Playlist: [PlaylistId, PlaylistEditRoute] }
  | { Course: [CourseId, CourseEditRoute] };
export type AssetPlayRoute =
  | { Jig: [JigId, ModuleId | null, JigPlayerOptions] }
  | { Playlist: [PlaylistId, PlaylistPlayerOptions] }
  | { Course: [CourseId, CourseUnitId | null, CoursePlayerOptions] };
export type AiCreatorRoute = "Landing" | { Job: AiCreatorJobId } | "Debug";
export type AssetRoute =
  | "Studio"
  | "JigGallery"
  | "AiGallery"
  | "PlaylistGallery"
  | "ResourceGallery"
  | "CourseGallery"
  | { Edit: AssetEditRoute }
  | { Play: AssetPlayRoute }
  | { AiCreator: AiCreatorRoute };

export type ModuleRoute = { Edit: [RouteModuleKind, RouteAssetId, ModuleId] } | { Play: [RouteModuleKind, RouteAssetId, ModuleId] };
/** DevRoute: (StringId, page). The /dev apps have no Solid counterpart; /dev/* keeps answering as it does today. */
export type DevRoute = { Showcase: [string, string] } | { Scratch: [string, string] };

/** utils::routes::Route (routes.rs:34). */
export type Route =
  | "NotFound"
  | { Community: CommunityRoute }
  | { User: UserRoute }
  | { Kids: KidsRoute }
  | { Classroom: ClassroomRoute }
  | { Admin: AdminRoute }
  | { Home: HomeRoute }
  | { Asset: AssetRoute }
  | { Module: ModuleRoute }
  | { Dev: DevRoute };

/**
 * How Route::from_url ended for a URL: the Route and its to_string (`url`), or a crash. `crash` is the old helper
 * the path ended in: "unwrap_ji" / "expect_ji" (lib/crash unwrapJi / expectJi) or "panic" (unwrap, unreachable!,
 * index; lib/crash panic). `navigation` is a location change the old code made before crashing (the /jig/...
 * redirect, routes.rs:850-861).
 * Legacy behavior: frontend/apps/crates/utils/src/routes.rs:850-861 (PB-Q-_shared-chrome-03, PB-Q-asset-play-40):
 * /jig/... assigns location.pathname and then panics on unreachable!().
 */
export type RouteFromUrl =
  | { route: Route; url: string }
  | { crash: "unwrap_ji" | "expect_ji" | "panic"; message: string; source: string; navigation: string | null };

/** A Route built in Rust and printed with to_string (`url`), then read back with from_url. */
export type RouteTableConstructed = {
  variant: string;
  route: Route;
  url: string;
  fromUrl: RouteFromUrl;
  /** from_url(to_string(route)) equals route. False rows are the forms that do not round-trip today. */
  roundTrips: boolean;
};

/** A URL read with from_url (malformed, legacy, debug and edge forms). */
export type RouteTableUrl = { url: string; fromUrl: RouteFromUrl };

/** The serde_qs form of a query struct's Default value (what to_string appends). */
export type RouteQueryForm = { struct: string; query: string };
