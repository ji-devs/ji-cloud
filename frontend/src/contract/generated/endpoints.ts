// Generated, do not edit. Regenerate with `task contract:generate`.
// Source of truth: shared/rust (see documentation/docs/frontend/contract.md).

import type {
  AccountError,
  AdditionalResource,
  AdditionalResourceCreateRequest,
  AdditionalResourceId,
  AdditionalResourceUpdateRequest,
  AdminHtmlPackageListQuery,
  AdminHtmlPackageListResponse,
  AdminHtmlPackageUpdateRequest,
  AdminLimitsResponse,
  AdminUpgradeSubscriptionPlanRequest,
  AdminUserExportRequest,
  AdminVisibilityResponse,
  AgentAudio,
  AgentAudioUploadQuery,
  AgentAudioUploadResponse,
  AgentHtmlPackageCreateRequest,
  AgentHtmlPackageCreateResponse,
  AgentHtmlPackageTextFile,
  AgentHtmlPackageTextRequest,
  AgentImage,
  AgentImageGenerateRequest,
  AgentImageSearchQuery,
  AgentImageSearchResponse,
  AgentImageUploadQuery,
  AgentImageUploadRequest,
  AgentImageUploadResponse,
  AgentJig,
  AgentJigListQuery,
  AgentJigListResponse,
  AgentJigUpdateRequest,
  AgentModuleCreateRequest,
  AgentModuleDeleteRequest,
  AgentModuleUpdateRequest,
  AgentOwnImagesQuery,
  AgentOwnImagesResponse,
  AgentSourceFileQuery,
  AgentSourceResponse,
  AiCreatorJobId,
  AnimationCreateRequest,
  AnimationId,
  AnimationResponse,
  ApproveCreationRequest,
  AssessReviewSettings,
  AssessReviewThemeRequest,
  AssessReviewUpdateRequest,
  AssetIdResource,
  AssetType,
  Audio,
  AudioId,
  BillingError,
  BrowseMembersQuery,
  BrowseMembersResponse,
  BrowsePublicUserFollowersQuery,
  BrowsePublicUserFollowersResponse,
  BrowsePublicUserFollowingResponse,
  BrowsePublicUserFollowingsQuery,
  BrowsePublicUserJigsQuery,
  BrowsePublicUserPlaylistsQuery,
  BrowsePublicUserResourcesQuery,
  BrowsePublicUserResourcesResponse,
  BrowsePublicUserResponse,
  BuildRequest,
  BuildResponse,
  BuildStatus,
  CardSignInRequest,
  CategoryId,
  CategoryResponse,
  ChangePasswordRequest,
  ChatRequest,
  ChatResponse,
  Circle,
  CircleBrowseQuery,
  CircleBrowseResponse,
  CircleCreateRequest,
  CircleId,
  CircleSearchQuery,
  CircleSearchResponse,
  CircleUpdateRequest,
  Class,
  ClassCreateRequest,
  ClassCreationListResponse,
  ClassEarlyAccessRequest,
  ClassId,
  ClassListResponse,
  ClassUpdateRequest,
  ConnectedAppApproveResponse,
  ConnectedAppId,
  ConnectedAppListResponse,
  ConnectedAppRequest,
  ConnectedAppRequestResponse,
  CourseBrowseQuery,
  CourseBrowseResponse,
  CourseCreateRequest,
  CourseId,
  CourseResponse,
  CourseSearchQuery,
  CourseSearchResponse,
  CourseShareUrlRequest,
  CourseShareUrlResponse,
  CourseUnit,
  CourseUnitCreateRequest,
  CourseUnitId,
  CourseUnitUpdateRequest,
  CourseUpdateAdminDataRequest,
  CourseUpdateDraftDataRequest,
  CreateCategoryRequest,
  CreateEntryRequest,
  CreateEntryResponse,
  CreateJigReport,
  CreateProfileRequest,
  CreateResourceReport,
  CreateResponse,
  CreateSchoolAccountRequest,
  CreateSearchKeyResponse,
  CreateSessionOAuthRequest,
  CreateSessionResponse,
  CreateSetupIntentRequest,
  CreateSubscriptionRequest,
  CreateSubscriptionResponse,
  CreateUserRequest,
  EmptyError,
  EntryCodeRequest,
  EntryCodeResponse,
  FamilyJig,
  FamilyLinkRequest,
  FeedbackId,
  FeedbackRequest,
  GeneratedImageListQuery,
  GeneratedImageListResponse,
  GetAdminSchoolAccountResponse,
  GetCategoryRequest,
  GetEntryResponse,
  GetJigPlaylistsResponse,
  GetOAuthUrlResponse,
  GetOAuthUrlServiceKind,
  GetSchoolAccountResponse,
  GiveJigRequest,
  GivenJig,
  GivenJigId,
  GivenJigListResponse,
  GivenJigUpdateRequest,
  HiddenItems,
  HtmlPackageCreateRequest,
  HtmlPackageCreateResponse,
  HtmlPackageId,
  HtmlPackageLimitsResponse,
  HtmlPackagePromptResponse,
  HtmlPackagePromptUpdateRequest,
  HtmlPackageResponse,
  HtmlPackageSourceCopyRequest,
  HtmlPackageSourceDeleteRequest,
  HtmlPackageSourceDownloadResponse,
  HtmlPackageSourceResponse,
  Image,
  ImageAiMessageRequest,
  ImageAiMessageResponse,
  ImageAiRunId,
  ImageAiRunStatusResponse,
  ImageAiSaveRequest,
  ImageAiSession,
  ImageAiSessionId,
  ImageAiSessionListQuery,
  ImageAiSessionListResponse,
  ImageAiSetCurrentRequest,
  ImageAiVariationId,
  ImageBrowseQuery,
  ImageBrowseResponse,
  ImageCreateRequest,
  ImageGenerateRequest,
  ImageGenerateResponse,
  ImageGenerationId,
  ImageGenerationSettingsResponse,
  ImageGenerationUseRequest,
  ImageId,
  ImageResponse,
  ImageSearchQuery,
  ImageSearchResponse,
  ImageTagCreateRequest,
  ImageTagListResponse,
  ImageTagResponse,
  ImageTagUpdateRequest,
  ImageUpdateRequest,
  IndividualAccountResponse,
  InviteSchoolUsersRequest,
  InviteSchoolUsersResponse,
  JigAdminTransferRequest,
  JigBrowseQuery,
  JigBrowseResponse,
  JigCode,
  JigCodeListRequest,
  JigCodeListResponse,
  JigCodeResponse,
  JigCodeSessionsListResponse,
  JigCodeUpdateRequest,
  JigCountResponse,
  JigCreateRequest,
  JigCurationCommentId,
  JigCurationCommentRequest,
  JigCurationCommentResponse,
  JigCurationData,
  JigCurationUpdateRequest,
  JigFeaturedResponse,
  JigFeaturedUpdateRequest,
  JigId,
  JigLikedResponse,
  JigListLikedRequest,
  JigListLikedResponse,
  JigPlayerSessionCreateRequest,
  JigPlayerSessionCreateResponse,
  JigReport,
  JigReportReportId,
  JigResponse,
  JigSearchQuery,
  JigSearchResponse,
  JigShareUrlRequest,
  JigShareUrlResponse,
  JigTrendingResponse,
  JigUpdateAdminDataRequest,
  JigUpdateDraftDataRequest,
  JigsWithCodesResponse,
  LimitsResponse,
  ListBundleResponse,
  ListEntryQuery,
  ListEntryResponse,
  ListItemKindResponse,
  ListPlayedRequest,
  ListPlayedResponse,
  ListenResponse,
  LiteModule,
  MetadataNotFound,
  MetadataResponse,
  ModuleCreateRequest,
  ModuleDeleteRequest,
  ModuleId,
  ModuleResponse,
  ModuleUpdateRequest,
  NewCategoryResponse,
  NewSessionResponse,
  OAuthUrlKind,
  OtherUser,
  PatchProfileAdminDataRequest,
  PatchProfileRequest,
  PdfId,
  PlanTier,
  PlayerSessionInstanceCompleteRequest,
  PlayerSessionInstanceCreateRequest,
  PlayerSessionInstanceResponse,
  PlaylistBrowseQuery,
  PlaylistBrowseResponse,
  PlaylistCreateRequest,
  PlaylistFeaturedResponse,
  PlaylistFeaturedUpdateRequest,
  PlaylistId,
  PlaylistLikedResponse,
  PlaylistListLikedRequest,
  PlaylistListLikedResponse,
  PlaylistResponse,
  PlaylistSearchQuery,
  PlaylistSearchResponse,
  PlaylistShareUrlRequest,
  PlaylistShareUrlResponse,
  PlaylistUpdateAdminDataRequest,
  PlaylistUpdateDraftDataRequest,
  ProposedBank,
  PublicUser,
  PublicUserUserBrowseQuery,
  QuestionBank,
  QuestionBankResponse,
  QuestionBankUpdateRequest,
  RegenerateRequest,
  ResetEmailRequest,
  ResetEmailResponse,
  ResetPasswordRequest,
  ResourceBrowseQuery,
  ResourceBrowseResponse,
  ResourceCountResponse,
  ResourceCreateRequest,
  ResourceCurationCommentId,
  ResourceCurationCommentRequest,
  ResourceCurationCommentResponse,
  ResourceCurationData,
  ResourceCurationUpdateRequest,
  ResourceId,
  ResourceLikedResponse,
  ResourceListLikedRequest,
  ResourceListLikedResponse,
  ResourceReport,
  ResourceReportReportId,
  ResourceResponse,
  ResourceSearchQuery,
  ResourceSearchResponse,
  ResourceUpdateAdminDataRequest,
  ResourceUpdateDraftDataRequest,
  SchoolId,
  SchoolName,
  SchoolNameId,
  SchoolNameValue,
  SearchPublicUserQuery,
  SearchPublicUserResponse,
  SearchSchoolsParams,
  SearchSchoolsResponse,
  SearchSettingsResponse,
  ShortenRequest,
  SourceLinkRequest,
  SourceResponse,
  Student,
  StudentGivenResponse,
  StudentId,
  StudentJig,
  StudentJigFeedback,
  StudentJigListResponse,
  StudentJigPlay,
  StudentJigSaveRequest,
  StudentMe,
  StudentMeResponse,
  StudentPictureQuery,
  StudentPicturesResponse,
  StudentSignInRequest,
  StudentUpdateRequest,
  StudentsAddRequest,
  SubscriptionCancellationStatusRequest,
  SubscriptionPauseRequest,
  SuggestCluesRequest,
  SuggestCluesResponse,
  SuggestSayingsRequest,
  SuggestSayingsResponse,
  SuggestWordsRequest,
  SuggestWordsResponse,
  SuggestionsResponse,
  TracingAlphabetCreateRequest,
  TracingAlphabetId,
  TracingAlphabetListQuery,
  TracingAlphabetListResponse,
  TracingAlphabetResponse,
  TracingAlphabetUpdateRequest,
  TracingGlyphUpdateRequest,
  UpdateCategoryRequest,
  UpdateEntryRequest,
  UpdateImageGenerationSettingsRequest,
  UpdateLimitsRequest,
  UpdateNullable,
  UpdateSchoolAccountRequest,
  UpdateSearchSettingsRequest,
  UpdateSubscriptionPlansRequest,
  UpdateVisibilityRequest,
  UpgradeSubscriptionPlanRequest,
  UrlCreatedResponse,
  UserAudioListResponse,
  UserAudioResponse,
  UserBrowseResponse,
  UserColorResponse,
  UserColorValueRequest,
  UserFontNameRequest,
  UserFontResponse,
  UserId,
  UserImageCreateRequest,
  UserImageListQuery,
  UserImageListResponse,
  UserImageResponse,
  UserImageUsesResponse,
  UserLookupQuery,
  UserPdfListResponse,
  UserPdfResponse,
  UserProfile,
  UserRecentImageListRequest,
  UserRecentImageListResponse,
  UserRecentImageResponse,
  UserRecentImageUpsertRequest,
  UserSearchQuery,
  UserSearchResponse,
  UserUserBrowseQuery,
  VerifyEmailRequest,
  VerifyResetEmailRequest,
  VerifySchoolRequest,
  WebImageSearchQuery,
  WebImageSearchResponse,
  WebMediaMetadataResponse,
  WebMediaUrlCreateRequest,
} from "./types";

/** How a path part becomes a segment: see documentation/docs/frontend/contract.md. */
export type PathPartFormat = "uuid" | "decimal" | "serde-string" | "unimplemented";

/** A documented irregularity, with the source line that shows it. */
export type FlagSource = { source: string };

/** Facts about one endpoint, at type level. `req` travels as `reqIn` says. */
export type EndpointShape = {
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  path: string;
  pathParts: ReadonlyArray<{ name: string; format: PathPartFormat }>;
  pathParams: object;
  req: unknown;
  reqIn: "query" | "json" | "none";
  res: unknown;
  err: unknown;
  flags: {
    rawBody: FlagSource | null;
    reqInQuery: FlagSource | null;
    emptySuccessBody: (FlagSource & { status: number }) | null;
    successBodyDiffers: (FlagSource & { status: number; bodyType: string }) | null;
    excelFile: FlagSource | null;
  };
};

export type Endpoints = {
  "account.CreateSchoolAccount": {
    method: "POST";
    path: "/v1/schools";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: CreateSchoolAccountRequest;
    reqIn: "json";
    res: SchoolId;
    err: AccountError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "account.DeleteSchoolAccount": {
    method: "DELETE";
    path: "/v1/schools/{school_id}";
    pathParts: readonly [{ name: "school_id", format: "uuid" }];
    pathParams: { school_id: SchoolId };
    req: null;
    reqIn: "none";
    res: null;
    err: AccountError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "account.GetIndividualAccount": {
    method: "GET";
    path: "/v1/user/me/account";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: null;
    reqIn: "none";
    res: IndividualAccountResponse;
    err: AccountError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "account.GetSchoolAccount": {
    method: "GET";
    path: "/v1/schools/{school_id}";
    pathParts: readonly [{ name: "school_id", format: "uuid" }];
    pathParams: { school_id: SchoolId };
    req: null;
    reqIn: "none";
    res: GetSchoolAccountResponse;
    err: AccountError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "account.UpdateSchoolAccount": {
    method: "PUT";
    path: "/v1/schools/{school_id}";
    pathParts: readonly [{ name: "school_id", format: "uuid" }];
    pathParams: { school_id: SchoolId };
    req: UpdateSchoolAccountRequest;
    reqIn: "json";
    res: null;
    err: AccountError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "additional_resource.Create": {
    method: "POST";
    path: "/v1/additional-resource/draft";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: AdditionalResourceCreateRequest;
    reqIn: "json";
    res: CreateResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "additional_resource.Delete": {
    method: "DELETE";
    path: "/v1/additional-resource/{additional_resource_id}/draft";
    pathParts: readonly [{ name: "additional_resource_id", format: "uuid" }];
    pathParams: { additional_resource_id: AdditionalResourceId };
    req: AssetIdResource;
    reqIn: "json";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "additional_resource.GetDraft": {
    method: "GET";
    path: "/v1/additional-resource/{additional_resource_id}/draft";
    pathParts: readonly [{ name: "additional_resource_id", format: "uuid" }];
    pathParams: { additional_resource_id: AdditionalResourceId };
    req: AssetIdResource;
    reqIn: "query";
    res: AdditionalResource;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "additional_resource.GetLive": {
    method: "GET";
    path: "/v1/additional-resource/{additional_resource_id}/live";
    pathParts: readonly [{ name: "additional_resource_id", format: "uuid" }];
    pathParams: { additional_resource_id: AdditionalResourceId };
    req: AssetIdResource;
    reqIn: "query";
    res: AdditionalResource;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "additional_resource.Update": {
    method: "PATCH";
    path: "/v1/additional-resource/{additional_resource_id}";
    pathParts: readonly [{ name: "additional_resource_id", format: "uuid" }];
    pathParams: { additional_resource_id: AdditionalResourceId };
    req: AdditionalResourceUpdateRequest;
    reqIn: "json";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "admin.AdminJigExport": {
    method: "GET";
    path: "/v1/admin/export/jigs";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: { source: "backend/api/src/http/endpoints/admin.rs:119,133" } };
  };
  "admin.AdminPlaylistExport": {
    method: "GET";
    path: "/v1/admin/export/playlists";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: { source: "backend/api/src/http/endpoints/admin.rs:128,133" } };
  };
  "admin.AdminSendPasswordReset": {
    method: "POST";
    path: "/v1/admin/users/{user_id}/password-reset";
    pathParts: readonly [{ name: "user_id", format: "uuid" }];
    pathParams: { user_id: UserId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "admin.AdminSwitchToBasicAuth": {
    method: "PUT";
    path: "/v1/admin/users/{user_id}/basic-auth";
    pathParts: readonly [{ name: "user_id", format: "uuid" }];
    pathParams: { user_id: UserId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "admin.AdminUserExport": {
    method: "GET";
    path: "/v1/admin/export/users";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: AdminUserExportRequest;
    reqIn: "query";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: { source: "backend/api/src/http/endpoints/admin.rs:110,133" } };
  };
  "admin.CreateSchoolName": {
    method: "POST";
    path: "/v1/admin/school-names";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: SchoolNameValue;
    reqIn: "json";
    res: SchoolNameId;
    err: AccountError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "admin.CreateUpdateSubscriptionPlans": {
    method: "POST";
    path: "/v1/plans";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: UpdateSubscriptionPlansRequest;
    reqIn: "json";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "admin.DeleteUserAccount": {
    method: "DELETE";
    path: "/v1/admin/users/{user_id}/account";
    pathParts: readonly [{ name: "user_id", format: "uuid" }];
    pathParams: { user_id: UserId };
    req: null;
    reqIn: "none";
    res: null;
    err: AccountError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "admin.GetAdminSchoolAccount": {
    method: "GET";
    path: "/v1/admin/schools/{school_id}";
    pathParts: readonly [{ name: "school_id", format: "uuid" }];
    pathParams: { school_id: SchoolId };
    req: null;
    reqIn: "none";
    res: GetAdminSchoolAccountResponse;
    err: AccountError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "admin.GetImageGenerationSettings": {
    method: "GET";
    path: "/v1/admin/image-generation-settings";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: null;
    reqIn: "none";
    res: ImageGenerationSettingsResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "admin.GetSchoolNames": {
    method: "GET";
    path: "/v1/admin/school-names";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: null;
    reqIn: "none";
    res: Array<SchoolName>;
    err: AccountError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "admin.GetSearchSettings": {
    method: "GET";
    path: "/v1/admin/search-settings";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: null;
    reqIn: "none";
    res: SearchSettingsResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "admin.Impersonate": {
    method: "POST";
    path: "/v1/admin/session/user/{user_id}";
    pathParts: readonly [{ name: "user_id", format: "uuid" }];
    pathParams: { user_id: UserId };
    req: null;
    reqIn: "none";
    res: NewSessionResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "admin.ImportSchoolNames": {
    method: "POST";
    path: "/v1/admin/import-school-names";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: string;
    reqIn: "json";
    res: Array<string>;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "admin.InviteUsers": {
    method: "POST";
    path: "/v1/admin/invite-users";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: InviteSchoolUsersRequest;
    reqIn: "json";
    res: InviteSchoolUsersResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "admin.RemoveUserFromSchool": {
    method: "POST";
    path: "/v1/admin/schools/{school_id}/users";
    pathParts: readonly [{ name: "school_id", format: "uuid" }];
    pathParams: { school_id: SchoolId };
    req: UserId;
    reqIn: "json";
    res: null;
    err: AccountError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "admin.SearchSchools": {
    method: "GET";
    path: "/v1/admin/schools";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: SearchSchoolsParams;
    reqIn: "query";
    res: SearchSchoolsResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "admin.SetAccountTierOverride": {
    method: "PATCH";
    path: "/v1/admin/users/{user_id}/tier-override";
    pathParts: readonly [{ name: "user_id", format: "uuid" }];
    pathParams: { user_id: UserId };
    req: UpdateNullable<PlanTier>;
    reqIn: "json";
    res: null;
    err: AccountError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "admin.SetInternalSchoolName": {
    method: "PATCH";
    path: "/v1/admin/schools/{school_id}/school-name";
    pathParts: readonly [{ name: "school_id", format: "uuid" }];
    pathParams: { school_id: SchoolId };
    req: SchoolNameId;
    reqIn: "json";
    res: null;
    err: AccountError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "admin.UpdateImageGenerationSettings": {
    method: "PATCH";
    path: "/v1/admin/image-generation-settings";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: UpdateImageGenerationSettingsRequest;
    reqIn: "json";
    res: ImageGenerationSettingsResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "admin.UpdateSchoolName": {
    method: "PATCH";
    path: "/v1/admin/school-names/{school_name_id}";
    pathParts: readonly [{ name: "school_name_id", format: "uuid" }];
    pathParams: { school_name_id: SchoolNameId };
    req: SchoolNameValue;
    reqIn: "json";
    res: null;
    err: AccountError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "admin.UpdateSearchSettings": {
    method: "PATCH";
    path: "/v1/admin/search-settings";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: UpdateSearchSettingsRequest;
    reqIn: "json";
    res: SearchSettingsResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "admin.VerifySchool": {
    method: "PATCH";
    path: "/v1/admin/schools/verify";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: VerifySchoolRequest;
    reqIn: "json";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "agent.CheckHtmlPackage": {
    method: "POST";
    path: "/v1/agent/html-package/{html_package_id}/check";
    pathParts: readonly [{ name: "html_package_id", format: "uuid" }];
    pathParams: { html_package_id: HtmlPackageId };
    req: null;
    reqIn: "none";
    res: HtmlPackageResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "agent.CheckSource": {
    method: "POST";
    path: "/v1/agent/jig/{jig_id}/module/{module_id}/source/check";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }, { name: "module_id", format: "uuid" }];
    pathParams: { jig_id: JigId; module_id: ModuleId };
    req: null;
    reqIn: "none";
    res: AgentSourceResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "agent.CreateHtmlPackage": {
    method: "POST";
    path: "/v1/agent/html-package";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: AgentHtmlPackageCreateRequest;
    reqIn: "json";
    res: AgentHtmlPackageCreateResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "agent.CreateHtmlPackageFromText": {
    method: "POST";
    path: "/v1/agent/html-package/text";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: AgentHtmlPackageTextRequest;
    reqIn: "json";
    res: HtmlPackageResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "agent.CreateJig": {
    method: "POST";
    path: "/v1/agent/jig";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: JigCreateRequest;
    reqIn: "json";
    res: AgentJig;
    err: MetadataNotFound;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "agent.CreateModule": {
    method: "POST";
    path: "/v1/agent/jig/{jig_id}/module";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }];
    pathParams: { jig_id: JigId };
    req: AgentModuleCreateRequest;
    reqIn: "json";
    res: AgentJig;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "agent.CreateSource": {
    method: "POST";
    path: "/v1/agent/jig/{jig_id}/module/{module_id}/source";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }, { name: "module_id", format: "uuid" }];
    pathParams: { jig_id: JigId; module_id: ModuleId };
    req: AgentHtmlPackageCreateRequest;
    reqIn: "json";
    res: AgentHtmlPackageCreateResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "agent.CreateSourceFromText": {
    method: "POST";
    path: "/v1/agent/jig/{jig_id}/module/{module_id}/source/text";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }, { name: "module_id", format: "uuid" }];
    pathParams: { jig_id: JigId; module_id: ModuleId };
    req: AgentHtmlPackageTextRequest;
    reqIn: "json";
    res: AgentSourceResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "agent.DeleteModule": {
    method: "DELETE";
    path: "/v1/agent/jig/{jig_id}/module/{module_id}";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }, { name: "module_id", format: "uuid" }];
    pathParams: { jig_id: JigId; module_id: ModuleId };
    req: AgentModuleDeleteRequest;
    reqIn: "json";
    res: AgentJig;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "agent.DownloadSource": {
    method: "GET";
    path: "/v1/agent/jig/{jig_id}/module/{module_id}/source/download";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }, { name: "module_id", format: "uuid" }];
    pathParams: { jig_id: JigId; module_id: ModuleId };
    req: null;
    reqIn: "none";
    res: HtmlPackageSourceDownloadResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "agent.GenerateImage": {
    method: "POST";
    path: "/v1/agent/image/generate";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: AgentImageGenerateRequest;
    reqIn: "json";
    res: AgentImage;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "agent.GetHtmlPackage": {
    method: "GET";
    path: "/v1/agent/html-package/{html_package_id}";
    pathParts: readonly [{ name: "html_package_id", format: "uuid" }];
    pathParams: { html_package_id: HtmlPackageId };
    req: null;
    reqIn: "none";
    res: HtmlPackageResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "agent.GetJig": {
    method: "GET";
    path: "/v1/agent/jig/{jig_id}";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }];
    pathParams: { jig_id: JigId };
    req: null;
    reqIn: "none";
    res: AgentJig;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "agent.GetSource": {
    method: "GET";
    path: "/v1/agent/jig/{jig_id}/module/{module_id}/source";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }, { name: "module_id", format: "uuid" }];
    pathParams: { jig_id: JigId; module_id: ModuleId };
    req: null;
    reqIn: "none";
    res: AgentSourceResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "agent.ListJigs": {
    method: "GET";
    path: "/v1/agent/jig";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: AgentJigListQuery;
    reqIn: "query";
    res: AgentJigListResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "agent.ListOwnImages": {
    method: "GET";
    path: "/v1/agent/image/own";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: AgentOwnImagesQuery;
    reqIn: "query";
    res: AgentOwnImagesResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "agent.ReadSourceFile": {
    method: "GET";
    path: "/v1/agent/jig/{jig_id}/module/{module_id}/source/file";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }, { name: "module_id", format: "uuid" }];
    pathParams: { jig_id: JigId; module_id: ModuleId };
    req: AgentSourceFileQuery;
    reqIn: "query";
    res: AgentHtmlPackageTextFile;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "agent.SearchImages": {
    method: "GET";
    path: "/v1/agent/image";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: AgentImageSearchQuery;
    reqIn: "query";
    res: AgentImageSearchResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "agent.StartAudioUpload": {
    method: "POST";
    path: "/v1/agent/audio/upload";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: null;
    reqIn: "none";
    res: AgentAudioUploadResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "agent.StartImageUpload": {
    method: "POST";
    path: "/v1/agent/image/upload";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: AgentImageUploadRequest;
    reqIn: "json";
    res: AgentImageUploadResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "agent.UpdateJig": {
    method: "PATCH";
    path: "/v1/agent/jig/{jig_id}";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }];
    pathParams: { jig_id: JigId };
    req: AgentJigUpdateRequest;
    reqIn: "json";
    res: AgentJig;
    err: MetadataNotFound;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "agent.UpdateModule": {
    method: "PATCH";
    path: "/v1/agent/jig/{jig_id}/module/{module_id}";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }, { name: "module_id", format: "uuid" }];
    pathParams: { jig_id: JigId; module_id: ModuleId };
    req: AgentModuleUpdateRequest;
    reqIn: "json";
    res: AgentJig;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "agent.UploadAudio": {
    method: "PUT";
    path: "/v1/agent/audio/upload";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: AgentAudioUploadQuery;
    reqIn: "query";
    res: AgentAudio;
    err: EmptyError;
    flags: { rawBody: { source: "backend/api/src/http/endpoints/agent.rs:658" }, reqInQuery: { source: "backend/api/src/http/endpoints/agent.rs:662" }, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "agent.UploadImage": {
    method: "PUT";
    path: "/v1/agent/image/upload";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: AgentImageUploadQuery;
    reqIn: "query";
    res: AgentImage;
    err: EmptyError;
    flags: { rawBody: { source: "backend/api/src/http/endpoints/agent.rs:553" }, reqInQuery: { source: "backend/api/src/http/endpoints/agent.rs:557" }, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "ai_creator.Advance": {
    method: "POST";
    path: "/v1/ai-creator/build/{ai_creator_job_id}/advance";
    pathParts: readonly [{ name: "ai_creator_job_id", format: "uuid" }];
    pathParams: { ai_creator_job_id: AiCreatorJobId };
    req: null;
    reqIn: "none";
    res: BuildStatus;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "ai_creator.Approve": {
    method: "POST";
    path: "/v1/ai-creator/build/{ai_creator_job_id}/approve";
    pathParts: readonly [{ name: "ai_creator_job_id", format: "uuid" }];
    pathParams: { ai_creator_job_id: AiCreatorJobId };
    req: null;
    reqIn: "none";
    res: BuildStatus;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "ai_creator.AssessReviewTheme": {
    method: "PUT";
    path: "/v1/jig/{jig_id}/assess-review/theme";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }];
    pathParams: { jig_id: JigId };
    req: AssessReviewThemeRequest;
    reqIn: "json";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "ai_creator.AssessReviewUpdate": {
    method: "PATCH";
    path: "/v1/jig/{jig_id}/assess-review";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }];
    pathParams: { jig_id: JigId };
    req: AssessReviewUpdateRequest;
    reqIn: "json";
    res: AssessReviewSettings;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "ai_creator.Build": {
    method: "POST";
    path: "/v1/ai-creator/build";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: BuildRequest;
    reqIn: "json";
    res: BuildResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "ai_creator.CancelBuild": {
    method: "DELETE";
    path: "/v1/ai-creator/build/{ai_creator_job_id}";
    pathParts: readonly [{ name: "ai_creator_job_id", format: "uuid" }];
    pathParams: { ai_creator_job_id: AiCreatorJobId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "ai_creator.Chat": {
    method: "POST";
    path: "/v1/ai-creator/chat";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: ChatRequest;
    reqIn: "json";
    res: ChatResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "ai_creator.GetBuildStatus": {
    method: "GET";
    path: "/v1/ai-creator/build/{ai_creator_job_id}";
    pathParts: readonly [{ name: "ai_creator_job_id", format: "uuid" }];
    pathParams: { ai_creator_job_id: AiCreatorJobId };
    req: null;
    reqIn: "none";
    res: BuildStatus;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "ai_creator.QuestionBankGetDraft": {
    method: "GET";
    path: "/v1/jig/{jig_id}/question-bank/draft";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }];
    pathParams: { jig_id: JigId };
    req: null;
    reqIn: "none";
    res: QuestionBankResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "ai_creator.QuestionBankGetLive": {
    method: "GET";
    path: "/v1/jig/{jig_id}/question-bank/live";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }];
    pathParams: { jig_id: JigId };
    req: null;
    reqIn: "none";
    res: QuestionBankResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "ai_creator.QuestionBankUpdate": {
    method: "PUT";
    path: "/v1/jig/{jig_id}/question-bank";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }];
    pathParams: { jig_id: JigId };
    req: QuestionBankUpdateRequest;
    reqIn: "json";
    res: QuestionBank;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "ai_creator.Regenerate": {
    method: "POST";
    path: "/v1/jig/{jig_id}/question-bank/regenerate";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }];
    pathParams: { jig_id: JigId };
    req: RegenerateRequest;
    reqIn: "json";
    res: ProposedBank;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "ai_creator.Shorten": {
    method: "POST";
    path: "/v1/jig/{jig_id}/question-bank/shorten";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }];
    pathParams: { jig_id: JigId };
    req: ShortenRequest;
    reqIn: "json";
    res: ProposedBank;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "ai_creator.SourceFile": {
    method: "POST";
    path: "/v1/ai-creator/source/file";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: null;
    reqIn: "none";
    res: SourceResponse;
    err: EmptyError;
    flags: { rawBody: { source: "backend/api/src/http/endpoints/ai_creator.rs:130" }, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "ai_creator.SourceLink": {
    method: "POST";
    path: "/v1/ai-creator/source/link";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: SourceLinkRequest;
    reqIn: "json";
    res: SourceResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "ai_creator.Suggestions": {
    method: "GET";
    path: "/v1/ai-creator/suggestions";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: null;
    reqIn: "none";
    res: SuggestionsResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "animation.Create": {
    method: "POST";
    path: "/v1/animation";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: AnimationCreateRequest;
    reqIn: "json";
    res: CreateResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "animation.Delete": {
    method: "DELETE";
    path: "/v1/animation/{animation_id}";
    pathParts: readonly [{ name: "animation_id", format: "uuid" }];
    pathParams: { animation_id: AnimationId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "animation.Get": {
    method: "GET";
    path: "/v1/animation/{animation_id}";
    pathParts: readonly [{ name: "animation_id", format: "uuid" }];
    pathParams: { animation_id: AnimationId };
    req: null;
    reqIn: "none";
    res: AnimationResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "animation.Upload": {
    method: "PUT";
    path: "/v1/animation/{animation_id}/raw";
    pathParts: readonly [{ name: "animation_id", format: "uuid" }];
    pathParams: { animation_id: AnimationId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: { source: "backend/api/src/http/endpoints/animation.rs:93" }, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "audio.user.Create": {
    method: "POST";
    path: "/v1/user/me/audio";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: null;
    reqIn: "none";
    res: CreateResponse;
    err: EmptyError;
    flags: { rawBody: { source: "backend/api/src/http/endpoints/audio.rs:42" }, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "audio.user.Delete": {
    method: "DELETE";
    path: "/v1/user/me/audio/{audio_id}";
    pathParts: readonly [{ name: "audio_id", format: "uuid" }];
    pathParams: { audio_id: AudioId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "audio.user.Get": {
    method: "GET";
    path: "/v1/user/me/audio/{audio_id}";
    pathParts: readonly [{ name: "audio_id", format: "uuid" }];
    pathParams: { audio_id: AudioId };
    req: null;
    reqIn: "none";
    res: UserAudioResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "audio.user.List": {
    method: "GET";
    path: "/v1/user/me/audio";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: null;
    reqIn: "none";
    res: UserAudioListResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "audio.user.Upload": {
    method: "PUT";
    path: "/v1/user/me/audio/{audio_id}/raw";
    pathParts: readonly [{ name: "audio_id", format: "uuid" }];
    pathParams: { audio_id: AudioId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: { source: "backend/api/src/http/endpoints/audio.rs:59" }, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "billing.AdminUpgradeSubscriptionPlan": {
    method: "POST";
    path: "/v1/admin/billing/subscription/upgrade";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: AdminUpgradeSubscriptionPlanRequest;
    reqIn: "json";
    res: null;
    err: BillingError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "billing.CreateCustomerPortalLink": {
    method: "GET";
    path: "/v1/billing/customer-portal";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: null;
    reqIn: "none";
    res: string;
    err: BillingError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "billing.CreateSetupIntent": {
    method: "POST";
    path: "/v1/billing/payment-method";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: CreateSetupIntentRequest;
    reqIn: "json";
    res: string;
    err: BillingError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "billing.CreateSubscription": {
    method: "POST";
    path: "/v1/billing/subscribe";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: CreateSubscriptionRequest;
    reqIn: "json";
    res: CreateSubscriptionResponse | null;
    err: BillingError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "billing.UpdateSubscriptionCancellation": {
    method: "PATCH";
    path: "/v1/billing/subscription/cancel";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: SubscriptionCancellationStatusRequest;
    reqIn: "json";
    res: null;
    err: BillingError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "billing.UpdateSubscriptionPaused": {
    method: "PATCH";
    path: "/v1/billing/subscription/pause";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: SubscriptionPauseRequest;
    reqIn: "json";
    res: null;
    err: BillingError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "billing.UpgradeSubscriptionPlan": {
    method: "POST";
    path: "/v1/billing/subscription/upgrade";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: UpgradeSubscriptionPlanRequest;
    reqIn: "json";
    res: null;
    err: BillingError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "category.Create": {
    method: "POST";
    path: "/v1/category";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: CreateCategoryRequest;
    reqIn: "json";
    res: NewCategoryResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "category.Delete": {
    method: "DELETE";
    path: "/v1/category/{category_id}";
    pathParts: readonly [{ name: "category_id", format: "uuid" }];
    pathParams: { category_id: CategoryId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "category.Get": {
    method: "GET";
    path: "/v1/category";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: GetCategoryRequest;
    reqIn: "query";
    res: CategoryResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "category.Update": {
    method: "PATCH";
    path: "/v1/category/{category_id}";
    pathParts: readonly [{ name: "category_id", format: "uuid" }];
    pathParams: { category_id: CategoryId };
    req: UpdateCategoryRequest;
    reqIn: "json";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "circle.Browse": {
    method: "GET";
    path: "/v1/circle/browse";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: CircleBrowseQuery;
    reqIn: "query";
    res: CircleBrowseResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "circle.BrowseMembers": {
    method: "GET";
    path: "/v1/circle/{circle_id}/members";
    pathParts: readonly [{ name: "circle_id", format: "uuid" }];
    pathParams: { circle_id: CircleId };
    req: BrowseMembersQuery;
    reqIn: "query";
    res: BrowseMembersResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "circle.Create": {
    method: "POST";
    path: "/v1/circle";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: CircleCreateRequest;
    reqIn: "json";
    res: CreateResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "circle.Delete": {
    method: "DELETE";
    path: "/v1/circle/{circle_id}";
    pathParts: readonly [{ name: "circle_id", format: "uuid" }];
    pathParams: { circle_id: CircleId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "circle.Get": {
    method: "GET";
    path: "/v1/circle/{circle_id}";
    pathParts: readonly [{ name: "circle_id", format: "uuid" }];
    pathParams: { circle_id: CircleId };
    req: null;
    reqIn: "none";
    res: Circle;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "circle.JoinCircle": {
    method: "POST";
    path: "/v1/circle/{circle_id}/join";
    pathParts: readonly [{ name: "circle_id", format: "uuid" }];
    pathParams: { circle_id: CircleId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "circle.LeaveCircle": {
    method: "DELETE";
    path: "/v1/circle/{circle_id}/leave";
    pathParts: readonly [{ name: "circle_id", format: "uuid" }];
    pathParams: { circle_id: CircleId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "circle.RemoveMember": {
    method: "DELETE";
    path: "/v1/circle/{circle_id}/members/{user_id}";
    pathParts: readonly [{ name: "circle_id", format: "uuid" }, { name: "user_id", format: "uuid" }];
    pathParams: { circle_id: CircleId; user_id: UserId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "circle.Search": {
    method: "GET";
    path: "/v1/circle";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: CircleSearchQuery;
    reqIn: "query";
    res: CircleSearchResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "circle.Update": {
    method: "PATCH";
    path: "/v1/circle/{circle_id}";
    pathParts: readonly [{ name: "circle_id", format: "uuid" }];
    pathParams: { circle_id: CircleId };
    req: CircleUpdateRequest;
    reqIn: "json";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "class.AddFeedback": {
    method: "POST";
    path: "/v1/class/{class_id}/creations/{jig_id}/feedback";
    pathParts: readonly [{ name: "class_id", format: "uuid" }, { name: "jig_id", format: "uuid" }];
    pathParams: { class_id: ClassId; jig_id: JigId };
    req: FeedbackRequest;
    reqIn: "json";
    res: StudentJigFeedback;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "class.AddStudents": {
    method: "POST";
    path: "/v1/class/{class_id}/student";
    pathParts: readonly [{ name: "class_id", format: "uuid" }];
    pathParams: { class_id: ClassId };
    req: StudentsAddRequest;
    reqIn: "json";
    res: Class;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "class.ApproveCreation": {
    method: "POST";
    path: "/v1/class/{class_id}/creations/{jig_id}/approve";
    pathParts: readonly [{ name: "class_id", format: "uuid" }, { name: "jig_id", format: "uuid" }];
    pathParams: { class_id: ClassId; jig_id: JigId };
    req: ApproveCreationRequest;
    reqIn: "json";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "class.Archive": {
    method: "PUT";
    path: "/v1/class/{class_id}/archive";
    pathParts: readonly [{ name: "class_id", format: "uuid" }];
    pathParams: { class_id: ClassId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "class.Create": {
    method: "POST";
    path: "/v1/class";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: ClassCreateRequest;
    reqIn: "json";
    res: Class;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "class.Delete": {
    method: "DELETE";
    path: "/v1/class/{class_id}";
    pathParts: readonly [{ name: "class_id", format: "uuid" }];
    pathParams: { class_id: ClassId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "class.DeleteCreation": {
    method: "DELETE";
    path: "/v1/class/{class_id}/creations/{jig_id}";
    pathParts: readonly [{ name: "class_id", format: "uuid" }, { name: "jig_id", format: "uuid" }];
    pathParams: { class_id: ClassId; jig_id: JigId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "class.DeleteFeedback": {
    method: "DELETE";
    path: "/v1/class/{class_id}/creations/{jig_id}/feedback/{feedback_id}";
    pathParts: readonly [{ name: "class_id", format: "uuid" }, { name: "jig_id", format: "uuid" }, { name: "feedback_id", format: "uuid" }];
    pathParams: { class_id: ClassId; jig_id: JigId; feedback_id: FeedbackId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "class.DeleteStudent": {
    method: "DELETE";
    path: "/v1/class/{class_id}/student/{student_id}";
    pathParts: readonly [{ name: "class_id", format: "uuid" }, { name: "student_id", format: "uuid" }];
    pathParams: { class_id: ClassId; student_id: StudentId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "class.Get": {
    method: "GET";
    path: "/v1/class/{class_id}";
    pathParts: readonly [{ name: "class_id", format: "uuid" }];
    pathParams: { class_id: ClassId };
    req: null;
    reqIn: "none";
    res: Class;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "class.Give": {
    method: "POST";
    path: "/v1/class/{class_id}/given";
    pathParts: readonly [{ name: "class_id", format: "uuid" }];
    pathParams: { class_id: ClassId };
    req: GiveJigRequest;
    reqIn: "json";
    res: GivenJig;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "class.List": {
    method: "GET";
    path: "/v1/class";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: null;
    reqIn: "none";
    res: ClassListResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "class.ListCreations": {
    method: "GET";
    path: "/v1/class/{class_id}/creations";
    pathParts: readonly [{ name: "class_id", format: "uuid" }];
    pathParams: { class_id: ClassId };
    req: null;
    reqIn: "none";
    res: ClassCreationListResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "class.ListGiven": {
    method: "GET";
    path: "/v1/class/{class_id}/given";
    pathParts: readonly [{ name: "class_id", format: "uuid" }];
    pathParams: { class_id: ClassId };
    req: null;
    reqIn: "none";
    res: GivenJigListResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "class.NewGivenCode": {
    method: "POST";
    path: "/v1/class/{class_id}/given/{given_jig_id}/code";
    pathParts: readonly [{ name: "class_id", format: "uuid" }, { name: "given_jig_id", format: "uuid" }];
    pathParams: { class_id: ClassId; given_jig_id: GivenJigId };
    req: null;
    reqIn: "none";
    res: GivenJig;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "class.NewPassword": {
    method: "PUT";
    path: "/v1/class/{class_id}/student/{student_id}/password";
    pathParts: readonly [{ name: "class_id", format: "uuid" }, { name: "student_id", format: "uuid" }];
    pathParams: { class_id: ClassId; student_id: StudentId };
    req: null;
    reqIn: "none";
    res: Student;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "class.PlayCreation": {
    method: "POST";
    path: "/v1/class/{class_id}/creations/{jig_id}/play";
    pathParts: readonly [{ name: "class_id", format: "uuid" }, { name: "jig_id", format: "uuid" }];
    pathParams: { class_id: ClassId; jig_id: JigId };
    req: null;
    reqIn: "none";
    res: StudentJigPlay;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "class.SetEarlyAccess": {
    method: "PUT";
    path: "/v1/admin/users/{user_id}/classmate";
    pathParts: readonly [{ name: "user_id", format: "uuid" }];
    pathParams: { user_id: UserId };
    req: ClassEarlyAccessRequest;
    reqIn: "json";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "class.StopSharing": {
    method: "POST";
    path: "/v1/class/{class_id}/creations/{jig_id}/stop-sharing";
    pathParts: readonly [{ name: "class_id", format: "uuid" }, { name: "jig_id", format: "uuid" }];
    pathParams: { class_id: ClassId; jig_id: JigId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "class.TakeBack": {
    method: "DELETE";
    path: "/v1/class/{class_id}/given/{given_jig_id}";
    pathParts: readonly [{ name: "class_id", format: "uuid" }, { name: "given_jig_id", format: "uuid" }];
    pathParams: { class_id: ClassId; given_jig_id: GivenJigId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "class.Update": {
    method: "PATCH";
    path: "/v1/class/{class_id}";
    pathParts: readonly [{ name: "class_id", format: "uuid" }];
    pathParams: { class_id: ClassId };
    req: ClassUpdateRequest;
    reqIn: "json";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "class.UpdateGiven": {
    method: "PATCH";
    path: "/v1/class/{class_id}/given/{given_jig_id}";
    pathParts: readonly [{ name: "class_id", format: "uuid" }, { name: "given_jig_id", format: "uuid" }];
    pathParams: { class_id: ClassId; given_jig_id: GivenJigId };
    req: GivenJigUpdateRequest;
    reqIn: "json";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "class.UpdateStudent": {
    method: "PATCH";
    path: "/v1/class/{class_id}/student/{student_id}";
    pathParts: readonly [{ name: "class_id", format: "uuid" }, { name: "student_id", format: "uuid" }];
    pathParams: { class_id: ClassId; student_id: StudentId };
    req: StudentUpdateRequest;
    reqIn: "json";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "connected_app.Approve": {
    method: "POST";
    path: "/v1/connected-app/approve";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: ConnectedAppRequest;
    reqIn: "json";
    res: ConnectedAppApproveResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "connected_app.Delete": {
    method: "DELETE";
    path: "/v1/connected-app/{connected_app_id}";
    pathParts: readonly [{ name: "connected_app_id", format: "uuid" }];
    pathParams: { connected_app_id: ConnectedAppId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "connected_app.List": {
    method: "GET";
    path: "/v1/connected-app";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: null;
    reqIn: "none";
    res: ConnectedAppListResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "connected_app.Request": {
    method: "POST";
    path: "/v1/connected-app/request";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: ConnectedAppRequest;
    reqIn: "json";
    res: ConnectedAppRequestResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "course.Browse": {
    method: "GET";
    path: "/v1/course/browse";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: CourseBrowseQuery;
    reqIn: "query";
    res: CourseBrowseResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "course.Clone": {
    method: "POST";
    path: "/v1/course/{course_id}/clone";
    pathParts: readonly [{ name: "course_id", format: "uuid" }];
    pathParams: { course_id: CourseId };
    req: null;
    reqIn: "none";
    res: CreateResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "course.CourseAdminDataUpdate": {
    method: "PATCH";
    path: "/v1/course/{course_id}/admin";
    pathParts: readonly [{ name: "course_id", format: "uuid" }];
    pathParams: { course_id: CourseId };
    req: CourseUpdateAdminDataRequest;
    reqIn: "json";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "course.Create": {
    method: "POST";
    path: "/v1/course";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: CourseCreateRequest;
    reqIn: "json";
    res: CreateResponse;
    err: MetadataNotFound;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "course.Delete": {
    method: "DELETE";
    path: "/v1/course/{course_id}";
    pathParts: readonly [{ name: "course_id", format: "uuid" }];
    pathParams: { course_id: CourseId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "course.GetDraft": {
    method: "GET";
    path: "/v1/course/{course_id}/draft";
    pathParts: readonly [{ name: "course_id", format: "uuid" }];
    pathParams: { course_id: CourseId };
    req: null;
    reqIn: "none";
    res: CourseResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "course.GetLive": {
    method: "GET";
    path: "/v1/course/{course_id}/live";
    pathParts: readonly [{ name: "course_id", format: "uuid" }];
    pathParams: { course_id: CourseId };
    req: null;
    reqIn: "none";
    res: CourseResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "course.Play": {
    method: "PUT";
    path: "/v1/course/{course_id}/play";
    pathParts: readonly [{ name: "course_id", format: "uuid" }];
    pathParams: { course_id: CourseId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "course.Publish": {
    method: "PUT";
    path: "/v1/course/{course_id}/draft/publish";
    pathParts: readonly [{ name: "course_id", format: "uuid" }];
    pathParams: { course_id: CourseId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "course.Search": {
    method: "GET";
    path: "/v1/course";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: CourseSearchQuery;
    reqIn: "query";
    res: CourseSearchResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "course.ShareUrl": {
    method: "POST";
    path: "/v1/course/{course_id}/share-url";
    pathParts: readonly [{ name: "course_id", format: "uuid" }];
    pathParams: { course_id: CourseId };
    req: CourseShareUrlRequest;
    reqIn: "json";
    res: CourseShareUrlResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "course.UpdateDraftData": {
    method: "PATCH";
    path: "/v1/course/{course_id}";
    pathParts: readonly [{ name: "course_id", format: "uuid" }];
    pathParams: { course_id: CourseId };
    req: CourseUpdateDraftDataRequest;
    reqIn: "json";
    res: null;
    err: MetadataNotFound;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "course.unit.Create": {
    method: "POST";
    path: "/v1/course/{course_id}/unit";
    pathParts: readonly [{ name: "course_id", format: "uuid" }];
    pathParams: { course_id: CourseId };
    req: CourseUnitCreateRequest;
    reqIn: "json";
    res: CreateResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "course.unit.Delete": {
    method: "DELETE";
    path: "/v1/course/{course_id}/unit/{course_unit_id}/draft";
    pathParts: readonly [{ name: "course_id", format: "uuid" }, { name: "course_unit_id", format: "uuid" }];
    pathParams: { course_id: CourseId; course_unit_id: CourseUnitId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "course.unit.GetDraft": {
    method: "GET";
    path: "/v1/course/{course_id}/unit/{course_unit_id}/draft";
    pathParts: readonly [{ name: "course_id", format: "uuid" }, { name: "course_unit_id", format: "uuid" }];
    pathParams: { course_id: CourseId; course_unit_id: CourseUnitId };
    req: null;
    reqIn: "none";
    res: CourseUnit;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "course.unit.GetLive": {
    method: "GET";
    path: "/v1/course/{course_id}/unit/{course_unit_id}/live";
    pathParts: readonly [{ name: "course_id", format: "uuid" }, { name: "course_unit_id", format: "uuid" }];
    pathParams: { course_id: CourseId; course_unit_id: CourseUnitId };
    req: null;
    reqIn: "none";
    res: CourseUnit;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "course.unit.Update": {
    method: "PATCH";
    path: "/v1/course/{course_id}/unit/{course_unit_id}";
    pathParts: readonly [{ name: "course_id", format: "uuid" }, { name: "course_unit_id", format: "uuid" }];
    pathParams: { course_id: CourseId; course_unit_id: CourseUnitId };
    req: CourseUnitUpdateRequest;
    reqIn: "json";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "html_package.AdminList": {
    method: "GET";
    path: "/v1/admin/html-package";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: AdminHtmlPackageListQuery;
    reqIn: "query";
    res: AdminHtmlPackageListResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "html_package.AdminRecheck": {
    method: "POST";
    path: "/v1/admin/html-package/{html_package_id}/recheck";
    pathParts: readonly [{ name: "html_package_id", format: "uuid" }];
    pathParams: { html_package_id: HtmlPackageId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "html_package.AdminUpdate": {
    method: "PATCH";
    path: "/v1/admin/html-package/{html_package_id}";
    pathParts: readonly [{ name: "html_package_id", format: "uuid" }];
    pathParams: { html_package_id: HtmlPackageId };
    req: AdminHtmlPackageUpdateRequest;
    reqIn: "json";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "html_package.Check": {
    method: "POST";
    path: "/v1/html-package/{html_package_id}/check";
    pathParts: readonly [{ name: "html_package_id", format: "uuid" }];
    pathParams: { html_package_id: HtmlPackageId };
    req: null;
    reqIn: "none";
    res: HtmlPackageResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "html_package.CheckSource": {
    method: "POST";
    path: "/v1/jig/{jig_id}/module/{module_id}/source/check";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }, { name: "module_id", format: "uuid" }];
    pathParams: { jig_id: JigId; module_id: ModuleId };
    req: null;
    reqIn: "none";
    res: HtmlPackageSourceResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "html_package.CopySource": {
    method: "POST";
    path: "/v1/jig/{jig_id}/module/{module_id}/source/copy";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }, { name: "module_id", format: "uuid" }];
    pathParams: { jig_id: JigId; module_id: ModuleId };
    req: HtmlPackageSourceCopyRequest;
    reqIn: "json";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "html_package.Create": {
    method: "POST";
    path: "/v1/html-package";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: HtmlPackageCreateRequest;
    reqIn: "json";
    res: HtmlPackageCreateResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "html_package.CreateSource": {
    method: "POST";
    path: "/v1/jig/{jig_id}/module/{module_id}/source";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }, { name: "module_id", format: "uuid" }];
    pathParams: { jig_id: JigId; module_id: ModuleId };
    req: HtmlPackageCreateRequest;
    reqIn: "json";
    res: HtmlPackageCreateResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "html_package.DeleteSource": {
    method: "DELETE";
    path: "/v1/jig/{jig_id}/module/{module_id}/source";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }, { name: "module_id", format: "uuid" }];
    pathParams: { jig_id: JigId; module_id: ModuleId };
    req: HtmlPackageSourceDeleteRequest;
    reqIn: "json";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "html_package.DownloadSource": {
    method: "GET";
    path: "/v1/jig/{jig_id}/module/{module_id}/source/download";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }, { name: "module_id", format: "uuid" }];
    pathParams: { jig_id: JigId; module_id: ModuleId };
    req: null;
    reqIn: "none";
    res: HtmlPackageSourceDownloadResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "html_package.Get": {
    method: "GET";
    path: "/v1/html-package/{html_package_id}";
    pathParts: readonly [{ name: "html_package_id", format: "uuid" }];
    pathParams: { html_package_id: HtmlPackageId };
    req: null;
    reqIn: "none";
    res: HtmlPackageResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "html_package.GetLimits": {
    method: "GET";
    path: "/v1/admin/html-package-limits";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: null;
    reqIn: "none";
    res: HtmlPackageLimitsResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "html_package.GetPrompt": {
    method: "GET";
    path: "/v1/admin/html-package-prompt";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: null;
    reqIn: "none";
    res: HtmlPackagePromptResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "html_package.GetSource": {
    method: "GET";
    path: "/v1/jig/{jig_id}/module/{module_id}/source";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }, { name: "module_id", format: "uuid" }];
    pathParams: { jig_id: JigId; module_id: ModuleId };
    req: null;
    reqIn: "none";
    res: HtmlPackageSourceResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "html_package.UpdatePrompt": {
    method: "PUT";
    path: "/v1/admin/html-package-prompt";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: HtmlPackagePromptUpdateRequest;
    reqIn: "json";
    res: HtmlPackagePromptResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "image.Browse": {
    method: "GET";
    path: "/v1/image/browse";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: ImageBrowseQuery;
    reqIn: "query";
    res: ImageBrowseResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "image.Create": {
    method: "POST";
    path: "/v1/image";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: ImageCreateRequest;
    reqIn: "json";
    res: CreateResponse;
    err: MetadataNotFound;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "image.Delete": {
    method: "DELETE";
    path: "/v1/image/{image_id}";
    pathParts: readonly [{ name: "image_id", format: "uuid" }];
    pathParams: { image_id: ImageId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "image.Get": {
    method: "GET";
    path: "/v1/image/{image_id}";
    pathParts: readonly [{ name: "image_id", format: "uuid" }];
    pathParams: { image_id: ImageId };
    req: null;
    reqIn: "none";
    res: ImageResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "image.PutImageUsage": {
    method: "PATCH";
    path: "/v1/image/{image_id}/use";
    pathParts: readonly [{ name: "image_id", format: "uuid" }];
    pathParams: { image_id: ImageId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "image.Search": {
    method: "GET";
    path: "/v1/image";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: ImageSearchQuery;
    reqIn: "query";
    res: ImageSearchResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "image.UpdateMetadata": {
    method: "PATCH";
    path: "/v1/image/{image_id}";
    pathParts: readonly [{ name: "image_id", format: "uuid" }];
    pathParams: { image_id: ImageId };
    req: ImageUpdateRequest;
    reqIn: "json";
    res: null;
    err: MetadataNotFound;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "image.Upload": {
    method: "PUT";
    path: "/v1/image/{image_id}/raw";
    pathParts: readonly [{ name: "image_id", format: "uuid" }];
    pathParams: { image_id: ImageId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: { source: "backend/api/src/http/endpoints/image.rs:71" }, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "image.ai_edit.CancelRun": {
    method: "POST";
    path: "/v1/image/{image_id}/ai-edit/session/{image_ai_session_id}/run/{image_ai_run_id}/cancel";
    pathParts: readonly [{ name: "image_id", format: "uuid" }, { name: "image_ai_session_id", format: "uuid" }, { name: "image_ai_run_id", format: "uuid" }];
    pathParams: { image_id: ImageId; image_ai_session_id: ImageAiSessionId; image_ai_run_id: ImageAiRunId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "image.ai_edit.CreateSession": {
    method: "POST";
    path: "/v1/image/{image_id}/ai-edit/session";
    pathParts: readonly [{ name: "image_id", format: "uuid" }];
    pathParams: { image_id: ImageId };
    req: null;
    reqIn: "none";
    res: ImageAiSession;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "image.ai_edit.DeleteSession": {
    method: "DELETE";
    path: "/v1/image/{image_id}/ai-edit/session/{image_ai_session_id}";
    pathParts: readonly [{ name: "image_id", format: "uuid" }, { name: "image_ai_session_id", format: "uuid" }];
    pathParams: { image_id: ImageId; image_ai_session_id: ImageAiSessionId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "image.ai_edit.DeleteVariation": {
    method: "DELETE";
    path: "/v1/image/{image_id}/ai-edit/session/{image_ai_session_id}/variation/{image_ai_variation_id}";
    pathParts: readonly [{ name: "image_id", format: "uuid" }, { name: "image_ai_session_id", format: "uuid" }, { name: "image_ai_variation_id", format: "uuid" }];
    pathParams: { image_id: ImageId; image_ai_session_id: ImageAiSessionId; image_ai_variation_id: ImageAiVariationId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "image.ai_edit.GetRun": {
    method: "GET";
    path: "/v1/image/{image_id}/ai-edit/session/{image_ai_session_id}/run/{image_ai_run_id}";
    pathParts: readonly [{ name: "image_id", format: "uuid" }, { name: "image_ai_session_id", format: "uuid" }, { name: "image_ai_run_id", format: "uuid" }];
    pathParams: { image_id: ImageId; image_ai_session_id: ImageAiSessionId; image_ai_run_id: ImageAiRunId };
    req: null;
    reqIn: "none";
    res: ImageAiRunStatusResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "image.ai_edit.GetSession": {
    method: "GET";
    path: "/v1/image/{image_id}/ai-edit/session/{image_ai_session_id}";
    pathParts: readonly [{ name: "image_id", format: "uuid" }, { name: "image_ai_session_id", format: "uuid" }];
    pathParams: { image_id: ImageId; image_ai_session_id: ImageAiSessionId };
    req: null;
    reqIn: "none";
    res: ImageAiSession;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "image.ai_edit.ListSessions": {
    method: "GET";
    path: "/v1/image/ai-edit/sessions";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: ImageAiSessionListQuery;
    reqIn: "query";
    res: ImageAiSessionListResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "image.ai_edit.Save": {
    method: "POST";
    path: "/v1/image/{image_id}/ai-edit/session/{image_ai_session_id}/save";
    pathParts: readonly [{ name: "image_id", format: "uuid" }, { name: "image_ai_session_id", format: "uuid" }];
    pathParams: { image_id: ImageId; image_ai_session_id: ImageAiSessionId };
    req: ImageAiSaveRequest;
    reqIn: "json";
    res: CreateResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "image.ai_edit.SendMessage": {
    method: "POST";
    path: "/v1/image/{image_id}/ai-edit/session/{image_ai_session_id}/message";
    pathParts: readonly [{ name: "image_id", format: "uuid" }, { name: "image_ai_session_id", format: "uuid" }];
    pathParams: { image_id: ImageId; image_ai_session_id: ImageAiSessionId };
    req: ImageAiMessageRequest;
    reqIn: "json";
    res: ImageAiMessageResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "image.ai_edit.SetCurrent": {
    method: "PATCH";
    path: "/v1/image/{image_id}/ai-edit/session/{image_ai_session_id}/current";
    pathParts: readonly [{ name: "image_id", format: "uuid" }, { name: "image_ai_session_id", format: "uuid" }];
    pathParams: { image_id: ImageId; image_ai_session_id: ImageAiSessionId };
    req: ImageAiSetCurrentRequest;
    reqIn: "json";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "image.generate.Generate": {
    method: "POST";
    path: "/v1/user/me/image-generation";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: ImageGenerateRequest;
    reqIn: "json";
    res: ImageGenerateResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "image.generate.ListGenerated": {
    method: "GET";
    path: "/v1/user/me/image-generation";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: GeneratedImageListQuery;
    reqIn: "query";
    res: GeneratedImageListResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "image.generate.Use": {
    method: "POST";
    path: "/v1/user/me/image-generation/{image_generation_id}/use";
    pathParts: readonly [{ name: "image_generation_id", format: "uuid" }];
    pathParams: { image_generation_id: ImageGenerationId };
    req: ImageGenerationUseRequest;
    reqIn: "json";
    res: CreateResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "image.recent.Delete": {
    method: "DELETE";
    path: "/v1/user/me/recent/image/{uuid}";
    pathParts: readonly [{ name: "uuid", format: "uuid" }];
    pathParams: { uuid: string };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "image.recent.List": {
    method: "GET";
    path: "/v1/user/me/recent/image";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: UserRecentImageListRequest;
    reqIn: "query";
    res: UserRecentImageListResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "image.recent.Put": {
    method: "PUT";
    path: "/v1/user/me/recent/image";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: UserRecentImageUpsertRequest;
    reqIn: "json";
    res: UserRecentImageResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "image.tag.Create": {
    method: "POST";
    path: "/v1/image/tag/{i_16}";
    pathParts: readonly [{ name: "i_16", format: "decimal" }];
    pathParams: { i_16: number };
    req: ImageTagCreateRequest;
    reqIn: "json";
    res: ImageTagResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "image.tag.Delete": {
    method: "DELETE";
    path: "/v1/image/tag/{i_16}";
    pathParts: readonly [{ name: "i_16", format: "decimal" }];
    pathParams: { i_16: number };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "image.tag.List": {
    method: "GET";
    path: "/v1/image/tag/all";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: null;
    reqIn: "none";
    res: ImageTagListResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "image.tag.Update": {
    method: "PATCH";
    path: "/v1/image/tag/{i_16}";
    pathParts: readonly [{ name: "i_16", format: "decimal" }];
    pathParams: { i_16: number };
    req: ImageTagUpdateRequest;
    reqIn: "json";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "image.user.Create": {
    method: "POST";
    path: "/v1/user/me/image";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: UserImageCreateRequest;
    reqIn: "query";
    res: CreateResponse;
    err: EmptyError;
    flags: { rawBody: { source: "backend/api/src/http/endpoints/image/user.rs:25" }, reqInQuery: { source: "backend/api/src/http/endpoints/image/user.rs:29" }, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "image.user.Delete": {
    method: "DELETE";
    path: "/v1/user/me/image/{image_id}";
    pathParts: readonly [{ name: "image_id", format: "uuid" }];
    pathParams: { image_id: ImageId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "image.user.Get": {
    method: "GET";
    path: "/v1/user/me/image/{image_id}";
    pathParts: readonly [{ name: "image_id", format: "uuid" }];
    pathParams: { image_id: ImageId };
    req: null;
    reqIn: "none";
    res: UserImageResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "image.user.List": {
    method: "GET";
    path: "/v1/user/me/image";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: UserImageListQuery;
    reqIn: "query";
    res: UserImageListResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "image.user.Upload": {
    method: "PUT";
    path: "/v1/user/me/image/{image_id}/raw";
    pathParts: readonly [{ name: "image_id", format: "uuid" }];
    pathParams: { image_id: ImageId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: { source: "backend/api/src/http/endpoints/image/user.rs:46" }, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "image.user.Uses": {
    method: "GET";
    path: "/v1/user/me/image/{image_id}/uses";
    pathParts: readonly [{ name: "image_id", format: "uuid" }];
    pathParams: { image_id: ImageId };
    req: null;
    reqIn: "none";
    res: UserImageUsesResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "jig.Browse": {
    method: "GET";
    path: "/v1/jig/browse";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: JigBrowseQuery;
    reqIn: "query";
    res: JigBrowseResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "jig.Clone": {
    method: "POST";
    path: "/v1/jig/{jig_id}/clone";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }];
    pathParams: { jig_id: JigId };
    req: null;
    reqIn: "none";
    res: CreateResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "jig.Count": {
    method: "GET";
    path: "/v1/jig/count";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: null;
    reqIn: "none";
    res: JigCountResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "jig.Create": {
    method: "POST";
    path: "/v1/jig";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: JigCreateRequest;
    reqIn: "json";
    res: CreateResponse;
    err: MetadataNotFound;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "jig.Delete": {
    method: "DELETE";
    path: "/v1/jig/{jig_id}";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }];
    pathParams: { jig_id: JigId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "jig.Featured": {
    method: "GET";
    path: "/v1/jig/featured";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: null;
    reqIn: "none";
    res: JigFeaturedResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "jig.FeaturedUpdate": {
    method: "PUT";
    path: "/v1/jig/featured";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: JigFeaturedUpdateRequest;
    reqIn: "json";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "jig.GetDraft": {
    method: "GET";
    path: "/v1/jig/{jig_id}/draft";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }];
    pathParams: { jig_id: JigId };
    req: null;
    reqIn: "none";
    res: JigResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "jig.GetJigPlaylists": {
    method: "GET";
    path: "/v1/jig/{jig_id}/playlists";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }];
    pathParams: { jig_id: JigId };
    req: null;
    reqIn: "none";
    res: GetJigPlaylistsResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "jig.GetLive": {
    method: "GET";
    path: "/v1/jig/{jig_id}/live";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }];
    pathParams: { jig_id: JigId };
    req: null;
    reqIn: "none";
    res: JigResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "jig.JigAdminDataUpdate": {
    method: "PATCH";
    path: "/v1/jig/{jig_id}/admin";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }];
    pathParams: { jig_id: JigId };
    req: JigUpdateAdminDataRequest;
    reqIn: "json";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "jig.JigAdminTransfer": {
    method: "POST";
    path: "/v1/jig/admin/transfer";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: JigAdminTransferRequest;
    reqIn: "json";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "jig.Like": {
    method: "PUT";
    path: "/v1/jig/{jig_id}/like";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }];
    pathParams: { jig_id: JigId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "jig.Liked": {
    method: "GET";
    path: "/v1/jig/{jig_id}/like";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }];
    pathParams: { jig_id: JigId };
    req: null;
    reqIn: "none";
    res: JigLikedResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "jig.ListLiked": {
    method: "GET";
    path: "/v1/jig/likes";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: JigListLikedRequest;
    reqIn: "query";
    res: JigListLikedResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "jig.ListPlayed": {
    method: "GET";
    path: "/v1/jig/played";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: ListPlayedRequest;
    reqIn: "query";
    res: ListPlayedResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "jig.Play": {
    method: "PUT";
    path: "/v1/jig/{jig_id}/play";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }];
    pathParams: { jig_id: JigId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "jig.Publish": {
    method: "PUT";
    path: "/v1/jig/{jig_id}/draft/publish";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }];
    pathParams: { jig_id: JigId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "jig.RemoveResource": {
    method: "DELETE";
    path: "/v1/jig/{jig_id}/resources";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }];
    pathParams: { jig_id: JigId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "jig.Search": {
    method: "GET";
    path: "/v1/jig";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: JigSearchQuery;
    reqIn: "query";
    res: JigSearchResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "jig.ShareUrl": {
    method: "POST";
    path: "/v1/jig/{jig_id}/share-url";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }];
    pathParams: { jig_id: JigId };
    req: JigShareUrlRequest;
    reqIn: "json";
    res: JigShareUrlResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "jig.Trending": {
    method: "GET";
    path: "/v1/jig/trending";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: null;
    reqIn: "none";
    res: JigTrendingResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "jig.Unlike": {
    method: "DELETE";
    path: "/v1/jig/{jig_id}/unlike";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }];
    pathParams: { jig_id: JigId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "jig.UpdateDraftData": {
    method: "PATCH";
    path: "/v1/jig/{jig_id}";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }];
    pathParams: { jig_id: JigId };
    req: JigUpdateDraftDataRequest;
    reqIn: "json";
    res: null;
    err: MetadataNotFound;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "jig.UserPlay": {
    method: "PUT";
    path: "/v1/jig/{jig_id}/user-play";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }];
    pathParams: { jig_id: JigId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "jig.codes.Create": {
    method: "POST";
    path: "/v1/jig/codes";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: JigPlayerSessionCreateRequest;
    reqIn: "json";
    res: JigPlayerSessionCreateResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: { status: 201, bodyType: "JigCodeResponse", source: "backend/api/src/http/endpoints/jig/codes.rs:28" }, excelFile: null };
  };
  "jig.codes.GetJigCode": {
    method: "GET";
    path: "/v1/jig/codes/{jig_code}";
    pathParts: readonly [{ name: "jig_code", format: "decimal" }];
    pathParams: { jig_code: JigCode };
    req: null;
    reqIn: "none";
    res: JigCodeResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "jig.codes.JigCodeList": {
    method: "GET";
    path: "/v1/jig/codes";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: JigCodeListRequest;
    reqIn: "query";
    res: JigCodeListResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "jig.codes.JigCodeSessions": {
    method: "GET";
    path: "/v1/jig/codes/{jig_code}/sessions";
    pathParts: readonly [{ name: "jig_code", format: "decimal" }];
    pathParams: { jig_code: JigCode };
    req: null;
    reqIn: "none";
    res: JigCodeSessionsListResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "jig.codes.JigsWithCodes": {
    method: "GET";
    path: "/v1/jig/codes/jig-codes";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: null;
    reqIn: "none";
    res: JigsWithCodesResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "jig.codes.Update": {
    method: "PATCH";
    path: "/v1/jig/codes/{jig_code}";
    pathParts: readonly [{ name: "jig_code", format: "decimal" }];
    pathParams: { jig_code: JigCode };
    req: JigCodeUpdateRequest;
    reqIn: "json";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "jig.codes.instance.Complete": {
    method: "POST";
    path: "/v1/jig/codes/instance/complete";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: PlayerSessionInstanceCompleteRequest;
    reqIn: "json";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "jig.codes.instance.Create": {
    method: "POST";
    path: "/v1/jig/codes/instance";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: PlayerSessionInstanceCreateRequest;
    reqIn: "json";
    res: PlayerSessionInstanceResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "jig.curation.CreateComment": {
    method: "POST";
    path: "/v1/jig/{jig_id}/curation/comment";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }];
    pathParams: { jig_id: JigId };
    req: JigCurationCommentRequest;
    reqIn: "json";
    res: CreateResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "jig.curation.GetComment": {
    method: "GET";
    path: "/v1/jig/{jig_id}/curation/comment/{comment_id}";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }, { name: "comment_id", format: "uuid" }];
    pathParams: { jig_id: JigId; comment_id: JigCurationCommentId };
    req: null;
    reqIn: "none";
    res: JigCurationCommentResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "jig.curation.GetCuration": {
    method: "GET";
    path: "/v1/jig/{jig_id}/curation";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }];
    pathParams: { jig_id: JigId };
    req: null;
    reqIn: "none";
    res: JigCurationData;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "jig.curation.UpdateCuration": {
    method: "PATCH";
    path: "/v1/jig/{jig_id}/curation";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }];
    pathParams: { jig_id: JigId };
    req: JigCurationUpdateRequest;
    reqIn: "json";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "jig.report.Create": {
    method: "POST";
    path: "/v1/jig/{jig_id}/report";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }];
    pathParams: { jig_id: JigId };
    req: CreateJigReport;
    reqIn: "json";
    res: CreateResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "jig.report.Get": {
    method: "GET";
    path: "/v1/jig/{jig_id}/report/{report_id}";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }, { name: "report_id", format: "uuid" }];
    pathParams: { jig_id: JigId; report_id: JigReportReportId };
    req: null;
    reqIn: "none";
    res: JigReport;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "limits.AdminGet": {
    method: "GET";
    path: "/v1/admin/limits";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: null;
    reqIn: "none";
    res: AdminLimitsResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "limits.AdminUpdate": {
    method: "PATCH";
    path: "/v1/admin/limits";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: UpdateLimitsRequest;
    reqIn: "json";
    res: AdminLimitsResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "limits.Get": {
    method: "GET";
    path: "/v1/limits";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: null;
    reqIn: "none";
    res: LimitsResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "locale.bundle.List": {
    method: "GET";
    path: "/v1/locale/bundle";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: null;
    reqIn: "none";
    res: ListBundleResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "locale.entry.Create": {
    method: "POST";
    path: "/v1/locale/entry";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: CreateEntryRequest;
    reqIn: "json";
    res: CreateEntryResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "locale.entry.Delete": {
    method: "DELETE";
    path: "/v1/locale/entry/{u_32}";
    pathParts: readonly [{ name: "u_32", format: "decimal" }];
    pathParams: { u_32: number };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "locale.entry.Get": {
    method: "GET";
    path: "/v1/locale/entry/{u_32}";
    pathParts: readonly [{ name: "u_32", format: "decimal" }];
    pathParams: { u_32: number };
    req: null;
    reqIn: "none";
    res: GetEntryResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "locale.entry.List": {
    method: "GET";
    path: "/v1/locale/entry";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: ListEntryQuery;
    reqIn: "query";
    res: ListEntryResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "locale.entry.Update": {
    method: "PATCH";
    path: "/v1/locale/entry/{u_32}";
    pathParts: readonly [{ name: "u_32", format: "decimal" }];
    pathParams: { u_32: number };
    req: UpdateEntryRequest;
    reqIn: "json";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "locale.item_kind.List": {
    method: "GET";
    path: "/v1/locale/item-kind";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: null;
    reqIn: "none";
    res: ListItemKindResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "media.Create": {
    method: "POST";
    path: "/v1/media/image/url";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: WebMediaUrlCreateRequest;
    reqIn: "json";
    res: UrlCreatedResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "media.DeleteId": {
    method: "DELETE";
    path: "/v1/media/id/{uuid}";
    pathParts: readonly [{ name: "uuid", format: "uuid" }];
    pathParams: { uuid: string };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "media.DeleteUrl": {
    method: "DELETE";
    path: "/v1/media/url/{url}";
    pathParts: readonly [{ name: "url", format: "unimplemented" }];
    pathParams: { url: string };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "media.GetId": {
    method: "GET";
    path: "/v1/media/id/{uuid}";
    pathParts: readonly [{ name: "uuid", format: "uuid" }];
    pathParams: { uuid: string };
    req: null;
    reqIn: "none";
    res: WebMediaMetadataResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "media.GetUrl": {
    method: "GET";
    path: "/v1/media/url/{url}";
    pathParts: readonly [{ name: "url", format: "unimplemented" }];
    pathParams: { url: string };
    req: null;
    reqIn: "none";
    res: WebMediaMetadataResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "meta.Get": {
    method: "GET";
    path: "/v1/metadata";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: null;
    reqIn: "none";
    res: MetadataResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "module.Create": {
    method: "POST";
    path: "/v1/module/draft";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: ModuleCreateRequest;
    reqIn: "json";
    res: LiteModule;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "module.Delete": {
    method: "DELETE";
    path: "/v1/module/draft/{module_id}";
    pathParts: readonly [{ name: "module_id", format: "uuid" }];
    pathParams: { module_id: ModuleId };
    req: ModuleDeleteRequest;
    reqIn: "json";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "module.GetDraft": {
    method: "GET";
    path: "/v1/{asset_type}/module/draft/{module_id}";
    pathParts: readonly [{ name: "asset_type", format: "serde-string" }, { name: "module_id", format: "uuid" }];
    pathParams: { asset_type: AssetType; module_id: ModuleId };
    req: null;
    reqIn: "none";
    res: ModuleResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "module.GetLive": {
    method: "GET";
    path: "/v1/{asset_type}/module/live/{module_id}";
    pathParts: readonly [{ name: "asset_type", format: "serde-string" }, { name: "module_id", format: "uuid" }];
    pathParams: { asset_type: AssetType; module_id: ModuleId };
    req: null;
    reqIn: "none";
    res: ModuleResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "module.Update": {
    method: "PATCH";
    path: "/v1/module/draft/{module_id}";
    pathParts: readonly [{ name: "module_id", format: "uuid" }];
    pathParams: { module_id: ModuleId };
    req: ModuleUpdateRequest;
    reqIn: "json";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "pdf.user.Create": {
    method: "POST";
    path: "/v1/user/me/pdf";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: null;
    reqIn: "none";
    res: CreateResponse;
    err: EmptyError;
    flags: { rawBody: { source: "backend/api/src/http/endpoints/pdf.rs:42" }, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "pdf.user.Delete": {
    method: "DELETE";
    path: "/v1/user/me/pdf/{pdf_id}";
    pathParts: readonly [{ name: "pdf_id", format: "uuid" }];
    pathParams: { pdf_id: PdfId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "pdf.user.Get": {
    method: "GET";
    path: "/v1/user/me/pdf/{pdf_id}";
    pathParts: readonly [{ name: "pdf_id", format: "uuid" }];
    pathParams: { pdf_id: PdfId };
    req: null;
    reqIn: "none";
    res: UserPdfResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "pdf.user.List": {
    method: "GET";
    path: "/v1/user/me/pdf";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: null;
    reqIn: "none";
    res: UserPdfListResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "pdf.user.Upload": {
    method: "PUT";
    path: "/v1/user/me/pdf/{pdf_id}/raw";
    pathParts: readonly [{ name: "pdf_id", format: "uuid" }];
    pathParams: { pdf_id: PdfId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: { source: "backend/api/src/http/endpoints/pdf.rs:59" }, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "playlist.Browse": {
    method: "GET";
    path: "/v1/playlist/browse";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: PlaylistBrowseQuery;
    reqIn: "query";
    res: PlaylistBrowseResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "playlist.Clone": {
    method: "POST";
    path: "/v1/playlist/{playlist_id}/clone";
    pathParts: readonly [{ name: "playlist_id", format: "uuid" }];
    pathParams: { playlist_id: PlaylistId };
    req: null;
    reqIn: "none";
    res: CreateResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "playlist.Create": {
    method: "POST";
    path: "/v1/playlist";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: PlaylistCreateRequest;
    reqIn: "json";
    res: CreateResponse;
    err: MetadataNotFound;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "playlist.Delete": {
    method: "DELETE";
    path: "/v1/playlist/{playlist_id}";
    pathParts: readonly [{ name: "playlist_id", format: "uuid" }];
    pathParams: { playlist_id: PlaylistId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "playlist.Featured": {
    method: "GET";
    path: "/v1/playlist/featured";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: null;
    reqIn: "none";
    res: PlaylistFeaturedResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "playlist.FeaturedUpdate": {
    method: "PUT";
    path: "/v1/playlist/featured";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: PlaylistFeaturedUpdateRequest;
    reqIn: "json";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "playlist.GetDraft": {
    method: "GET";
    path: "/v1/playlist/{playlist_id}/draft";
    pathParts: readonly [{ name: "playlist_id", format: "uuid" }];
    pathParams: { playlist_id: PlaylistId };
    req: null;
    reqIn: "none";
    res: PlaylistResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "playlist.GetLive": {
    method: "GET";
    path: "/v1/playlist/{playlist_id}/live";
    pathParts: readonly [{ name: "playlist_id", format: "uuid" }];
    pathParams: { playlist_id: PlaylistId };
    req: null;
    reqIn: "none";
    res: PlaylistResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "playlist.Like": {
    method: "PUT";
    path: "/v1/playlist/{playlist_id}/like";
    pathParts: readonly [{ name: "playlist_id", format: "uuid" }];
    pathParams: { playlist_id: PlaylistId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "playlist.Liked": {
    method: "GET";
    path: "/v1/playlist/{playlist_id}/like";
    pathParts: readonly [{ name: "playlist_id", format: "uuid" }];
    pathParams: { playlist_id: PlaylistId };
    req: null;
    reqIn: "none";
    res: PlaylistLikedResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "playlist.ListLiked": {
    method: "GET";
    path: "/v1/playlist/likes";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: PlaylistListLikedRequest;
    reqIn: "query";
    res: PlaylistListLikedResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "playlist.PlaylistAdminDataUpdate": {
    method: "PATCH";
    path: "/v1/playlist/{playlist_id}/admin";
    pathParts: readonly [{ name: "playlist_id", format: "uuid" }];
    pathParams: { playlist_id: PlaylistId };
    req: PlaylistUpdateAdminDataRequest;
    reqIn: "json";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "playlist.Publish": {
    method: "PUT";
    path: "/v1/playlist/{playlist_id}/draft/publish";
    pathParts: readonly [{ name: "playlist_id", format: "uuid" }];
    pathParams: { playlist_id: PlaylistId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "playlist.Search": {
    method: "GET";
    path: "/v1/playlist";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: PlaylistSearchQuery;
    reqIn: "query";
    res: PlaylistSearchResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "playlist.ShareUrl": {
    method: "POST";
    path: "/v1/playlist/{playlist_id}/share-url";
    pathParts: readonly [{ name: "playlist_id", format: "uuid" }];
    pathParams: { playlist_id: PlaylistId };
    req: PlaylistShareUrlRequest;
    reqIn: "json";
    res: PlaylistShareUrlResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "playlist.Unlike": {
    method: "DELETE";
    path: "/v1/playlist/{playlist_id}/unlike";
    pathParts: readonly [{ name: "playlist_id", format: "uuid" }];
    pathParams: { playlist_id: PlaylistId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "playlist.UpdateDraftData": {
    method: "PATCH";
    path: "/v1/playlist/{playlist_id}";
    pathParts: readonly [{ name: "playlist_id", format: "uuid" }];
    pathParams: { playlist_id: PlaylistId };
    req: PlaylistUpdateDraftDataRequest;
    reqIn: "json";
    res: null;
    err: MetadataNotFound;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "playlist.View": {
    method: "PUT";
    path: "/v1/playlist/{playlist_id}/view";
    pathParts: readonly [{ name: "playlist_id", format: "uuid" }];
    pathParams: { playlist_id: PlaylistId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "resource.Browse": {
    method: "GET";
    path: "/v1/resource/browse";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: ResourceBrowseQuery;
    reqIn: "query";
    res: ResourceBrowseResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "resource.Clone": {
    method: "POST";
    path: "/v1/resource/{resource_id}/clone";
    pathParts: readonly [{ name: "resource_id", format: "uuid" }];
    pathParams: { resource_id: ResourceId };
    req: null;
    reqIn: "none";
    res: CreateResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "resource.Count": {
    method: "GET";
    path: "/v1/resource/count";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: null;
    reqIn: "none";
    res: ResourceCountResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "resource.Create": {
    method: "POST";
    path: "/v1/resource";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: ResourceCreateRequest;
    reqIn: "json";
    res: CreateResponse;
    err: MetadataNotFound;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "resource.Delete": {
    method: "DELETE";
    path: "/v1/resource/{resource_id}";
    pathParts: readonly [{ name: "resource_id", format: "uuid" }];
    pathParams: { resource_id: ResourceId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "resource.GetDraft": {
    method: "GET";
    path: "/v1/resource/{resource_id}/draft";
    pathParts: readonly [{ name: "resource_id", format: "uuid" }];
    pathParams: { resource_id: ResourceId };
    req: null;
    reqIn: "none";
    res: ResourceResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "resource.GetLive": {
    method: "GET";
    path: "/v1/resource/{resource_id}/live";
    pathParts: readonly [{ name: "resource_id", format: "uuid" }];
    pathParams: { resource_id: ResourceId };
    req: null;
    reqIn: "none";
    res: ResourceResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "resource.Like": {
    method: "PUT";
    path: "/v1/resource/{resource_id}/like";
    pathParts: readonly [{ name: "resource_id", format: "uuid" }];
    pathParams: { resource_id: ResourceId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "resource.Liked": {
    method: "GET";
    path: "/v1/resource/{resource_id}/like";
    pathParts: readonly [{ name: "resource_id", format: "uuid" }];
    pathParams: { resource_id: ResourceId };
    req: null;
    reqIn: "none";
    res: ResourceLikedResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "resource.ListLiked": {
    method: "GET";
    path: "/v1/resource/likes";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: ResourceListLikedRequest;
    reqIn: "query";
    res: ResourceListLikedResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "resource.Publish": {
    method: "PUT";
    path: "/v1/resource/{resource_id}/draft/publish";
    pathParts: readonly [{ name: "resource_id", format: "uuid" }];
    pathParams: { resource_id: ResourceId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "resource.ResourceAdminDataUpdate": {
    method: "PATCH";
    path: "/v1/resource/{resource_id}/admin";
    pathParts: readonly [{ name: "resource_id", format: "uuid" }];
    pathParams: { resource_id: ResourceId };
    req: ResourceUpdateAdminDataRequest;
    reqIn: "json";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "resource.Search": {
    method: "GET";
    path: "/v1/resource";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: ResourceSearchQuery;
    reqIn: "query";
    res: ResourceSearchResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "resource.Unlike": {
    method: "DELETE";
    path: "/v1/resource/{resource_id}/unlike";
    pathParts: readonly [{ name: "resource_id", format: "uuid" }];
    pathParams: { resource_id: ResourceId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "resource.UpdateDraftData": {
    method: "PATCH";
    path: "/v1/resource/{resource_id}";
    pathParts: readonly [{ name: "resource_id", format: "uuid" }];
    pathParams: { resource_id: ResourceId };
    req: ResourceUpdateDraftDataRequest;
    reqIn: "json";
    res: null;
    err: MetadataNotFound;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "resource.View": {
    method: "PUT";
    path: "/v1/resource/{resource_id}/view";
    pathParts: readonly [{ name: "resource_id", format: "uuid" }];
    pathParams: { resource_id: ResourceId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "resource.curation.CreateComment": {
    method: "POST";
    path: "/v1/resource/{resource_id}/curation/comment";
    pathParts: readonly [{ name: "resource_id", format: "uuid" }];
    pathParams: { resource_id: ResourceId };
    req: ResourceCurationCommentRequest;
    reqIn: "json";
    res: CreateResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "resource.curation.GetComment": {
    method: "GET";
    path: "/v1/resource/{resource_id}/curation/comment/{comment_id}";
    pathParts: readonly [{ name: "resource_id", format: "uuid" }, { name: "comment_id", format: "uuid" }];
    pathParams: { resource_id: ResourceId; comment_id: ResourceCurationCommentId };
    req: null;
    reqIn: "none";
    res: ResourceCurationCommentResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "resource.curation.GetCuration": {
    method: "GET";
    path: "/v1/resource/{resource_id}/curation";
    pathParts: readonly [{ name: "resource_id", format: "uuid" }];
    pathParams: { resource_id: ResourceId };
    req: null;
    reqIn: "none";
    res: ResourceCurationData;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "resource.curation.UpdateCuration": {
    method: "PATCH";
    path: "/v1/resource/{resource_id}/curation";
    pathParts: readonly [{ name: "resource_id", format: "uuid" }];
    pathParams: { resource_id: ResourceId };
    req: ResourceCurationUpdateRequest;
    reqIn: "json";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "resource.report.Create": {
    method: "POST";
    path: "/v1/resource/{resource_id}/report";
    pathParts: readonly [{ name: "resource_id", format: "uuid" }];
    pathParams: { resource_id: ResourceId };
    req: CreateResourceReport;
    reqIn: "json";
    res: CreateResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "resource.report.Get": {
    method: "GET";
    path: "/v1/resource/{resource_id}/report/{report_id}";
    pathParts: readonly [{ name: "resource_id", format: "uuid" }, { name: "report_id", format: "uuid" }];
    pathParams: { resource_id: ResourceId; report_id: ResourceReportReportId };
    req: null;
    reqIn: "none";
    res: ResourceReport;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "say_it.Listen": {
    method: "POST";
    path: "/v1/say-it/listen";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: null;
    reqIn: "none";
    res: ListenResponse;
    err: EmptyError;
    flags: { rawBody: { source: "backend/api/src/http/endpoints/say_it.rs:128" }, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "say_it.SuggestSayings": {
    method: "POST";
    path: "/v1/say-it/suggest";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: SuggestSayingsRequest;
    reqIn: "json";
    res: SuggestSayingsResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "search.CreateKey": {
    method: "POST";
    path: "/v1/search/key";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: null;
    reqIn: "none";
    res: CreateSearchKeyResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "search.WebImageSearch": {
    method: "GET";
    path: "/v1/search/web/image";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: WebImageSearchQuery;
    reqIn: "query";
    res: WebImageSearchResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "session.Create": {
    method: "POST";
    path: "/v1/session";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: null;
    reqIn: "none";
    res: CreateSessionResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "session.CreateOAuth": {
    method: "POST";
    path: "/v1/session/oauth";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: CreateSessionOAuthRequest;
    reqIn: "json";
    res: CreateSessionResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "session.Delete": {
    method: "DELETE";
    path: "/v1/session";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "session.GetOAuthUrl": {
    method: "GET";
    path: "/v1/session/oauth/url/{get_o_auth_url_service_kind}/{o_auth_url_kind}";
    pathParts: readonly [{ name: "get_o_auth_url_service_kind", format: "serde-string" }, { name: "o_auth_url_kind", format: "serde-string" }];
    pathParams: { get_o_auth_url_service_kind: GetOAuthUrlServiceKind; o_auth_url_kind: OAuthUrlKind };
    req: null;
    reqIn: "none";
    res: GetOAuthUrlResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "student.AdminPlayJig": {
    method: "POST";
    path: "/v1/admin/student-jigs/{jig_id}/play";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }];
    pathParams: { jig_id: JigId };
    req: null;
    reqIn: "none";
    res: StudentJigPlay;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "student.CardSignIn": {
    method: "POST";
    path: "/v1/kids/session/card";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: CardSignInRequest;
    reqIn: "json";
    res: StudentMe;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "student.CreateJig": {
    method: "POST";
    path: "/v1/kids/jigs";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: StudentJigSaveRequest;
    reqIn: "json";
    res: CreateResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "student.DeleteJig": {
    method: "DELETE";
    path: "/v1/kids/jigs/{jig_id}";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }];
    pathParams: { jig_id: JigId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "student.EntryCode": {
    method: "POST";
    path: "/v1/kids/code";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: EntryCodeRequest;
    reqIn: "json";
    res: EntryCodeResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "student.GetJig": {
    method: "GET";
    path: "/v1/kids/jigs/{jig_id}";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }];
    pathParams: { jig_id: JigId };
    req: null;
    reqIn: "none";
    res: StudentJig;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "student.LibraryPictures": {
    method: "GET";
    path: "/v1/kids/pictures/library";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: StudentPictureQuery;
    reqIn: "query";
    res: StudentPicturesResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "student.ListGiven": {
    method: "GET";
    path: "/v1/kids/given";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: null;
    reqIn: "none";
    res: StudentGivenResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "student.ListJigs": {
    method: "GET";
    path: "/v1/kids/jigs";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: null;
    reqIn: "none";
    res: StudentJigListResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "student.Me": {
    method: "GET";
    path: "/v1/kids/session";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: null;
    reqIn: "none";
    res: StudentMeResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "student.OpenFamilyLink": {
    method: "POST";
    path: "/v1/family";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: FamilyLinkRequest;
    reqIn: "json";
    res: FamilyJig;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "student.PlayGiven": {
    method: "POST";
    path: "/v1/kids/given/{given_jig_id}/play";
    pathParts: readonly [{ name: "given_jig_id", format: "uuid" }];
    pathParams: { given_jig_id: GivenJigId };
    req: null;
    reqIn: "none";
    res: PlayerSessionInstanceResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "student.PlayJig": {
    method: "POST";
    path: "/v1/kids/jigs/{jig_id}/play";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }];
    pathParams: { jig_id: JigId };
    req: null;
    reqIn: "none";
    res: StudentJigPlay;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "student.SaveJig": {
    method: "PUT";
    path: "/v1/kids/jigs/{jig_id}";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }];
    pathParams: { jig_id: JigId };
    req: StudentJigSaveRequest;
    reqIn: "json";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "student.SignIn": {
    method: "POST";
    path: "/v1/kids/session";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: StudentSignInRequest;
    reqIn: "json";
    res: StudentMe;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "student.SignOut": {
    method: "DELETE";
    path: "/v1/kids/session";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "student.SubmitJig": {
    method: "POST";
    path: "/v1/kids/jigs/{jig_id}/submit";
    pathParts: readonly [{ name: "jig_id", format: "uuid" }];
    pathParams: { jig_id: JigId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "student.UploadPicture": {
    method: "POST";
    path: "/v1/kids/pictures";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: null;
    reqIn: "none";
    res: Image;
    err: EmptyError;
    flags: { rawBody: { source: "backend/api/src/http/endpoints/student_picture.rs:67" }, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "student.UploadRecording": {
    method: "POST";
    path: "/v1/kids/recordings";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: null;
    reqIn: "none";
    res: Audio;
    err: EmptyError;
    flags: { rawBody: { source: "backend/api/src/http/endpoints/student_picture.rs:103" }, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "tracing_alphabet.Create": {
    method: "POST";
    path: "/v1/tracing-alphabet";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: TracingAlphabetCreateRequest;
    reqIn: "json";
    res: CreateResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "tracing_alphabet.Delete": {
    method: "DELETE";
    path: "/v1/tracing-alphabet/{tracing_alphabet_id}";
    pathParts: readonly [{ name: "tracing_alphabet_id", format: "uuid" }];
    pathParams: { tracing_alphabet_id: TracingAlphabetId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "tracing_alphabet.Get": {
    method: "GET";
    path: "/v1/tracing-alphabet/{tracing_alphabet_id}";
    pathParts: readonly [{ name: "tracing_alphabet_id", format: "uuid" }];
    pathParams: { tracing_alphabet_id: TracingAlphabetId };
    req: null;
    reqIn: "none";
    res: TracingAlphabetResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "tracing_alphabet.Hide": {
    method: "POST";
    path: "/v1/tracing-alphabet/{tracing_alphabet_id}/hide";
    pathParts: readonly [{ name: "tracing_alphabet_id", format: "uuid" }];
    pathParams: { tracing_alphabet_id: TracingAlphabetId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "tracing_alphabet.List": {
    method: "GET";
    path: "/v1/tracing-alphabet";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: TracingAlphabetListQuery;
    reqIn: "query";
    res: TracingAlphabetListResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "tracing_alphabet.Unhide": {
    method: "POST";
    path: "/v1/tracing-alphabet/{tracing_alphabet_id}/unhide";
    pathParts: readonly [{ name: "tracing_alphabet_id", format: "uuid" }];
    pathParams: { tracing_alphabet_id: TracingAlphabetId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "tracing_alphabet.Update": {
    method: "PATCH";
    path: "/v1/tracing-alphabet/{tracing_alphabet_id}";
    pathParts: readonly [{ name: "tracing_alphabet_id", format: "uuid" }];
    pathParams: { tracing_alphabet_id: TracingAlphabetId };
    req: TracingAlphabetUpdateRequest;
    reqIn: "json";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "tracing_alphabet.UpdateGlyph": {
    method: "PUT";
    path: "/v1/tracing-alphabet/{tracing_alphabet_id}/glyph/{u_16}";
    pathParts: readonly [{ name: "tracing_alphabet_id", format: "uuid" }, { name: "u_16", format: "decimal" }];
    pathParams: { tracing_alphabet_id: TracingAlphabetId; u_16: number };
    req: TracingGlyphUpdateRequest;
    reqIn: "json";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "user.Browse": {
    method: "GET";
    path: "/v1/user/browse";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: UserUserBrowseQuery;
    reqIn: "query";
    res: UserBrowseResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "user.ChangePassword": {
    method: "PUT";
    path: "/v1/user/me/password";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: ChangePasswordRequest;
    reqIn: "json";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "user.Create": {
    method: "POST";
    path: "/v1/user";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: CreateUserRequest;
    reqIn: "json";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "user.Delete": {
    method: "DELETE";
    path: "/v1/user/me";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "user.ResetEmail": {
    method: "PATCH";
    path: "/v1/user/me/reset-email";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: ResetEmailRequest;
    reqIn: "json";
    res: ResetEmailResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "user.ResetPassword": {
    method: "POST";
    path: "/v1/user/password-reset";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: ResetPasswordRequest;
    reqIn: "json";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "user.SearchUser": {
    method: "GET";
    path: "/v1/user";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: UserSearchQuery;
    reqIn: "query";
    res: UserSearchResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "user.SwitchToBasicAuth": {
    method: "PUT";
    path: "/v1/user/me/basic-auth";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "user.UserLookup": {
    method: "GET";
    path: "/v1/user/lookup";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: UserLookupQuery;
    reqIn: "query";
    res: OtherUser;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "user.VerifyEmail": {
    method: "POST";
    path: "/v1/user/verify-email";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: VerifyEmailRequest;
    reqIn: "json";
    res: NewSessionResponse | null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: { status: 204, source: "backend/api/src/http/endpoints/user.rs:335,363" }, successBodyDiffers: null, excelFile: null };
  };
  "user.VerifyResetEmail": {
    method: "POST";
    path: "/v1/user/verify-reset-email";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: VerifyResetEmailRequest;
    reqIn: "json";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: { status: 200, bodyType: "ResetEmailResponse", source: "backend/api/src/http/endpoints/user.rs:816" }, excelFile: null };
  };
  "user.colors.Create": {
    method: "POST";
    path: "/v1/user/me/color";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: UserColorValueRequest;
    reqIn: "json";
    res: UserColorResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "user.colors.Delete": {
    method: "DELETE";
    path: "/v1/user/me/color/{i_32}";
    pathParts: readonly [{ name: "i_32", format: "decimal" }];
    pathParams: { i_32: number };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "user.colors.Get": {
    method: "GET";
    path: "/v1/user/me/color";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: null;
    reqIn: "none";
    res: UserColorResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "user.colors.Update": {
    method: "PATCH";
    path: "/v1/user/me/color/{i_32}";
    pathParts: readonly [{ name: "i_32", format: "decimal" }];
    pathParams: { i_32: number };
    req: UserColorValueRequest;
    reqIn: "json";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "user.fonts.Create": {
    method: "POST";
    path: "/v1/user/me/font";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: UserFontNameRequest;
    reqIn: "json";
    res: UserFontResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "user.fonts.Delete": {
    method: "DELETE";
    path: "/v1/user/me/font/{i_32}";
    pathParts: readonly [{ name: "i_32", format: "decimal" }];
    pathParams: { i_32: number };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "user.fonts.Get": {
    method: "GET";
    path: "/v1/user/me/font";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: null;
    reqIn: "none";
    res: UserFontResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "user.fonts.Update": {
    method: "PATCH";
    path: "/v1/user/me/font/{i_32}";
    pathParts: readonly [{ name: "i_32", format: "decimal" }];
    pathParams: { i_32: number };
    req: UserFontNameRequest;
    reqIn: "json";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "user.profile.Create": {
    method: "POST";
    path: "/v1/user/me/profile";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: CreateProfileRequest;
    reqIn: "json";
    res: NewSessionResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "user.profile.Get": {
    method: "GET";
    path: "/v1/user/me/profile";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: null;
    reqIn: "none";
    res: UserProfile;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "user.profile.Patch": {
    method: "PATCH";
    path: "/v1/user/me/profile";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: PatchProfileRequest;
    reqIn: "json";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "user.profile.PatchProfileAdminData": {
    method: "PATCH";
    path: "/v1/user/me/profile/{user_id}/admin-data";
    pathParts: readonly [{ name: "user_id", format: "uuid" }];
    pathParams: { user_id: UserId };
    req: PatchProfileAdminDataRequest;
    reqIn: "json";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "user.public_user.BrowseFollowers": {
    method: "GET";
    path: "/v1/user/{user_id}/public/follower/browse";
    pathParts: readonly [{ name: "user_id", format: "uuid" }];
    pathParams: { user_id: UserId };
    req: BrowsePublicUserFollowersQuery;
    reqIn: "query";
    res: BrowsePublicUserFollowersResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "user.public_user.BrowseFollowing": {
    method: "GET";
    path: "/v1/user/{user_id}/public/following/browse";
    pathParts: readonly [{ name: "user_id", format: "uuid" }];
    pathParams: { user_id: UserId };
    req: BrowsePublicUserFollowingsQuery;
    reqIn: "query";
    res: BrowsePublicUserFollowingResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "user.public_user.BrowsePublicUser": {
    method: "GET";
    path: "/v1/user/public/browse";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: PublicUserUserBrowseQuery;
    reqIn: "query";
    res: BrowsePublicUserResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "user.public_user.BrowseUserJigs": {
    method: "GET";
    path: "/v1/user/{user_id}/public/jig/browse";
    pathParts: readonly [{ name: "user_id", format: "uuid" }];
    pathParams: { user_id: UserId };
    req: BrowsePublicUserJigsQuery;
    reqIn: "query";
    res: JigBrowseResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "user.public_user.BrowseUserPlaylists": {
    method: "GET";
    path: "/v1/user/{user_id}/public/playlist/browse";
    pathParts: readonly [{ name: "user_id", format: "uuid" }];
    pathParams: { user_id: UserId };
    req: BrowsePublicUserPlaylistsQuery;
    reqIn: "query";
    res: PlaylistBrowseResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "user.public_user.BrowseUserResources": {
    method: "GET";
    path: "/v1/user/{user_id}/public/resource/browse";
    pathParts: readonly [{ name: "user_id", format: "uuid" }];
    pathParams: { user_id: UserId };
    req: BrowsePublicUserResourcesQuery;
    reqIn: "query";
    res: BrowsePublicUserResourcesResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "user.public_user.Follow": {
    method: "POST";
    path: "/v1/user/{user_id}/follow";
    pathParts: readonly [{ name: "user_id", format: "uuid" }];
    pathParams: { user_id: UserId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "user.public_user.Get": {
    method: "GET";
    path: "/v1/user/{user_id}/public";
    pathParts: readonly [{ name: "user_id", format: "uuid" }];
    pathParams: { user_id: UserId };
    req: null;
    reqIn: "none";
    res: PublicUser;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "user.public_user.SearchPublicUser": {
    method: "GET";
    path: "/v1/user/public";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: SearchPublicUserQuery;
    reqIn: "query";
    res: SearchPublicUserResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "user.public_user.Unfollow": {
    method: "DELETE";
    path: "/v1/user/{user_id}/unfollow";
    pathParts: readonly [{ name: "user_id", format: "uuid" }];
    pathParams: { user_id: UserId };
    req: null;
    reqIn: "none";
    res: null;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "visibility.AdminGet": {
    method: "GET";
    path: "/v1/admin/visibility";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: null;
    reqIn: "none";
    res: AdminVisibilityResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "visibility.AdminUpdate": {
    method: "PATCH";
    path: "/v1/admin/visibility";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: UpdateVisibilityRequest;
    reqIn: "json";
    res: AdminVisibilityResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "visibility.GetHidden": {
    method: "GET";
    path: "/v1/visibility";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: null;
    reqIn: "none";
    res: HiddenItems;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "word_puzzles.SuggestClues": {
    method: "POST";
    path: "/v1/word-puzzles/suggest-clues";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: SuggestCluesRequest;
    reqIn: "json";
    res: SuggestCluesResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
  "word_puzzles.SuggestWords": {
    method: "POST";
    path: "/v1/word-puzzles/suggest-words";
    pathParts: readonly [];
    pathParams: { [key: string]: never };
    req: SuggestWordsRequest;
    reqIn: "json";
    res: SuggestWordsResponse;
    err: EmptyError;
    flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null };
  };
};

export type EndpointKey = keyof Endpoints;

/** The runtime facts of `Endpoints` (everything except the payload types). */
export type EndpointMeta<K extends EndpointKey> = Pick<Endpoints[K], "method" | "path" | "pathParts" | "reqIn" | "flags">;

export const endpoints = {
  "account.CreateSchoolAccount": { method: "POST", path: "/v1/schools", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "account.DeleteSchoolAccount": { method: "DELETE", path: "/v1/schools/{school_id}", pathParts: [{ name: "school_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "account.GetIndividualAccount": { method: "GET", path: "/v1/user/me/account", pathParts: [], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "account.GetSchoolAccount": { method: "GET", path: "/v1/schools/{school_id}", pathParts: [{ name: "school_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "account.UpdateSchoolAccount": { method: "PUT", path: "/v1/schools/{school_id}", pathParts: [{ name: "school_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "additional_resource.Create": { method: "POST", path: "/v1/additional-resource/draft", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "additional_resource.Delete": { method: "DELETE", path: "/v1/additional-resource/{additional_resource_id}/draft", pathParts: [{ name: "additional_resource_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "additional_resource.GetDraft": { method: "GET", path: "/v1/additional-resource/{additional_resource_id}/draft", pathParts: [{ name: "additional_resource_id", format: "uuid" }], reqIn: "query", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "additional_resource.GetLive": { method: "GET", path: "/v1/additional-resource/{additional_resource_id}/live", pathParts: [{ name: "additional_resource_id", format: "uuid" }], reqIn: "query", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "additional_resource.Update": { method: "PATCH", path: "/v1/additional-resource/{additional_resource_id}", pathParts: [{ name: "additional_resource_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "admin.AdminJigExport": { method: "GET", path: "/v1/admin/export/jigs", pathParts: [], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: { source: "backend/api/src/http/endpoints/admin.rs:119,133" } } },
  "admin.AdminPlaylistExport": { method: "GET", path: "/v1/admin/export/playlists", pathParts: [], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: { source: "backend/api/src/http/endpoints/admin.rs:128,133" } } },
  "admin.AdminSendPasswordReset": { method: "POST", path: "/v1/admin/users/{user_id}/password-reset", pathParts: [{ name: "user_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "admin.AdminSwitchToBasicAuth": { method: "PUT", path: "/v1/admin/users/{user_id}/basic-auth", pathParts: [{ name: "user_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "admin.AdminUserExport": { method: "GET", path: "/v1/admin/export/users", pathParts: [], reqIn: "query", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: { source: "backend/api/src/http/endpoints/admin.rs:110,133" } } },
  "admin.CreateSchoolName": { method: "POST", path: "/v1/admin/school-names", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "admin.CreateUpdateSubscriptionPlans": { method: "POST", path: "/v1/plans", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "admin.DeleteUserAccount": { method: "DELETE", path: "/v1/admin/users/{user_id}/account", pathParts: [{ name: "user_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "admin.GetAdminSchoolAccount": { method: "GET", path: "/v1/admin/schools/{school_id}", pathParts: [{ name: "school_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "admin.GetImageGenerationSettings": { method: "GET", path: "/v1/admin/image-generation-settings", pathParts: [], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "admin.GetSchoolNames": { method: "GET", path: "/v1/admin/school-names", pathParts: [], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "admin.GetSearchSettings": { method: "GET", path: "/v1/admin/search-settings", pathParts: [], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "admin.Impersonate": { method: "POST", path: "/v1/admin/session/user/{user_id}", pathParts: [{ name: "user_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "admin.ImportSchoolNames": { method: "POST", path: "/v1/admin/import-school-names", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "admin.InviteUsers": { method: "POST", path: "/v1/admin/invite-users", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "admin.RemoveUserFromSchool": { method: "POST", path: "/v1/admin/schools/{school_id}/users", pathParts: [{ name: "school_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "admin.SearchSchools": { method: "GET", path: "/v1/admin/schools", pathParts: [], reqIn: "query", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "admin.SetAccountTierOverride": { method: "PATCH", path: "/v1/admin/users/{user_id}/tier-override", pathParts: [{ name: "user_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "admin.SetInternalSchoolName": { method: "PATCH", path: "/v1/admin/schools/{school_id}/school-name", pathParts: [{ name: "school_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "admin.UpdateImageGenerationSettings": { method: "PATCH", path: "/v1/admin/image-generation-settings", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "admin.UpdateSchoolName": { method: "PATCH", path: "/v1/admin/school-names/{school_name_id}", pathParts: [{ name: "school_name_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "admin.UpdateSearchSettings": { method: "PATCH", path: "/v1/admin/search-settings", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "admin.VerifySchool": { method: "PATCH", path: "/v1/admin/schools/verify", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "agent.CheckHtmlPackage": { method: "POST", path: "/v1/agent/html-package/{html_package_id}/check", pathParts: [{ name: "html_package_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "agent.CheckSource": { method: "POST", path: "/v1/agent/jig/{jig_id}/module/{module_id}/source/check", pathParts: [{ name: "jig_id", format: "uuid" }, { name: "module_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "agent.CreateHtmlPackage": { method: "POST", path: "/v1/agent/html-package", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "agent.CreateHtmlPackageFromText": { method: "POST", path: "/v1/agent/html-package/text", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "agent.CreateJig": { method: "POST", path: "/v1/agent/jig", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "agent.CreateModule": { method: "POST", path: "/v1/agent/jig/{jig_id}/module", pathParts: [{ name: "jig_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "agent.CreateSource": { method: "POST", path: "/v1/agent/jig/{jig_id}/module/{module_id}/source", pathParts: [{ name: "jig_id", format: "uuid" }, { name: "module_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "agent.CreateSourceFromText": { method: "POST", path: "/v1/agent/jig/{jig_id}/module/{module_id}/source/text", pathParts: [{ name: "jig_id", format: "uuid" }, { name: "module_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "agent.DeleteModule": { method: "DELETE", path: "/v1/agent/jig/{jig_id}/module/{module_id}", pathParts: [{ name: "jig_id", format: "uuid" }, { name: "module_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "agent.DownloadSource": { method: "GET", path: "/v1/agent/jig/{jig_id}/module/{module_id}/source/download", pathParts: [{ name: "jig_id", format: "uuid" }, { name: "module_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "agent.GenerateImage": { method: "POST", path: "/v1/agent/image/generate", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "agent.GetHtmlPackage": { method: "GET", path: "/v1/agent/html-package/{html_package_id}", pathParts: [{ name: "html_package_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "agent.GetJig": { method: "GET", path: "/v1/agent/jig/{jig_id}", pathParts: [{ name: "jig_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "agent.GetSource": { method: "GET", path: "/v1/agent/jig/{jig_id}/module/{module_id}/source", pathParts: [{ name: "jig_id", format: "uuid" }, { name: "module_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "agent.ListJigs": { method: "GET", path: "/v1/agent/jig", pathParts: [], reqIn: "query", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "agent.ListOwnImages": { method: "GET", path: "/v1/agent/image/own", pathParts: [], reqIn: "query", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "agent.ReadSourceFile": { method: "GET", path: "/v1/agent/jig/{jig_id}/module/{module_id}/source/file", pathParts: [{ name: "jig_id", format: "uuid" }, { name: "module_id", format: "uuid" }], reqIn: "query", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "agent.SearchImages": { method: "GET", path: "/v1/agent/image", pathParts: [], reqIn: "query", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "agent.StartAudioUpload": { method: "POST", path: "/v1/agent/audio/upload", pathParts: [], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "agent.StartImageUpload": { method: "POST", path: "/v1/agent/image/upload", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "agent.UpdateJig": { method: "PATCH", path: "/v1/agent/jig/{jig_id}", pathParts: [{ name: "jig_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "agent.UpdateModule": { method: "PATCH", path: "/v1/agent/jig/{jig_id}/module/{module_id}", pathParts: [{ name: "jig_id", format: "uuid" }, { name: "module_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "agent.UploadAudio": { method: "PUT", path: "/v1/agent/audio/upload", pathParts: [], reqIn: "query", flags: { rawBody: { source: "backend/api/src/http/endpoints/agent.rs:658" }, reqInQuery: { source: "backend/api/src/http/endpoints/agent.rs:662" }, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "agent.UploadImage": { method: "PUT", path: "/v1/agent/image/upload", pathParts: [], reqIn: "query", flags: { rawBody: { source: "backend/api/src/http/endpoints/agent.rs:553" }, reqInQuery: { source: "backend/api/src/http/endpoints/agent.rs:557" }, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "ai_creator.Advance": { method: "POST", path: "/v1/ai-creator/build/{ai_creator_job_id}/advance", pathParts: [{ name: "ai_creator_job_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "ai_creator.Approve": { method: "POST", path: "/v1/ai-creator/build/{ai_creator_job_id}/approve", pathParts: [{ name: "ai_creator_job_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "ai_creator.AssessReviewTheme": { method: "PUT", path: "/v1/jig/{jig_id}/assess-review/theme", pathParts: [{ name: "jig_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "ai_creator.AssessReviewUpdate": { method: "PATCH", path: "/v1/jig/{jig_id}/assess-review", pathParts: [{ name: "jig_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "ai_creator.Build": { method: "POST", path: "/v1/ai-creator/build", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "ai_creator.CancelBuild": { method: "DELETE", path: "/v1/ai-creator/build/{ai_creator_job_id}", pathParts: [{ name: "ai_creator_job_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "ai_creator.Chat": { method: "POST", path: "/v1/ai-creator/chat", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "ai_creator.GetBuildStatus": { method: "GET", path: "/v1/ai-creator/build/{ai_creator_job_id}", pathParts: [{ name: "ai_creator_job_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "ai_creator.QuestionBankGetDraft": { method: "GET", path: "/v1/jig/{jig_id}/question-bank/draft", pathParts: [{ name: "jig_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "ai_creator.QuestionBankGetLive": { method: "GET", path: "/v1/jig/{jig_id}/question-bank/live", pathParts: [{ name: "jig_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "ai_creator.QuestionBankUpdate": { method: "PUT", path: "/v1/jig/{jig_id}/question-bank", pathParts: [{ name: "jig_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "ai_creator.Regenerate": { method: "POST", path: "/v1/jig/{jig_id}/question-bank/regenerate", pathParts: [{ name: "jig_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "ai_creator.Shorten": { method: "POST", path: "/v1/jig/{jig_id}/question-bank/shorten", pathParts: [{ name: "jig_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "ai_creator.SourceFile": { method: "POST", path: "/v1/ai-creator/source/file", pathParts: [], reqIn: "none", flags: { rawBody: { source: "backend/api/src/http/endpoints/ai_creator.rs:130" }, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "ai_creator.SourceLink": { method: "POST", path: "/v1/ai-creator/source/link", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "ai_creator.Suggestions": { method: "GET", path: "/v1/ai-creator/suggestions", pathParts: [], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "animation.Create": { method: "POST", path: "/v1/animation", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "animation.Delete": { method: "DELETE", path: "/v1/animation/{animation_id}", pathParts: [{ name: "animation_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "animation.Get": { method: "GET", path: "/v1/animation/{animation_id}", pathParts: [{ name: "animation_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "animation.Upload": { method: "PUT", path: "/v1/animation/{animation_id}/raw", pathParts: [{ name: "animation_id", format: "uuid" }], reqIn: "none", flags: { rawBody: { source: "backend/api/src/http/endpoints/animation.rs:93" }, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "audio.user.Create": { method: "POST", path: "/v1/user/me/audio", pathParts: [], reqIn: "none", flags: { rawBody: { source: "backend/api/src/http/endpoints/audio.rs:42" }, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "audio.user.Delete": { method: "DELETE", path: "/v1/user/me/audio/{audio_id}", pathParts: [{ name: "audio_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "audio.user.Get": { method: "GET", path: "/v1/user/me/audio/{audio_id}", pathParts: [{ name: "audio_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "audio.user.List": { method: "GET", path: "/v1/user/me/audio", pathParts: [], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "audio.user.Upload": { method: "PUT", path: "/v1/user/me/audio/{audio_id}/raw", pathParts: [{ name: "audio_id", format: "uuid" }], reqIn: "none", flags: { rawBody: { source: "backend/api/src/http/endpoints/audio.rs:59" }, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "billing.AdminUpgradeSubscriptionPlan": { method: "POST", path: "/v1/admin/billing/subscription/upgrade", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "billing.CreateCustomerPortalLink": { method: "GET", path: "/v1/billing/customer-portal", pathParts: [], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "billing.CreateSetupIntent": { method: "POST", path: "/v1/billing/payment-method", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "billing.CreateSubscription": { method: "POST", path: "/v1/billing/subscribe", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "billing.UpdateSubscriptionCancellation": { method: "PATCH", path: "/v1/billing/subscription/cancel", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "billing.UpdateSubscriptionPaused": { method: "PATCH", path: "/v1/billing/subscription/pause", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "billing.UpgradeSubscriptionPlan": { method: "POST", path: "/v1/billing/subscription/upgrade", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "category.Create": { method: "POST", path: "/v1/category", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "category.Delete": { method: "DELETE", path: "/v1/category/{category_id}", pathParts: [{ name: "category_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "category.Get": { method: "GET", path: "/v1/category", pathParts: [], reqIn: "query", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "category.Update": { method: "PATCH", path: "/v1/category/{category_id}", pathParts: [{ name: "category_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "circle.Browse": { method: "GET", path: "/v1/circle/browse", pathParts: [], reqIn: "query", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "circle.BrowseMembers": { method: "GET", path: "/v1/circle/{circle_id}/members", pathParts: [{ name: "circle_id", format: "uuid" }], reqIn: "query", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "circle.Create": { method: "POST", path: "/v1/circle", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "circle.Delete": { method: "DELETE", path: "/v1/circle/{circle_id}", pathParts: [{ name: "circle_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "circle.Get": { method: "GET", path: "/v1/circle/{circle_id}", pathParts: [{ name: "circle_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "circle.JoinCircle": { method: "POST", path: "/v1/circle/{circle_id}/join", pathParts: [{ name: "circle_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "circle.LeaveCircle": { method: "DELETE", path: "/v1/circle/{circle_id}/leave", pathParts: [{ name: "circle_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "circle.RemoveMember": { method: "DELETE", path: "/v1/circle/{circle_id}/members/{user_id}", pathParts: [{ name: "circle_id", format: "uuid" }, { name: "user_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "circle.Search": { method: "GET", path: "/v1/circle", pathParts: [], reqIn: "query", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "circle.Update": { method: "PATCH", path: "/v1/circle/{circle_id}", pathParts: [{ name: "circle_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "class.AddFeedback": { method: "POST", path: "/v1/class/{class_id}/creations/{jig_id}/feedback", pathParts: [{ name: "class_id", format: "uuid" }, { name: "jig_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "class.AddStudents": { method: "POST", path: "/v1/class/{class_id}/student", pathParts: [{ name: "class_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "class.ApproveCreation": { method: "POST", path: "/v1/class/{class_id}/creations/{jig_id}/approve", pathParts: [{ name: "class_id", format: "uuid" }, { name: "jig_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "class.Archive": { method: "PUT", path: "/v1/class/{class_id}/archive", pathParts: [{ name: "class_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "class.Create": { method: "POST", path: "/v1/class", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "class.Delete": { method: "DELETE", path: "/v1/class/{class_id}", pathParts: [{ name: "class_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "class.DeleteCreation": { method: "DELETE", path: "/v1/class/{class_id}/creations/{jig_id}", pathParts: [{ name: "class_id", format: "uuid" }, { name: "jig_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "class.DeleteFeedback": { method: "DELETE", path: "/v1/class/{class_id}/creations/{jig_id}/feedback/{feedback_id}", pathParts: [{ name: "class_id", format: "uuid" }, { name: "jig_id", format: "uuid" }, { name: "feedback_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "class.DeleteStudent": { method: "DELETE", path: "/v1/class/{class_id}/student/{student_id}", pathParts: [{ name: "class_id", format: "uuid" }, { name: "student_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "class.Get": { method: "GET", path: "/v1/class/{class_id}", pathParts: [{ name: "class_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "class.Give": { method: "POST", path: "/v1/class/{class_id}/given", pathParts: [{ name: "class_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "class.List": { method: "GET", path: "/v1/class", pathParts: [], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "class.ListCreations": { method: "GET", path: "/v1/class/{class_id}/creations", pathParts: [{ name: "class_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "class.ListGiven": { method: "GET", path: "/v1/class/{class_id}/given", pathParts: [{ name: "class_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "class.NewGivenCode": { method: "POST", path: "/v1/class/{class_id}/given/{given_jig_id}/code", pathParts: [{ name: "class_id", format: "uuid" }, { name: "given_jig_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "class.NewPassword": { method: "PUT", path: "/v1/class/{class_id}/student/{student_id}/password", pathParts: [{ name: "class_id", format: "uuid" }, { name: "student_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "class.PlayCreation": { method: "POST", path: "/v1/class/{class_id}/creations/{jig_id}/play", pathParts: [{ name: "class_id", format: "uuid" }, { name: "jig_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "class.SetEarlyAccess": { method: "PUT", path: "/v1/admin/users/{user_id}/classmate", pathParts: [{ name: "user_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "class.StopSharing": { method: "POST", path: "/v1/class/{class_id}/creations/{jig_id}/stop-sharing", pathParts: [{ name: "class_id", format: "uuid" }, { name: "jig_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "class.TakeBack": { method: "DELETE", path: "/v1/class/{class_id}/given/{given_jig_id}", pathParts: [{ name: "class_id", format: "uuid" }, { name: "given_jig_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "class.Update": { method: "PATCH", path: "/v1/class/{class_id}", pathParts: [{ name: "class_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "class.UpdateGiven": { method: "PATCH", path: "/v1/class/{class_id}/given/{given_jig_id}", pathParts: [{ name: "class_id", format: "uuid" }, { name: "given_jig_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "class.UpdateStudent": { method: "PATCH", path: "/v1/class/{class_id}/student/{student_id}", pathParts: [{ name: "class_id", format: "uuid" }, { name: "student_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "connected_app.Approve": { method: "POST", path: "/v1/connected-app/approve", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "connected_app.Delete": { method: "DELETE", path: "/v1/connected-app/{connected_app_id}", pathParts: [{ name: "connected_app_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "connected_app.List": { method: "GET", path: "/v1/connected-app", pathParts: [], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "connected_app.Request": { method: "POST", path: "/v1/connected-app/request", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "course.Browse": { method: "GET", path: "/v1/course/browse", pathParts: [], reqIn: "query", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "course.Clone": { method: "POST", path: "/v1/course/{course_id}/clone", pathParts: [{ name: "course_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "course.CourseAdminDataUpdate": { method: "PATCH", path: "/v1/course/{course_id}/admin", pathParts: [{ name: "course_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "course.Create": { method: "POST", path: "/v1/course", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "course.Delete": { method: "DELETE", path: "/v1/course/{course_id}", pathParts: [{ name: "course_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "course.GetDraft": { method: "GET", path: "/v1/course/{course_id}/draft", pathParts: [{ name: "course_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "course.GetLive": { method: "GET", path: "/v1/course/{course_id}/live", pathParts: [{ name: "course_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "course.Play": { method: "PUT", path: "/v1/course/{course_id}/play", pathParts: [{ name: "course_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "course.Publish": { method: "PUT", path: "/v1/course/{course_id}/draft/publish", pathParts: [{ name: "course_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "course.Search": { method: "GET", path: "/v1/course", pathParts: [], reqIn: "query", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "course.ShareUrl": { method: "POST", path: "/v1/course/{course_id}/share-url", pathParts: [{ name: "course_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "course.UpdateDraftData": { method: "PATCH", path: "/v1/course/{course_id}", pathParts: [{ name: "course_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "course.unit.Create": { method: "POST", path: "/v1/course/{course_id}/unit", pathParts: [{ name: "course_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "course.unit.Delete": { method: "DELETE", path: "/v1/course/{course_id}/unit/{course_unit_id}/draft", pathParts: [{ name: "course_id", format: "uuid" }, { name: "course_unit_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "course.unit.GetDraft": { method: "GET", path: "/v1/course/{course_id}/unit/{course_unit_id}/draft", pathParts: [{ name: "course_id", format: "uuid" }, { name: "course_unit_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "course.unit.GetLive": { method: "GET", path: "/v1/course/{course_id}/unit/{course_unit_id}/live", pathParts: [{ name: "course_id", format: "uuid" }, { name: "course_unit_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "course.unit.Update": { method: "PATCH", path: "/v1/course/{course_id}/unit/{course_unit_id}", pathParts: [{ name: "course_id", format: "uuid" }, { name: "course_unit_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "html_package.AdminList": { method: "GET", path: "/v1/admin/html-package", pathParts: [], reqIn: "query", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "html_package.AdminRecheck": { method: "POST", path: "/v1/admin/html-package/{html_package_id}/recheck", pathParts: [{ name: "html_package_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "html_package.AdminUpdate": { method: "PATCH", path: "/v1/admin/html-package/{html_package_id}", pathParts: [{ name: "html_package_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "html_package.Check": { method: "POST", path: "/v1/html-package/{html_package_id}/check", pathParts: [{ name: "html_package_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "html_package.CheckSource": { method: "POST", path: "/v1/jig/{jig_id}/module/{module_id}/source/check", pathParts: [{ name: "jig_id", format: "uuid" }, { name: "module_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "html_package.CopySource": { method: "POST", path: "/v1/jig/{jig_id}/module/{module_id}/source/copy", pathParts: [{ name: "jig_id", format: "uuid" }, { name: "module_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "html_package.Create": { method: "POST", path: "/v1/html-package", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "html_package.CreateSource": { method: "POST", path: "/v1/jig/{jig_id}/module/{module_id}/source", pathParts: [{ name: "jig_id", format: "uuid" }, { name: "module_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "html_package.DeleteSource": { method: "DELETE", path: "/v1/jig/{jig_id}/module/{module_id}/source", pathParts: [{ name: "jig_id", format: "uuid" }, { name: "module_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "html_package.DownloadSource": { method: "GET", path: "/v1/jig/{jig_id}/module/{module_id}/source/download", pathParts: [{ name: "jig_id", format: "uuid" }, { name: "module_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "html_package.Get": { method: "GET", path: "/v1/html-package/{html_package_id}", pathParts: [{ name: "html_package_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "html_package.GetLimits": { method: "GET", path: "/v1/admin/html-package-limits", pathParts: [], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "html_package.GetPrompt": { method: "GET", path: "/v1/admin/html-package-prompt", pathParts: [], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "html_package.GetSource": { method: "GET", path: "/v1/jig/{jig_id}/module/{module_id}/source", pathParts: [{ name: "jig_id", format: "uuid" }, { name: "module_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "html_package.UpdatePrompt": { method: "PUT", path: "/v1/admin/html-package-prompt", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "image.Browse": { method: "GET", path: "/v1/image/browse", pathParts: [], reqIn: "query", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "image.Create": { method: "POST", path: "/v1/image", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "image.Delete": { method: "DELETE", path: "/v1/image/{image_id}", pathParts: [{ name: "image_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "image.Get": { method: "GET", path: "/v1/image/{image_id}", pathParts: [{ name: "image_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "image.PutImageUsage": { method: "PATCH", path: "/v1/image/{image_id}/use", pathParts: [{ name: "image_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "image.Search": { method: "GET", path: "/v1/image", pathParts: [], reqIn: "query", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "image.UpdateMetadata": { method: "PATCH", path: "/v1/image/{image_id}", pathParts: [{ name: "image_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "image.Upload": { method: "PUT", path: "/v1/image/{image_id}/raw", pathParts: [{ name: "image_id", format: "uuid" }], reqIn: "none", flags: { rawBody: { source: "backend/api/src/http/endpoints/image.rs:71" }, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "image.ai_edit.CancelRun": { method: "POST", path: "/v1/image/{image_id}/ai-edit/session/{image_ai_session_id}/run/{image_ai_run_id}/cancel", pathParts: [{ name: "image_id", format: "uuid" }, { name: "image_ai_session_id", format: "uuid" }, { name: "image_ai_run_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "image.ai_edit.CreateSession": { method: "POST", path: "/v1/image/{image_id}/ai-edit/session", pathParts: [{ name: "image_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "image.ai_edit.DeleteSession": { method: "DELETE", path: "/v1/image/{image_id}/ai-edit/session/{image_ai_session_id}", pathParts: [{ name: "image_id", format: "uuid" }, { name: "image_ai_session_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "image.ai_edit.DeleteVariation": { method: "DELETE", path: "/v1/image/{image_id}/ai-edit/session/{image_ai_session_id}/variation/{image_ai_variation_id}", pathParts: [{ name: "image_id", format: "uuid" }, { name: "image_ai_session_id", format: "uuid" }, { name: "image_ai_variation_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "image.ai_edit.GetRun": { method: "GET", path: "/v1/image/{image_id}/ai-edit/session/{image_ai_session_id}/run/{image_ai_run_id}", pathParts: [{ name: "image_id", format: "uuid" }, { name: "image_ai_session_id", format: "uuid" }, { name: "image_ai_run_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "image.ai_edit.GetSession": { method: "GET", path: "/v1/image/{image_id}/ai-edit/session/{image_ai_session_id}", pathParts: [{ name: "image_id", format: "uuid" }, { name: "image_ai_session_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "image.ai_edit.ListSessions": { method: "GET", path: "/v1/image/ai-edit/sessions", pathParts: [], reqIn: "query", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "image.ai_edit.Save": { method: "POST", path: "/v1/image/{image_id}/ai-edit/session/{image_ai_session_id}/save", pathParts: [{ name: "image_id", format: "uuid" }, { name: "image_ai_session_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "image.ai_edit.SendMessage": { method: "POST", path: "/v1/image/{image_id}/ai-edit/session/{image_ai_session_id}/message", pathParts: [{ name: "image_id", format: "uuid" }, { name: "image_ai_session_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "image.ai_edit.SetCurrent": { method: "PATCH", path: "/v1/image/{image_id}/ai-edit/session/{image_ai_session_id}/current", pathParts: [{ name: "image_id", format: "uuid" }, { name: "image_ai_session_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "image.generate.Generate": { method: "POST", path: "/v1/user/me/image-generation", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "image.generate.ListGenerated": { method: "GET", path: "/v1/user/me/image-generation", pathParts: [], reqIn: "query", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "image.generate.Use": { method: "POST", path: "/v1/user/me/image-generation/{image_generation_id}/use", pathParts: [{ name: "image_generation_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "image.recent.Delete": { method: "DELETE", path: "/v1/user/me/recent/image/{uuid}", pathParts: [{ name: "uuid", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "image.recent.List": { method: "GET", path: "/v1/user/me/recent/image", pathParts: [], reqIn: "query", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "image.recent.Put": { method: "PUT", path: "/v1/user/me/recent/image", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "image.tag.Create": { method: "POST", path: "/v1/image/tag/{i_16}", pathParts: [{ name: "i_16", format: "decimal" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "image.tag.Delete": { method: "DELETE", path: "/v1/image/tag/{i_16}", pathParts: [{ name: "i_16", format: "decimal" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "image.tag.List": { method: "GET", path: "/v1/image/tag/all", pathParts: [], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "image.tag.Update": { method: "PATCH", path: "/v1/image/tag/{i_16}", pathParts: [{ name: "i_16", format: "decimal" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "image.user.Create": { method: "POST", path: "/v1/user/me/image", pathParts: [], reqIn: "query", flags: { rawBody: { source: "backend/api/src/http/endpoints/image/user.rs:25" }, reqInQuery: { source: "backend/api/src/http/endpoints/image/user.rs:29" }, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "image.user.Delete": { method: "DELETE", path: "/v1/user/me/image/{image_id}", pathParts: [{ name: "image_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "image.user.Get": { method: "GET", path: "/v1/user/me/image/{image_id}", pathParts: [{ name: "image_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "image.user.List": { method: "GET", path: "/v1/user/me/image", pathParts: [], reqIn: "query", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "image.user.Upload": { method: "PUT", path: "/v1/user/me/image/{image_id}/raw", pathParts: [{ name: "image_id", format: "uuid" }], reqIn: "none", flags: { rawBody: { source: "backend/api/src/http/endpoints/image/user.rs:46" }, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "image.user.Uses": { method: "GET", path: "/v1/user/me/image/{image_id}/uses", pathParts: [{ name: "image_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "jig.Browse": { method: "GET", path: "/v1/jig/browse", pathParts: [], reqIn: "query", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "jig.Clone": { method: "POST", path: "/v1/jig/{jig_id}/clone", pathParts: [{ name: "jig_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "jig.Count": { method: "GET", path: "/v1/jig/count", pathParts: [], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "jig.Create": { method: "POST", path: "/v1/jig", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "jig.Delete": { method: "DELETE", path: "/v1/jig/{jig_id}", pathParts: [{ name: "jig_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "jig.Featured": { method: "GET", path: "/v1/jig/featured", pathParts: [], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "jig.FeaturedUpdate": { method: "PUT", path: "/v1/jig/featured", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "jig.GetDraft": { method: "GET", path: "/v1/jig/{jig_id}/draft", pathParts: [{ name: "jig_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "jig.GetJigPlaylists": { method: "GET", path: "/v1/jig/{jig_id}/playlists", pathParts: [{ name: "jig_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "jig.GetLive": { method: "GET", path: "/v1/jig/{jig_id}/live", pathParts: [{ name: "jig_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "jig.JigAdminDataUpdate": { method: "PATCH", path: "/v1/jig/{jig_id}/admin", pathParts: [{ name: "jig_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "jig.JigAdminTransfer": { method: "POST", path: "/v1/jig/admin/transfer", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "jig.Like": { method: "PUT", path: "/v1/jig/{jig_id}/like", pathParts: [{ name: "jig_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "jig.Liked": { method: "GET", path: "/v1/jig/{jig_id}/like", pathParts: [{ name: "jig_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "jig.ListLiked": { method: "GET", path: "/v1/jig/likes", pathParts: [], reqIn: "query", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "jig.ListPlayed": { method: "GET", path: "/v1/jig/played", pathParts: [], reqIn: "query", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "jig.Play": { method: "PUT", path: "/v1/jig/{jig_id}/play", pathParts: [{ name: "jig_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "jig.Publish": { method: "PUT", path: "/v1/jig/{jig_id}/draft/publish", pathParts: [{ name: "jig_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "jig.RemoveResource": { method: "DELETE", path: "/v1/jig/{jig_id}/resources", pathParts: [{ name: "jig_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "jig.Search": { method: "GET", path: "/v1/jig", pathParts: [], reqIn: "query", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "jig.ShareUrl": { method: "POST", path: "/v1/jig/{jig_id}/share-url", pathParts: [{ name: "jig_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "jig.Trending": { method: "GET", path: "/v1/jig/trending", pathParts: [], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "jig.Unlike": { method: "DELETE", path: "/v1/jig/{jig_id}/unlike", pathParts: [{ name: "jig_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "jig.UpdateDraftData": { method: "PATCH", path: "/v1/jig/{jig_id}", pathParts: [{ name: "jig_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "jig.UserPlay": { method: "PUT", path: "/v1/jig/{jig_id}/user-play", pathParts: [{ name: "jig_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "jig.codes.Create": { method: "POST", path: "/v1/jig/codes", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: { status: 201, bodyType: "JigCodeResponse", source: "backend/api/src/http/endpoints/jig/codes.rs:28" }, excelFile: null } },
  "jig.codes.GetJigCode": { method: "GET", path: "/v1/jig/codes/{jig_code}", pathParts: [{ name: "jig_code", format: "decimal" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "jig.codes.JigCodeList": { method: "GET", path: "/v1/jig/codes", pathParts: [], reqIn: "query", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "jig.codes.JigCodeSessions": { method: "GET", path: "/v1/jig/codes/{jig_code}/sessions", pathParts: [{ name: "jig_code", format: "decimal" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "jig.codes.JigsWithCodes": { method: "GET", path: "/v1/jig/codes/jig-codes", pathParts: [], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "jig.codes.Update": { method: "PATCH", path: "/v1/jig/codes/{jig_code}", pathParts: [{ name: "jig_code", format: "decimal" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "jig.codes.instance.Complete": { method: "POST", path: "/v1/jig/codes/instance/complete", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "jig.codes.instance.Create": { method: "POST", path: "/v1/jig/codes/instance", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "jig.curation.CreateComment": { method: "POST", path: "/v1/jig/{jig_id}/curation/comment", pathParts: [{ name: "jig_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "jig.curation.GetComment": { method: "GET", path: "/v1/jig/{jig_id}/curation/comment/{comment_id}", pathParts: [{ name: "jig_id", format: "uuid" }, { name: "comment_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "jig.curation.GetCuration": { method: "GET", path: "/v1/jig/{jig_id}/curation", pathParts: [{ name: "jig_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "jig.curation.UpdateCuration": { method: "PATCH", path: "/v1/jig/{jig_id}/curation", pathParts: [{ name: "jig_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "jig.report.Create": { method: "POST", path: "/v1/jig/{jig_id}/report", pathParts: [{ name: "jig_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "jig.report.Get": { method: "GET", path: "/v1/jig/{jig_id}/report/{report_id}", pathParts: [{ name: "jig_id", format: "uuid" }, { name: "report_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "limits.AdminGet": { method: "GET", path: "/v1/admin/limits", pathParts: [], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "limits.AdminUpdate": { method: "PATCH", path: "/v1/admin/limits", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "limits.Get": { method: "GET", path: "/v1/limits", pathParts: [], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "locale.bundle.List": { method: "GET", path: "/v1/locale/bundle", pathParts: [], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "locale.entry.Create": { method: "POST", path: "/v1/locale/entry", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "locale.entry.Delete": { method: "DELETE", path: "/v1/locale/entry/{u_32}", pathParts: [{ name: "u_32", format: "decimal" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "locale.entry.Get": { method: "GET", path: "/v1/locale/entry/{u_32}", pathParts: [{ name: "u_32", format: "decimal" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "locale.entry.List": { method: "GET", path: "/v1/locale/entry", pathParts: [], reqIn: "query", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "locale.entry.Update": { method: "PATCH", path: "/v1/locale/entry/{u_32}", pathParts: [{ name: "u_32", format: "decimal" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "locale.item_kind.List": { method: "GET", path: "/v1/locale/item-kind", pathParts: [], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "media.Create": { method: "POST", path: "/v1/media/image/url", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "media.DeleteId": { method: "DELETE", path: "/v1/media/id/{uuid}", pathParts: [{ name: "uuid", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "media.DeleteUrl": { method: "DELETE", path: "/v1/media/url/{url}", pathParts: [{ name: "url", format: "unimplemented" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "media.GetId": { method: "GET", path: "/v1/media/id/{uuid}", pathParts: [{ name: "uuid", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "media.GetUrl": { method: "GET", path: "/v1/media/url/{url}", pathParts: [{ name: "url", format: "unimplemented" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "meta.Get": { method: "GET", path: "/v1/metadata", pathParts: [], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "module.Create": { method: "POST", path: "/v1/module/draft", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "module.Delete": { method: "DELETE", path: "/v1/module/draft/{module_id}", pathParts: [{ name: "module_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "module.GetDraft": { method: "GET", path: "/v1/{asset_type}/module/draft/{module_id}", pathParts: [{ name: "asset_type", format: "serde-string" }, { name: "module_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "module.GetLive": { method: "GET", path: "/v1/{asset_type}/module/live/{module_id}", pathParts: [{ name: "asset_type", format: "serde-string" }, { name: "module_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "module.Update": { method: "PATCH", path: "/v1/module/draft/{module_id}", pathParts: [{ name: "module_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "pdf.user.Create": { method: "POST", path: "/v1/user/me/pdf", pathParts: [], reqIn: "none", flags: { rawBody: { source: "backend/api/src/http/endpoints/pdf.rs:42" }, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "pdf.user.Delete": { method: "DELETE", path: "/v1/user/me/pdf/{pdf_id}", pathParts: [{ name: "pdf_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "pdf.user.Get": { method: "GET", path: "/v1/user/me/pdf/{pdf_id}", pathParts: [{ name: "pdf_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "pdf.user.List": { method: "GET", path: "/v1/user/me/pdf", pathParts: [], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "pdf.user.Upload": { method: "PUT", path: "/v1/user/me/pdf/{pdf_id}/raw", pathParts: [{ name: "pdf_id", format: "uuid" }], reqIn: "none", flags: { rawBody: { source: "backend/api/src/http/endpoints/pdf.rs:59" }, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "playlist.Browse": { method: "GET", path: "/v1/playlist/browse", pathParts: [], reqIn: "query", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "playlist.Clone": { method: "POST", path: "/v1/playlist/{playlist_id}/clone", pathParts: [{ name: "playlist_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "playlist.Create": { method: "POST", path: "/v1/playlist", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "playlist.Delete": { method: "DELETE", path: "/v1/playlist/{playlist_id}", pathParts: [{ name: "playlist_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "playlist.Featured": { method: "GET", path: "/v1/playlist/featured", pathParts: [], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "playlist.FeaturedUpdate": { method: "PUT", path: "/v1/playlist/featured", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "playlist.GetDraft": { method: "GET", path: "/v1/playlist/{playlist_id}/draft", pathParts: [{ name: "playlist_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "playlist.GetLive": { method: "GET", path: "/v1/playlist/{playlist_id}/live", pathParts: [{ name: "playlist_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "playlist.Like": { method: "PUT", path: "/v1/playlist/{playlist_id}/like", pathParts: [{ name: "playlist_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "playlist.Liked": { method: "GET", path: "/v1/playlist/{playlist_id}/like", pathParts: [{ name: "playlist_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "playlist.ListLiked": { method: "GET", path: "/v1/playlist/likes", pathParts: [], reqIn: "query", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "playlist.PlaylistAdminDataUpdate": { method: "PATCH", path: "/v1/playlist/{playlist_id}/admin", pathParts: [{ name: "playlist_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "playlist.Publish": { method: "PUT", path: "/v1/playlist/{playlist_id}/draft/publish", pathParts: [{ name: "playlist_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "playlist.Search": { method: "GET", path: "/v1/playlist", pathParts: [], reqIn: "query", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "playlist.ShareUrl": { method: "POST", path: "/v1/playlist/{playlist_id}/share-url", pathParts: [{ name: "playlist_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "playlist.Unlike": { method: "DELETE", path: "/v1/playlist/{playlist_id}/unlike", pathParts: [{ name: "playlist_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "playlist.UpdateDraftData": { method: "PATCH", path: "/v1/playlist/{playlist_id}", pathParts: [{ name: "playlist_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "playlist.View": { method: "PUT", path: "/v1/playlist/{playlist_id}/view", pathParts: [{ name: "playlist_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "resource.Browse": { method: "GET", path: "/v1/resource/browse", pathParts: [], reqIn: "query", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "resource.Clone": { method: "POST", path: "/v1/resource/{resource_id}/clone", pathParts: [{ name: "resource_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "resource.Count": { method: "GET", path: "/v1/resource/count", pathParts: [], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "resource.Create": { method: "POST", path: "/v1/resource", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "resource.Delete": { method: "DELETE", path: "/v1/resource/{resource_id}", pathParts: [{ name: "resource_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "resource.GetDraft": { method: "GET", path: "/v1/resource/{resource_id}/draft", pathParts: [{ name: "resource_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "resource.GetLive": { method: "GET", path: "/v1/resource/{resource_id}/live", pathParts: [{ name: "resource_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "resource.Like": { method: "PUT", path: "/v1/resource/{resource_id}/like", pathParts: [{ name: "resource_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "resource.Liked": { method: "GET", path: "/v1/resource/{resource_id}/like", pathParts: [{ name: "resource_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "resource.ListLiked": { method: "GET", path: "/v1/resource/likes", pathParts: [], reqIn: "query", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "resource.Publish": { method: "PUT", path: "/v1/resource/{resource_id}/draft/publish", pathParts: [{ name: "resource_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "resource.ResourceAdminDataUpdate": { method: "PATCH", path: "/v1/resource/{resource_id}/admin", pathParts: [{ name: "resource_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "resource.Search": { method: "GET", path: "/v1/resource", pathParts: [], reqIn: "query", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "resource.Unlike": { method: "DELETE", path: "/v1/resource/{resource_id}/unlike", pathParts: [{ name: "resource_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "resource.UpdateDraftData": { method: "PATCH", path: "/v1/resource/{resource_id}", pathParts: [{ name: "resource_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "resource.View": { method: "PUT", path: "/v1/resource/{resource_id}/view", pathParts: [{ name: "resource_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "resource.curation.CreateComment": { method: "POST", path: "/v1/resource/{resource_id}/curation/comment", pathParts: [{ name: "resource_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "resource.curation.GetComment": { method: "GET", path: "/v1/resource/{resource_id}/curation/comment/{comment_id}", pathParts: [{ name: "resource_id", format: "uuid" }, { name: "comment_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "resource.curation.GetCuration": { method: "GET", path: "/v1/resource/{resource_id}/curation", pathParts: [{ name: "resource_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "resource.curation.UpdateCuration": { method: "PATCH", path: "/v1/resource/{resource_id}/curation", pathParts: [{ name: "resource_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "resource.report.Create": { method: "POST", path: "/v1/resource/{resource_id}/report", pathParts: [{ name: "resource_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "resource.report.Get": { method: "GET", path: "/v1/resource/{resource_id}/report/{report_id}", pathParts: [{ name: "resource_id", format: "uuid" }, { name: "report_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "say_it.Listen": { method: "POST", path: "/v1/say-it/listen", pathParts: [], reqIn: "none", flags: { rawBody: { source: "backend/api/src/http/endpoints/say_it.rs:128" }, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "say_it.SuggestSayings": { method: "POST", path: "/v1/say-it/suggest", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "search.CreateKey": { method: "POST", path: "/v1/search/key", pathParts: [], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "search.WebImageSearch": { method: "GET", path: "/v1/search/web/image", pathParts: [], reqIn: "query", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "session.Create": { method: "POST", path: "/v1/session", pathParts: [], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "session.CreateOAuth": { method: "POST", path: "/v1/session/oauth", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "session.Delete": { method: "DELETE", path: "/v1/session", pathParts: [], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "session.GetOAuthUrl": { method: "GET", path: "/v1/session/oauth/url/{get_o_auth_url_service_kind}/{o_auth_url_kind}", pathParts: [{ name: "get_o_auth_url_service_kind", format: "serde-string" }, { name: "o_auth_url_kind", format: "serde-string" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "student.AdminPlayJig": { method: "POST", path: "/v1/admin/student-jigs/{jig_id}/play", pathParts: [{ name: "jig_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "student.CardSignIn": { method: "POST", path: "/v1/kids/session/card", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "student.CreateJig": { method: "POST", path: "/v1/kids/jigs", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "student.DeleteJig": { method: "DELETE", path: "/v1/kids/jigs/{jig_id}", pathParts: [{ name: "jig_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "student.EntryCode": { method: "POST", path: "/v1/kids/code", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "student.GetJig": { method: "GET", path: "/v1/kids/jigs/{jig_id}", pathParts: [{ name: "jig_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "student.LibraryPictures": { method: "GET", path: "/v1/kids/pictures/library", pathParts: [], reqIn: "query", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "student.ListGiven": { method: "GET", path: "/v1/kids/given", pathParts: [], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "student.ListJigs": { method: "GET", path: "/v1/kids/jigs", pathParts: [], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "student.Me": { method: "GET", path: "/v1/kids/session", pathParts: [], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "student.OpenFamilyLink": { method: "POST", path: "/v1/family", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "student.PlayGiven": { method: "POST", path: "/v1/kids/given/{given_jig_id}/play", pathParts: [{ name: "given_jig_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "student.PlayJig": { method: "POST", path: "/v1/kids/jigs/{jig_id}/play", pathParts: [{ name: "jig_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "student.SaveJig": { method: "PUT", path: "/v1/kids/jigs/{jig_id}", pathParts: [{ name: "jig_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "student.SignIn": { method: "POST", path: "/v1/kids/session", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "student.SignOut": { method: "DELETE", path: "/v1/kids/session", pathParts: [], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "student.SubmitJig": { method: "POST", path: "/v1/kids/jigs/{jig_id}/submit", pathParts: [{ name: "jig_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "student.UploadPicture": { method: "POST", path: "/v1/kids/pictures", pathParts: [], reqIn: "none", flags: { rawBody: { source: "backend/api/src/http/endpoints/student_picture.rs:67" }, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "student.UploadRecording": { method: "POST", path: "/v1/kids/recordings", pathParts: [], reqIn: "none", flags: { rawBody: { source: "backend/api/src/http/endpoints/student_picture.rs:103" }, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "tracing_alphabet.Create": { method: "POST", path: "/v1/tracing-alphabet", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "tracing_alphabet.Delete": { method: "DELETE", path: "/v1/tracing-alphabet/{tracing_alphabet_id}", pathParts: [{ name: "tracing_alphabet_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "tracing_alphabet.Get": { method: "GET", path: "/v1/tracing-alphabet/{tracing_alphabet_id}", pathParts: [{ name: "tracing_alphabet_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "tracing_alphabet.Hide": { method: "POST", path: "/v1/tracing-alphabet/{tracing_alphabet_id}/hide", pathParts: [{ name: "tracing_alphabet_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "tracing_alphabet.List": { method: "GET", path: "/v1/tracing-alphabet", pathParts: [], reqIn: "query", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "tracing_alphabet.Unhide": { method: "POST", path: "/v1/tracing-alphabet/{tracing_alphabet_id}/unhide", pathParts: [{ name: "tracing_alphabet_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "tracing_alphabet.Update": { method: "PATCH", path: "/v1/tracing-alphabet/{tracing_alphabet_id}", pathParts: [{ name: "tracing_alphabet_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "tracing_alphabet.UpdateGlyph": { method: "PUT", path: "/v1/tracing-alphabet/{tracing_alphabet_id}/glyph/{u_16}", pathParts: [{ name: "tracing_alphabet_id", format: "uuid" }, { name: "u_16", format: "decimal" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "user.Browse": { method: "GET", path: "/v1/user/browse", pathParts: [], reqIn: "query", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "user.ChangePassword": { method: "PUT", path: "/v1/user/me/password", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "user.Create": { method: "POST", path: "/v1/user", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "user.Delete": { method: "DELETE", path: "/v1/user/me", pathParts: [], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "user.ResetEmail": { method: "PATCH", path: "/v1/user/me/reset-email", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "user.ResetPassword": { method: "POST", path: "/v1/user/password-reset", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "user.SearchUser": { method: "GET", path: "/v1/user", pathParts: [], reqIn: "query", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "user.SwitchToBasicAuth": { method: "PUT", path: "/v1/user/me/basic-auth", pathParts: [], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "user.UserLookup": { method: "GET", path: "/v1/user/lookup", pathParts: [], reqIn: "query", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "user.VerifyEmail": { method: "POST", path: "/v1/user/verify-email", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: { status: 204, source: "backend/api/src/http/endpoints/user.rs:335,363" }, successBodyDiffers: null, excelFile: null } },
  "user.VerifyResetEmail": { method: "POST", path: "/v1/user/verify-reset-email", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: { status: 200, bodyType: "ResetEmailResponse", source: "backend/api/src/http/endpoints/user.rs:816" }, excelFile: null } },
  "user.colors.Create": { method: "POST", path: "/v1/user/me/color", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "user.colors.Delete": { method: "DELETE", path: "/v1/user/me/color/{i_32}", pathParts: [{ name: "i_32", format: "decimal" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "user.colors.Get": { method: "GET", path: "/v1/user/me/color", pathParts: [], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "user.colors.Update": { method: "PATCH", path: "/v1/user/me/color/{i_32}", pathParts: [{ name: "i_32", format: "decimal" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "user.fonts.Create": { method: "POST", path: "/v1/user/me/font", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "user.fonts.Delete": { method: "DELETE", path: "/v1/user/me/font/{i_32}", pathParts: [{ name: "i_32", format: "decimal" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "user.fonts.Get": { method: "GET", path: "/v1/user/me/font", pathParts: [], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "user.fonts.Update": { method: "PATCH", path: "/v1/user/me/font/{i_32}", pathParts: [{ name: "i_32", format: "decimal" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "user.profile.Create": { method: "POST", path: "/v1/user/me/profile", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "user.profile.Get": { method: "GET", path: "/v1/user/me/profile", pathParts: [], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "user.profile.Patch": { method: "PATCH", path: "/v1/user/me/profile", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "user.profile.PatchProfileAdminData": { method: "PATCH", path: "/v1/user/me/profile/{user_id}/admin-data", pathParts: [{ name: "user_id", format: "uuid" }], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "user.public_user.BrowseFollowers": { method: "GET", path: "/v1/user/{user_id}/public/follower/browse", pathParts: [{ name: "user_id", format: "uuid" }], reqIn: "query", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "user.public_user.BrowseFollowing": { method: "GET", path: "/v1/user/{user_id}/public/following/browse", pathParts: [{ name: "user_id", format: "uuid" }], reqIn: "query", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "user.public_user.BrowsePublicUser": { method: "GET", path: "/v1/user/public/browse", pathParts: [], reqIn: "query", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "user.public_user.BrowseUserJigs": { method: "GET", path: "/v1/user/{user_id}/public/jig/browse", pathParts: [{ name: "user_id", format: "uuid" }], reqIn: "query", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "user.public_user.BrowseUserPlaylists": { method: "GET", path: "/v1/user/{user_id}/public/playlist/browse", pathParts: [{ name: "user_id", format: "uuid" }], reqIn: "query", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "user.public_user.BrowseUserResources": { method: "GET", path: "/v1/user/{user_id}/public/resource/browse", pathParts: [{ name: "user_id", format: "uuid" }], reqIn: "query", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "user.public_user.Follow": { method: "POST", path: "/v1/user/{user_id}/follow", pathParts: [{ name: "user_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "user.public_user.Get": { method: "GET", path: "/v1/user/{user_id}/public", pathParts: [{ name: "user_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "user.public_user.SearchPublicUser": { method: "GET", path: "/v1/user/public", pathParts: [], reqIn: "query", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "user.public_user.Unfollow": { method: "DELETE", path: "/v1/user/{user_id}/unfollow", pathParts: [{ name: "user_id", format: "uuid" }], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "visibility.AdminGet": { method: "GET", path: "/v1/admin/visibility", pathParts: [], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "visibility.AdminUpdate": { method: "PATCH", path: "/v1/admin/visibility", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "visibility.GetHidden": { method: "GET", path: "/v1/visibility", pathParts: [], reqIn: "none", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "word_puzzles.SuggestClues": { method: "POST", path: "/v1/word-puzzles/suggest-clues", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
  "word_puzzles.SuggestWords": { method: "POST", path: "/v1/word-puzzles/suggest-words", pathParts: [], reqIn: "json", flags: { rawBody: null, reqInQuery: null, emptySuccessBody: null, successBodyDiffers: null, excelFile: null } },
} as const satisfies { readonly [K in EndpointKey]: EndpointMeta<K> };

/** All 374 endpoint keys, sorted. */
export const endpointKeys = [
  "account.CreateSchoolAccount",
  "account.DeleteSchoolAccount",
  "account.GetIndividualAccount",
  "account.GetSchoolAccount",
  "account.UpdateSchoolAccount",
  "additional_resource.Create",
  "additional_resource.Delete",
  "additional_resource.GetDraft",
  "additional_resource.GetLive",
  "additional_resource.Update",
  "admin.AdminJigExport",
  "admin.AdminPlaylistExport",
  "admin.AdminSendPasswordReset",
  "admin.AdminSwitchToBasicAuth",
  "admin.AdminUserExport",
  "admin.CreateSchoolName",
  "admin.CreateUpdateSubscriptionPlans",
  "admin.DeleteUserAccount",
  "admin.GetAdminSchoolAccount",
  "admin.GetImageGenerationSettings",
  "admin.GetSchoolNames",
  "admin.GetSearchSettings",
  "admin.Impersonate",
  "admin.ImportSchoolNames",
  "admin.InviteUsers",
  "admin.RemoveUserFromSchool",
  "admin.SearchSchools",
  "admin.SetAccountTierOverride",
  "admin.SetInternalSchoolName",
  "admin.UpdateImageGenerationSettings",
  "admin.UpdateSchoolName",
  "admin.UpdateSearchSettings",
  "admin.VerifySchool",
  "agent.CheckHtmlPackage",
  "agent.CheckSource",
  "agent.CreateHtmlPackage",
  "agent.CreateHtmlPackageFromText",
  "agent.CreateJig",
  "agent.CreateModule",
  "agent.CreateSource",
  "agent.CreateSourceFromText",
  "agent.DeleteModule",
  "agent.DownloadSource",
  "agent.GenerateImage",
  "agent.GetHtmlPackage",
  "agent.GetJig",
  "agent.GetSource",
  "agent.ListJigs",
  "agent.ListOwnImages",
  "agent.ReadSourceFile",
  "agent.SearchImages",
  "agent.StartAudioUpload",
  "agent.StartImageUpload",
  "agent.UpdateJig",
  "agent.UpdateModule",
  "agent.UploadAudio",
  "agent.UploadImage",
  "ai_creator.Advance",
  "ai_creator.Approve",
  "ai_creator.AssessReviewTheme",
  "ai_creator.AssessReviewUpdate",
  "ai_creator.Build",
  "ai_creator.CancelBuild",
  "ai_creator.Chat",
  "ai_creator.GetBuildStatus",
  "ai_creator.QuestionBankGetDraft",
  "ai_creator.QuestionBankGetLive",
  "ai_creator.QuestionBankUpdate",
  "ai_creator.Regenerate",
  "ai_creator.Shorten",
  "ai_creator.SourceFile",
  "ai_creator.SourceLink",
  "ai_creator.Suggestions",
  "animation.Create",
  "animation.Delete",
  "animation.Get",
  "animation.Upload",
  "audio.user.Create",
  "audio.user.Delete",
  "audio.user.Get",
  "audio.user.List",
  "audio.user.Upload",
  "billing.AdminUpgradeSubscriptionPlan",
  "billing.CreateCustomerPortalLink",
  "billing.CreateSetupIntent",
  "billing.CreateSubscription",
  "billing.UpdateSubscriptionCancellation",
  "billing.UpdateSubscriptionPaused",
  "billing.UpgradeSubscriptionPlan",
  "category.Create",
  "category.Delete",
  "category.Get",
  "category.Update",
  "circle.Browse",
  "circle.BrowseMembers",
  "circle.Create",
  "circle.Delete",
  "circle.Get",
  "circle.JoinCircle",
  "circle.LeaveCircle",
  "circle.RemoveMember",
  "circle.Search",
  "circle.Update",
  "class.AddFeedback",
  "class.AddStudents",
  "class.ApproveCreation",
  "class.Archive",
  "class.Create",
  "class.Delete",
  "class.DeleteCreation",
  "class.DeleteFeedback",
  "class.DeleteStudent",
  "class.Get",
  "class.Give",
  "class.List",
  "class.ListCreations",
  "class.ListGiven",
  "class.NewGivenCode",
  "class.NewPassword",
  "class.PlayCreation",
  "class.SetEarlyAccess",
  "class.StopSharing",
  "class.TakeBack",
  "class.Update",
  "class.UpdateGiven",
  "class.UpdateStudent",
  "connected_app.Approve",
  "connected_app.Delete",
  "connected_app.List",
  "connected_app.Request",
  "course.Browse",
  "course.Clone",
  "course.CourseAdminDataUpdate",
  "course.Create",
  "course.Delete",
  "course.GetDraft",
  "course.GetLive",
  "course.Play",
  "course.Publish",
  "course.Search",
  "course.ShareUrl",
  "course.UpdateDraftData",
  "course.unit.Create",
  "course.unit.Delete",
  "course.unit.GetDraft",
  "course.unit.GetLive",
  "course.unit.Update",
  "html_package.AdminList",
  "html_package.AdminRecheck",
  "html_package.AdminUpdate",
  "html_package.Check",
  "html_package.CheckSource",
  "html_package.CopySource",
  "html_package.Create",
  "html_package.CreateSource",
  "html_package.DeleteSource",
  "html_package.DownloadSource",
  "html_package.Get",
  "html_package.GetLimits",
  "html_package.GetPrompt",
  "html_package.GetSource",
  "html_package.UpdatePrompt",
  "image.Browse",
  "image.Create",
  "image.Delete",
  "image.Get",
  "image.PutImageUsage",
  "image.Search",
  "image.UpdateMetadata",
  "image.Upload",
  "image.ai_edit.CancelRun",
  "image.ai_edit.CreateSession",
  "image.ai_edit.DeleteSession",
  "image.ai_edit.DeleteVariation",
  "image.ai_edit.GetRun",
  "image.ai_edit.GetSession",
  "image.ai_edit.ListSessions",
  "image.ai_edit.Save",
  "image.ai_edit.SendMessage",
  "image.ai_edit.SetCurrent",
  "image.generate.Generate",
  "image.generate.ListGenerated",
  "image.generate.Use",
  "image.recent.Delete",
  "image.recent.List",
  "image.recent.Put",
  "image.tag.Create",
  "image.tag.Delete",
  "image.tag.List",
  "image.tag.Update",
  "image.user.Create",
  "image.user.Delete",
  "image.user.Get",
  "image.user.List",
  "image.user.Upload",
  "image.user.Uses",
  "jig.Browse",
  "jig.Clone",
  "jig.Count",
  "jig.Create",
  "jig.Delete",
  "jig.Featured",
  "jig.FeaturedUpdate",
  "jig.GetDraft",
  "jig.GetJigPlaylists",
  "jig.GetLive",
  "jig.JigAdminDataUpdate",
  "jig.JigAdminTransfer",
  "jig.Like",
  "jig.Liked",
  "jig.ListLiked",
  "jig.ListPlayed",
  "jig.Play",
  "jig.Publish",
  "jig.RemoveResource",
  "jig.Search",
  "jig.ShareUrl",
  "jig.Trending",
  "jig.Unlike",
  "jig.UpdateDraftData",
  "jig.UserPlay",
  "jig.codes.Create",
  "jig.codes.GetJigCode",
  "jig.codes.JigCodeList",
  "jig.codes.JigCodeSessions",
  "jig.codes.JigsWithCodes",
  "jig.codes.Update",
  "jig.codes.instance.Complete",
  "jig.codes.instance.Create",
  "jig.curation.CreateComment",
  "jig.curation.GetComment",
  "jig.curation.GetCuration",
  "jig.curation.UpdateCuration",
  "jig.report.Create",
  "jig.report.Get",
  "limits.AdminGet",
  "limits.AdminUpdate",
  "limits.Get",
  "locale.bundle.List",
  "locale.entry.Create",
  "locale.entry.Delete",
  "locale.entry.Get",
  "locale.entry.List",
  "locale.entry.Update",
  "locale.item_kind.List",
  "media.Create",
  "media.DeleteId",
  "media.DeleteUrl",
  "media.GetId",
  "media.GetUrl",
  "meta.Get",
  "module.Create",
  "module.Delete",
  "module.GetDraft",
  "module.GetLive",
  "module.Update",
  "pdf.user.Create",
  "pdf.user.Delete",
  "pdf.user.Get",
  "pdf.user.List",
  "pdf.user.Upload",
  "playlist.Browse",
  "playlist.Clone",
  "playlist.Create",
  "playlist.Delete",
  "playlist.Featured",
  "playlist.FeaturedUpdate",
  "playlist.GetDraft",
  "playlist.GetLive",
  "playlist.Like",
  "playlist.Liked",
  "playlist.ListLiked",
  "playlist.PlaylistAdminDataUpdate",
  "playlist.Publish",
  "playlist.Search",
  "playlist.ShareUrl",
  "playlist.Unlike",
  "playlist.UpdateDraftData",
  "playlist.View",
  "resource.Browse",
  "resource.Clone",
  "resource.Count",
  "resource.Create",
  "resource.Delete",
  "resource.GetDraft",
  "resource.GetLive",
  "resource.Like",
  "resource.Liked",
  "resource.ListLiked",
  "resource.Publish",
  "resource.ResourceAdminDataUpdate",
  "resource.Search",
  "resource.Unlike",
  "resource.UpdateDraftData",
  "resource.View",
  "resource.curation.CreateComment",
  "resource.curation.GetComment",
  "resource.curation.GetCuration",
  "resource.curation.UpdateCuration",
  "resource.report.Create",
  "resource.report.Get",
  "say_it.Listen",
  "say_it.SuggestSayings",
  "search.CreateKey",
  "search.WebImageSearch",
  "session.Create",
  "session.CreateOAuth",
  "session.Delete",
  "session.GetOAuthUrl",
  "student.AdminPlayJig",
  "student.CardSignIn",
  "student.CreateJig",
  "student.DeleteJig",
  "student.EntryCode",
  "student.GetJig",
  "student.LibraryPictures",
  "student.ListGiven",
  "student.ListJigs",
  "student.Me",
  "student.OpenFamilyLink",
  "student.PlayGiven",
  "student.PlayJig",
  "student.SaveJig",
  "student.SignIn",
  "student.SignOut",
  "student.SubmitJig",
  "student.UploadPicture",
  "student.UploadRecording",
  "tracing_alphabet.Create",
  "tracing_alphabet.Delete",
  "tracing_alphabet.Get",
  "tracing_alphabet.Hide",
  "tracing_alphabet.List",
  "tracing_alphabet.Unhide",
  "tracing_alphabet.Update",
  "tracing_alphabet.UpdateGlyph",
  "user.Browse",
  "user.ChangePassword",
  "user.Create",
  "user.Delete",
  "user.ResetEmail",
  "user.ResetPassword",
  "user.SearchUser",
  "user.SwitchToBasicAuth",
  "user.UserLookup",
  "user.VerifyEmail",
  "user.VerifyResetEmail",
  "user.colors.Create",
  "user.colors.Delete",
  "user.colors.Get",
  "user.colors.Update",
  "user.fonts.Create",
  "user.fonts.Delete",
  "user.fonts.Get",
  "user.fonts.Update",
  "user.profile.Create",
  "user.profile.Get",
  "user.profile.Patch",
  "user.profile.PatchProfileAdminData",
  "user.public_user.BrowseFollowers",
  "user.public_user.BrowseFollowing",
  "user.public_user.BrowsePublicUser",
  "user.public_user.BrowseUserJigs",
  "user.public_user.BrowseUserPlaylists",
  "user.public_user.BrowseUserResources",
  "user.public_user.Follow",
  "user.public_user.Get",
  "user.public_user.SearchPublicUser",
  "user.public_user.Unfollow",
  "visibility.AdminGet",
  "visibility.AdminUpdate",
  "visibility.GetHidden",
  "word_puzzles.SuggestClues",
  "word_puzzles.SuggestWords",
] as const satisfies ReadonlyArray<EndpointKey>;
