use actix_web::web::{Data, Json, Path, ServiceConfig};
use ji_core::settings::RuntimeSettings;
use shared::{
    api::{endpoints::jig::report, ApiEndpoint, PathParts},
    domain::{
        asset::DraftOrLive,
        jig::{report::JigReportEmail, report::ReportId, JigId},
        user::UserId,
        CreateResponse,
    },
};
use sqlx::PgPool;

use crate::{
    db::{self},
    error,
    extractor::{ScopeAdmin, TokenUser, TokenUserWithScope},
    service::{mail, ServiceData},
    share_url::{self, JigShareUrlOptions},
};

/// Create a new jig report and send the report to info@jigzi.org
async fn create(
    config: Data<RuntimeSettings>,
    db: Data<PgPool>,
    claims: Option<TokenUser>,
    mail: ServiceData<mail::Client>,
    path: Path<JigId>,
    req: Json<<report::Create as ApiEndpoint>::Req>,
) -> Result<(Json<<report::Create as ApiEndpoint>::Res>, http::StatusCode), error::ReportError> {
    let jig_id = path.into_inner();
    let req = req.into_inner();

    let user_id: Option<UserId> = if let Some(user) = claims {
        Some(user.0.user_id)
    } else {
        None
    };

    let id = db::jig::report::create_report(&*db, jig_id, req.report_type, user_id).await?;

    let mut txn = db.begin().await?;

    let report_info = db::jig::report::get_report_email(&mut txn, jig_id, id)
        .await?
        .ok_or(error::ReportError::ResourceNotFound)?;

    send_report(&mail, jig_id, report_info, &config).await?;

    txn.commit().await?;

    Ok((Json(CreateResponse { id }), http::StatusCode::CREATED))
}

/// Get report details for a jig
async fn get(
    db: Data<PgPool>,
    _auth: TokenUserWithScope<ScopeAdmin>,
    path: Path<(JigId, ReportId)>,
) -> Result<Json<<report::Get as ApiEndpoint>::Res>, error::ReportError> {
    let (jig_id, report_id) = path.into_inner();

    let report = db::jig::report::get_report(&db, jig_id, report_id)
        .await?
        .ok_or(error::ReportError::ResourceNotFound)?;

    Ok(Json(report))
}

async fn send_report(
    mail: &mail::Client,
    jig_id: JigId,
    report: JigReportEmail,
    settings: &RuntimeSettings,
) -> Result<(), error::ReportError> {
    let email_link = share_url::generate_jig_share_url(
        settings,
        jig_id,
        JigShareUrlOptions {
            module_id: None,
            draft_or_live: DraftOrLive::Live,
            play_token: None,
            players_name: None,
            is_student: false,
            quota: false,
            direction: None,
            scoring: None,
            drag_assist: None,
        },
    );

    mail.send_jig_report_email(report, email_link).await?;

    Ok(())
}

pub fn configure(cfg: &mut ServiceConfig) {
    cfg.route(
        <report::Create as ApiEndpoint>::Path::PATH,
        report::Create::METHOD.route().to(create),
    )
    .route(
        <report::Get as ApiEndpoint>::Path::PATH,
        report::Get::METHOD.route().to(get),
    );
}
