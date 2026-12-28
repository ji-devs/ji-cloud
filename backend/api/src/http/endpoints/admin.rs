use actix_web::{
    http::header::ContentDisposition,
    web::{Data, Json, Path, Query, ServiceConfig},
    HttpResponse,
};
use anyhow::anyhow;
use argon2::{password_hash::SaltString, Argon2, PasswordHasher};
use chrono::{Duration, Utc};
use futures::future::join_all;
use futures::try_join;
use ji_core::settings::RuntimeSettings;
use rand::{
    distributions::{Alphanumeric, DistString},
    thread_rng,
};
use rust_xlsxwriter::{Format, Workbook};
use sendgrid::v3::Email;
use serde::{Deserialize, Serialize};
use shared::api::endpoints::admin::{
    AdminSendPasswordReset, AdminSwitchToBasicAuth, CreateSchoolName, DeleteUserAccount,
    GetImageGenerationSettings, GetSchoolNames, GetSearchSettings, ImportSchoolNames, InviteUsers,
    RemoveUserFromSchool, SearchSchools, SetInternalSchoolName, UpdateImageGenerationSettings,
    UpdateSchoolName, UpdateSearchSettings, VerifySchool,
};
use shared::domain::admin::{
    InviteFailedReason, InviteSchoolUserFailure, InviteSchoolUsersResponse, SearchSchoolsResponse,
    MAX_IMAGE_GENERATION_LIMIT,
};
use shared::domain::billing::{
    SchoolId, SchoolNameId, SchoolNameValue, SubscriptionStatus, UpdateSubscriptionPlansRequest,
};
use shared::error::AccountError;
use shared::{
    api::{
        endpoints::admin::{self, CreateUpdateSubscriptionPlans},
        ApiEndpoint, PathParts,
    },
    domain::{session::NewSessionResponse, user::UserId},
    error::IntoAnyhow,
};
use sqlx::PgPool;
use tracing::instrument;

use uuid::Uuid;

use crate::{
    db, error,
    extractor::{ScopeAdmin, TokenUserNoCsrfWithScope, TokenUserWithScope},
    service::{mail, ServiceData},
    token::{clear_host_auth_cookie, create_auth_token, SessionMask},
};

/// Impersonate another user
async fn impersonate(
    auth: TokenUserWithScope<ScopeAdmin>,
    settings: Data<RuntimeSettings>,
    db: Data<PgPool>,
    user: Path<UserId>,
) -> actix_web::Result<HttpResponse, error::UserNotFound> {
    let user_id = user.into_inner();

    let exists = db::user::exists(&db, user_id).await?;

    if !exists {
        return Err(error::UserNotFound::UserNotFound);
    }

    let login_ttl = settings
        .login_token_valid_duration
        .unwrap_or(Duration::weeks(2));

    let session = db::session::create(
        &mut *db.acquire().await?,
        user_id,
        Some(&(Utc::now() + login_ttl)),
        SessionMask::GENERAL_API,
        Some(auth.claims.user_id),
    )
    .await?;

    let (csrf, cookie) = create_auth_token(
        &settings.token_secret,
        settings.is_local(),
        settings.remote_target(),
        login_ttl,
        &session,
    )?;

    let mut res = HttpResponse::Ok();
    if let Some(cookie) = clear_host_auth_cookie(settings.remote_target()) {
        res.cookie(cookie);
    }

    Ok(res.cookie(cookie).json(NewSessionResponse { csrf }))
}

async fn export_user_data(
    _auth: TokenUserNoCsrfWithScope<ScopeAdmin>,
    db: Data<PgPool>,
    query: Query<<admin::AdminUserExport as ApiEndpoint>::Req>,
) -> actix_web::Result<HttpResponse, error::Server> {
    let data = db::user::user_export(
        &db,
        &query.date_filter_type,
        query.from_date,
        query.to_date,
        query.blocked,
    )
    .await?;

    create_excel_response("users", data)
}

async fn export_jig_data(
    _auth: TokenUserNoCsrfWithScope<ScopeAdmin>,
    db: Data<PgPool>,
) -> actix_web::Result<HttpResponse, error::Server> {
    let data = db::jig::jigs_export(&db).await?;

    create_excel_response("jigs", data)
}

async fn export_playlist_data(
    _auth: TokenUserNoCsrfWithScope<ScopeAdmin>,
    db: Data<PgPool>,
) -> actix_web::Result<HttpResponse, error::Server> {
    let data = db::playlist::playlists_export(&db).await?;

    create_excel_response("playlists", data)
}

/// An Excel file rather than CSV: there a cell says itself that it is text, so a spreadsheet never calculates what
/// people wrote in their names and descriptions.
fn create_excel_response(
    name: &str,
    data: Vec<impl Serialize>,
) -> actix_web::Result<HttpResponse, error::Server> {
    Ok(HttpResponse::Ok()
        .content_type("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
        .insert_header(ContentDisposition::attachment(format!("{}.xlsx", name)))
        .body(to_excel(&data)?))
}

/// The most that Excel takes in one cell, in UTF-16 units.
const MAX_CELL_LENGTH: usize = 32_767;

/// What fits into one cell. One text that is too long would fail the whole export.
fn cell_text(text: &str) -> &str {
    let mut length = 0;
    for (at, c) in text.char_indices() {
        length += c.len_utf16();
        if length > MAX_CELL_LENGTH {
            return &text[..at];
        }
    }
    text
}

/// One row for each record, below the names of its fields.
fn to_excel(data: &[impl Serialize]) -> anyhow::Result<Vec<u8>> {
    let mut workbook = Workbook::new();
    let bold = Format::new().set_bold();
    let sheet = workbook.add_worksheet().set_freeze_panes(1, 0)?;

    for (row, record) in (1..).zip(data) {
        let serde_json::Value::Object(fields) = serde_json::to_value(record)? else {
            return Err(anyhow!("a record of an export must have named fields"));
        };
        // In the order of the struct, by the feature "preserve_order" of serde_json.
        for (column, (name, value)) in (0..).zip(&fields) {
            if row == 1 {
                sheet.write_string_with_format(0, column, name, &bold)?;
            }
            match value {
                serde_json::Value::Null => {}
                serde_json::Value::Bool(value) => {
                    sheet.write_boolean(row, column, *value)?;
                }
                serde_json::Value::Number(value) => {
                    sheet.write_number(row, column, value.as_f64().unwrap_or_default())?;
                }
                serde_json::Value::String(text) => {
                    sheet.write_string(row, column, cell_text(text))?;
                }
                value => {
                    sheet.write_string(row, column, cell_text(&value.to_string()))?;
                }
            }
        }
    }

    Ok(workbook.save_to_buffer()?)
}

async fn create_or_update_subscription_plans(
    _auth: TokenUserWithScope<ScopeAdmin>,
    db: Data<PgPool>,
    req: Json<<CreateUpdateSubscriptionPlans as ApiEndpoint>::Req>,
) -> actix_web::Result<HttpResponse, error::Server> {
    let UpdateSubscriptionPlansRequest { plans } = req.into_inner();

    for (plan_type, price_id) in plans {
        db::billing::upsert_subscription_plan(&db, plan_type, price_id).await?;
    }

    Ok(HttpResponse::Created().finish())
}

async fn search_schools(
    _auth: TokenUserWithScope<ScopeAdmin>,
    db: Data<PgPool>,
    Query(search): Query<<SearchSchools as ApiEndpoint>::Req>,
) -> Result<(Json<<SearchSchools as ApiEndpoint>::Res>, http::StatusCode), error::Server> {
    let (schools, schools_count) = try_join!(
        db::account::find_schools(db.as_ref(), &search),
        db::account::find_schools_count(db.as_ref(), &search)
    )?;

    let schools = schools.into_iter().map(From::from).collect();

    Ok((
        Json(SearchSchoolsResponse {
            schools,
            pages: schools_count.paged(search.page_limit),
            total_schools_count: schools_count,
        }),
        http::StatusCode::OK,
    ))
}

async fn add_school_name_if_not_exists(
    pool: &PgPool,
    name: String,
) -> sqlx::Result<Option<String>> {
    if db::account::check_school_name_exists(pool, &name).await? {
        Ok(Some(name))
    } else {
        db::account::add_school_name(pool, name.into()).await?;
        Ok(None)
    }
}

#[derive(Clone, Debug, Deserialize)]
struct ImportSchoolNamesCsv {
    #[serde(rename = "Account Name")]
    school_name: String,
}

async fn import_school_names(
    _auth: TokenUserWithScope<ScopeAdmin>,
    db: Data<PgPool>,
    Json(data): Json<<ImportSchoolNames as ApiEndpoint>::Req>,
) -> Result<
    (
        Json<<ImportSchoolNames as ApiEndpoint>::Res>,
        http::StatusCode,
    ),
    error::Server,
> {
    let names: Result<Vec<ImportSchoolNamesCsv>, _> = csv::ReaderBuilder::default()
        .has_headers(true)
        .from_reader(data.as_bytes())
        .deserialize()
        .collect();

    let mut exists = vec![];
    for name in names? {
        exists.push(add_school_name_if_not_exists(db.as_ref(), name.school_name).await?);
    }

    let exists: Vec<_> = exists.into_iter().flatten().collect();

    Ok((Json(exists), http::StatusCode::OK))
}

#[instrument(skip_all)]
async fn update_school_name(
    _auth: TokenUserWithScope<ScopeAdmin>,
    db: Data<PgPool>,
    path: Path<SchoolNameId>,
    req: Json<<UpdateSchoolName as ApiEndpoint>::Req>,
) -> Result<HttpResponse, <UpdateSchoolName as ApiEndpoint>::Err> {
    let school_name_id = path.into_inner();

    let new_name: SchoolNameValue = req.into_inner();

    if db::account::check_renamed_school_name_exists(
        db.as_ref(),
        new_name.as_ref(),
        &school_name_id,
    )
    .await
    .into_anyhow()?
    {
        return Err(AccountError::SchoolNameExists(new_name));
    }

    db::account::update_school_name(db.as_ref(), &school_name_id, new_name)
        .await
        .into_anyhow()?;

    Ok(HttpResponse::Ok().finish())
}

#[instrument(skip_all)]
async fn create_school_name(
    _auth: TokenUserWithScope<ScopeAdmin>,
    db: Data<PgPool>,
    req: Json<<CreateSchoolName as ApiEndpoint>::Req>,
) -> Result<
    (
        Json<<CreateSchoolName as ApiEndpoint>::Res>,
        http::StatusCode,
    ),
    <CreateSchoolName as ApiEndpoint>::Err,
> {
    let school_name: SchoolNameValue = req.into_inner();

    if db::account::check_school_name_exists(db.as_ref(), school_name.as_ref())
        .await
        .into_anyhow()?
    {
        return Err(AccountError::SchoolNameExists(school_name));
    }

    let school_name_id = db::account::add_school_name(db.as_ref(), school_name.into())
        .await
        .into_anyhow()?;

    Ok((Json(school_name_id), http::StatusCode::OK))
}

async fn verify_school(
    _auth: TokenUserWithScope<ScopeAdmin>,
    db: Data<PgPool>,
    Json(data): Json<<VerifySchool as ApiEndpoint>::Req>,
) -> Result<HttpResponse, error::Server> {
    db::account::verify_school(db.as_ref(), data.school_id, data.verified).await?;

    Ok(HttpResponse::Ok().finish())
}

async fn set_internal_school_name(
    _auth: TokenUserWithScope<ScopeAdmin>,
    db: Data<PgPool>,
    path: Path<SchoolId>,
    Json(school_name_id): Json<<SetInternalSchoolName as ApiEndpoint>::Req>,
) -> Result<HttpResponse, <SetInternalSchoolName as ApiEndpoint>::Err> {
    let school_id = path.into_inner();
    db::account::set_internal_school_name(db.as_ref(), school_id, school_name_id)
        .await
        .into_anyhow()?;

    Ok(HttpResponse::Ok().finish())
}

async fn invite_school_user(
    pool: &PgPool,
    school_id: &SchoolId,
    email: String,
) -> Result<Option<InviteSchoolUserFailure>, error::Server> {
    let user_id = match db::user::get_user_id_by_email(pool, &email).await? {
        Some(user_id) => {
            if db::user::get_profile(pool, &user_id).await?.is_none() {
                // Incomplete profiles cause a bunch of queries to fail, so we prevent them from being added to schools until their profile is complete.
                Err(InviteFailedReason::IncompleteProfile)
            } else {
                if let Some(account_summary) =
                    db::account::get_user_account_summary(pool, &user_id).await?
                {
                    match account_summary.school_id {
                        Some(_) => Err(InviteFailedReason::AssociatedWithSchool),
                        None => {
                            match account_summary.subscription_status {
                                Some(SubscriptionStatus::Expired) | None => {
                                    // If they have an account with an expired subscription or no subscription,
                                    // then delete that account so that they can be added to a school account.
                                    db::account::delete_account_for_user(pool, &user_id).await?;
                                    Ok(user_id)
                                }
                                _ => Err(InviteFailedReason::HasIndividualAccount),
                            }
                        }
                    }
                } else {
                    Ok(user_id)
                }
            }
        }
        None => Err(InviteFailedReason::UserNotFound),
    };

    match user_id {
        Err(reason) => return Ok(Some(InviteSchoolUserFailure { email, reason })),
        Ok(user_id) => {
            let school = db::account::get_school_account_by_id(pool, school_id)
                .await?
                .ok_or(anyhow!("School not found"))?;
            db::account::associate_user_with_account(
                pool,
                &user_id,
                &school.account_id,
                false,
                true,
            )
            .await?;
        }
    }

    Ok(None)
}

async fn invite_school_users(
    _auth: TokenUserWithScope<ScopeAdmin>,
    db: Data<PgPool>,
    Json(invite_users): Json<<InviteUsers as ApiEndpoint>::Req>,
) -> Result<(Json<<InviteUsers as ApiEndpoint>::Res>, http::StatusCode), error::Server> {
    let emails: Vec<_> = invite_users
        .data
        .lines()
        .map(|email| invite_school_user(db.as_ref(), &invite_users.school_id, email.into()))
        .collect();

    let failures: Vec<InviteSchoolUserFailure> = join_all(emails)
        .await
        .into_iter()
        .filter_map(|item| match item {
            Ok(Some(item)) => Some(Ok(item)),
            Err(error) => Some(Err(error)),
            _ => None,
        })
        .collect::<Result<Vec<_>, _>>()?;

    Ok((
        Json(InviteSchoolUsersResponse { failures }),
        http::StatusCode::OK,
    ))
}

async fn get_school_names(
    _auth: TokenUserWithScope<ScopeAdmin>,
    db: Data<PgPool>,
) -> Result<
    (Json<<GetSchoolNames as ApiEndpoint>::Res>, http::StatusCode),
    <GetSchoolNames as ApiEndpoint>::Err,
> {
    Ok((
        Json(
            db::account::get_unused_school_names(db.as_ref())
                .await
                .into_anyhow()?,
        ),
        http::StatusCode::OK,
    ))
}

async fn delete_user_account(
    _auth: TokenUserWithScope<ScopeAdmin>,
    db: Data<PgPool>,
    user_id: Path<UserId>,
) -> Result<HttpResponse, <DeleteUserAccount as ApiEndpoint>::Err> {
    let user_id: UserId = user_id.into_inner();

    if let Some(account_summary) = db::account::get_user_account_summary(db.as_ref(), &user_id)
        .await
        .into_anyhow()?
    {
        match account_summary.subscription_status {
            Some(SubscriptionStatus::Expired) | None => {
                // Individual account users are always admin.
                // If they are an admin and...
                if account_summary.is_admin {
                    // If they have an account with an expired subscription or no subscription,
                    // then delete that account so that they can be added to a school account.
                    db::account::delete_account_for_user(db.as_ref(), &user_id).await?;
                    Ok(())
                } else {
                    Err(AccountError::BadRequest("User is not an admin".into()))
                }
            }
            _ => Err(AccountError::BadRequest(
                "User has an active subscription".into(),
            )),
        }
    } else {
        Ok(())
    }?;

    Ok(HttpResponse::Ok().finish())
}

async fn remove_user_from_school(
    _auth: TokenUserWithScope<ScopeAdmin>,
    db: Data<PgPool>,
    school_id: Path<SchoolId>,
    req: Json<<RemoveUserFromSchool as ApiEndpoint>::Req>,
) -> Result<HttpResponse, <DeleteUserAccount as ApiEndpoint>::Err> {
    let school_id = school_id.into_inner();
    let user_id: UserId = req.into_inner();

    db::account::delete_user_from_school(db.as_ref(), &school_id, &user_id)
        .await
        .into_anyhow()?;

    Ok(HttpResponse::Ok().finish())
}

async fn admin_switch_to_basic_auth(
    _auth: TokenUserWithScope<ScopeAdmin>,
    db: Data<PgPool>,
    user_id: Path<UserId>,
) -> Result<HttpResponse, error::UserNotFound> {
    let user_id = user_id.into_inner();

    let profile = db::user::get_profile(db.as_ref(), &user_id)
        .await?
        .ok_or(error::UserNotFound::UserNotFound)?;

    let mut txn = db.begin().await.into_anyhow()?;

    let uuid: Uuid = user_id.into();

    sqlx::query!(
        r#"delete from "user_auth_google" where user_id = $1"#,
        &uuid
    )
    .execute(&mut *txn)
    .await?;

    let random_password = Alphanumeric.sample_string(&mut thread_rng(), 16);
    let pass_hash = actix_web::web::block(move || {
        let password_hasher = Argon2::default();
        let salt = SaltString::generate(thread_rng());
        password_hasher
            .hash_password(random_password.as_bytes(), &salt.as_salt())
            .map_err(|it| anyhow::anyhow!("{}", it))
            .map(|it| it.to_string())
    })
    .await
    .into_anyhow()??;

    sqlx::query!(
        "insert into user_auth_basic (user_id, email, password) values ($1, $2::text, $3)",
        &uuid,
        profile.email,
        pass_hash,
    )
    .execute(&mut *txn)
    .await
    .into_anyhow()?;

    txn.commit().await.into_anyhow()?;

    Ok(HttpResponse::NoContent().finish())
}

async fn admin_send_password_reset(
    _auth: TokenUserWithScope<ScopeAdmin>,
    config: Data<RuntimeSettings>,
    db: Data<PgPool>,
    mail: ServiceData<mail::Client>,
    user_id: Path<UserId>,
) -> Result<HttpResponse, error::UserNotFound> {
    let user_id = user_id.into_inner();

    let profile = db::user::get_profile(db.as_ref(), &user_id)
        .await?
        .ok_or(error::UserNotFound::UserNotFound)?;

    let mut txn = db.begin().await.into_anyhow()?;

    let session = db::session::create(
        &mut *txn,
        user_id,
        Some(&(Utc::now() + Duration::hours(1))),
        SessionMask::CHANGE_PASSWORD,
        None,
    )
    .await
    .into_anyhow()?;

    let first_name = db::user::get_given_name(&mut *txn, user_id)
        .await
        .into_anyhow()?;

    let template = mail
        .password_reset_template()
        .map_err(|e| anyhow!("{}", e))?;

    let pages_url = config.remote_target().pages_url();
    let email_link = format!("{}/user/password-reset/{}", pages_url, session);

    mail.send_password_reset(template, Email::new(profile.email), email_link, first_name)
        .await
        .map_err(|e| anyhow!("{}", e))?;

    txn.commit().await.into_anyhow()?;

    Ok(HttpResponse::NoContent().finish())
}

/// Search settings (activity-text translation) and the cost estimate. Admin only.
async fn get_search_settings(
    _auth: TokenUserWithScope<ScopeAdmin>,
    db: Data<PgPool>,
) -> Result<Json<<GetSearchSettings as ApiEndpoint>::Res>, error::NotFound> {
    let settings = db::search_settings::get(&db).await?;

    Ok(Json(settings))
}

/// Update the search settings. Admin only.
async fn update_search_settings(
    _auth: TokenUserWithScope<ScopeAdmin>,
    db: Data<PgPool>,
    req: Json<<UpdateSearchSettings as ApiEndpoint>::Req>,
) -> Result<Json<<UpdateSearchSettings as ApiEndpoint>::Res>, error::NotFound> {
    db::search_settings::update(&db, req.into_inner())
        .await
        .map_err(|e| match e {
            db::search_settings::UpdateError::InvalidLanguage
            | db::search_settings::UpdateError::InvalidBudget => error::NotFound::BadRequest,
            db::search_settings::UpdateError::Sqlx(e) => e.into(),
        })?;

    let settings = db::search_settings::get(&db).await?;

    Ok(Json(settings))
}

/// Settings of "Generate with AI" in the image picker, and its recent use. Admin only.
async fn get_image_generation_settings(
    _auth: TokenUserWithScope<ScopeAdmin>,
    db: Data<PgPool>,
) -> Result<Json<<GetImageGenerationSettings as ApiEndpoint>::Res>, error::Server> {
    Ok(Json(db::image::generation::settings(&db).await?))
}

/// Update the settings of "Generate with AI". Admin only.
async fn update_image_generation_settings(
    _auth: TokenUserWithScope<ScopeAdmin>,
    db: Data<PgPool>,
    req: Json<<UpdateImageGenerationSettings as ApiEndpoint>::Req>,
) -> Result<Json<<UpdateImageGenerationSettings as ApiEndpoint>::Res>, error::NotFound> {
    if req.max_per_day.flatten() > Some(MAX_IMAGE_GENERATION_LIMIT) {
        return Err(error::NotFound::BadRequest);
    }
    if let Some(model) = req.model {
        db::image::generation::set_model(&db, model).await?;
    }
    if let Some(max) = req.max_per_day {
        db::image::generation::set_max_per_day(&db, max).await?;
    }

    Ok(Json(db::image::generation::settings(&db).await?))
}

pub fn configure(cfg: &mut ServiceConfig) {
    cfg.route(
        <GetImageGenerationSettings as ApiEndpoint>::Path::PATH,
        GetImageGenerationSettings::METHOD
            .route()
            .to(get_image_generation_settings),
    )
    .route(
        <UpdateImageGenerationSettings as ApiEndpoint>::Path::PATH,
        UpdateImageGenerationSettings::METHOD
            .route()
            .to(update_image_generation_settings),
    )
    .route(
        <GetSearchSettings as ApiEndpoint>::Path::PATH,
        GetSearchSettings::METHOD.route().to(get_search_settings),
    )
    .route(
        <UpdateSearchSettings as ApiEndpoint>::Path::PATH,
        UpdateSearchSettings::METHOD
            .route()
            .to(update_search_settings),
    )
    .route(
        <admin::Impersonate as ApiEndpoint>::Path::PATH,
        admin::Impersonate::METHOD.route().to(impersonate),
    )
    .route(
        <admin::AdminUserExport as ApiEndpoint>::Path::PATH,
        admin::AdminUserExport::METHOD.route().to(export_user_data),
    )
    .route(
        <admin::AdminJigExport as ApiEndpoint>::Path::PATH,
        admin::AdminJigExport::METHOD.route().to(export_jig_data),
    )
    .route(
        <admin::AdminPlaylistExport as ApiEndpoint>::Path::PATH,
        admin::AdminPlaylistExport::METHOD
            .route()
            .to(export_playlist_data),
    )
    .route(
        <CreateUpdateSubscriptionPlans as ApiEndpoint>::Path::PATH,
        admin::CreateUpdateSubscriptionPlans::METHOD
            .route()
            .to(create_or_update_subscription_plans),
    )
    .route(
        <SearchSchools as ApiEndpoint>::Path::PATH,
        admin::SearchSchools::METHOD.route().to(search_schools),
    )
    .route(
        <ImportSchoolNames as ApiEndpoint>::Path::PATH,
        ImportSchoolNames::METHOD.route().to(import_school_names),
    )
    .route(
        <UpdateSchoolName as ApiEndpoint>::Path::PATH,
        UpdateSchoolName::METHOD.route().to(update_school_name),
    )
    .route(
        <CreateSchoolName as ApiEndpoint>::Path::PATH,
        CreateSchoolName::METHOD.route().to(create_school_name),
    )
    .route(
        <VerifySchool as ApiEndpoint>::Path::PATH,
        VerifySchool::METHOD.route().to(verify_school),
    )
    .route(
        <SetInternalSchoolName as ApiEndpoint>::Path::PATH,
        SetInternalSchoolName::METHOD
            .route()
            .to(set_internal_school_name),
    )
    .route(
        <InviteUsers as ApiEndpoint>::Path::PATH,
        InviteUsers::METHOD.route().to(invite_school_users),
    )
    .route(
        <GetSchoolNames as ApiEndpoint>::Path::PATH,
        GetSchoolNames::METHOD.route().to(get_school_names),
    )
    .route(
        <DeleteUserAccount as ApiEndpoint>::Path::PATH,
        DeleteUserAccount::METHOD.route().to(delete_user_account),
    )
    .route(
        <RemoveUserFromSchool as ApiEndpoint>::Path::PATH,
        RemoveUserFromSchool::METHOD
            .route()
            .to(remove_user_from_school),
    )
    .route(
        <AdminSwitchToBasicAuth as ApiEndpoint>::Path::PATH,
        AdminSwitchToBasicAuth::METHOD
            .route()
            .to(admin_switch_to_basic_auth),
    )
    .route(
        <AdminSendPasswordReset as ApiEndpoint>::Path::PATH,
        AdminSendPasswordReset::METHOD
            .route()
            .to(admin_send_password_reset),
    );
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn excel_takes_any_text() -> anyhow::Result<()> {
        #[derive(Serialize)]
        struct Record {
            name: String,
            city: Option<String>,
            plays: i64,
            blocked: bool,
        }
        let names = [
            "=1+1".to_owned(),
            "a,=1+1;=1+1".to_owned(),
            "\t=1+1".to_owned(),
            "-Dana".to_owned(),
            "דנה \u{0}\u{1f}<b>&".to_owned(),
            "x".repeat(MAX_CELL_LENGTH + 1),
            "🎈".repeat(MAX_CELL_LENGTH),
        ];
        let records: Vec<Record> = names
            .into_iter()
            .map(|name| Record {
                name,
                city: None,
                plays: 3,
                blocked: false,
            })
            .collect();

        assert!(to_excel(&records)?.starts_with(b"PK"));
        assert!(to_excel(&Vec::<Record>::new())?.starts_with(b"PK"));

        let fields = serde_json::to_value(&records[0])?;
        let names: Vec<&String> = fields.as_object().unwrap().keys().collect();
        assert_eq!(names, ["name", "city", "plays", "blocked"]);
        Ok(())
    }

    #[test]
    fn cell_text_is_cut_between_letters() {
        assert_eq!(cell_text("דנה"), "דנה");
        assert_eq!(cell_text(&"x".repeat(40_000)).len(), MAX_CELL_LENGTH);
        let balloons = "🎈".repeat(MAX_CELL_LENGTH);
        assert_eq!(cell_text(&balloons).chars().count(), MAX_CELL_LENGTH / 2);
    }
}
