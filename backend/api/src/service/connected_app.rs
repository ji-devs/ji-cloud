//! Letting AI apps into an account: a small OAuth 2.1 server for the MCP server.
//!
//! - An app registers itself (RFC 7591). Nothing is saved: its `client_id` is what it told us,
//!   encrypted, so a stranger's registrations can't fill the database.
//! - The person says yes on the approval page of the site, and the app gets a code that works once
//!   (PKCE, S256 only). The yes is a row in `connected_app`; without the row nothing works.
//! - The app's **access token** is good for one thing: [`exchange`]. The MCP server swaps it there
//!   for an **agent token**, which opens the routes under `/v1/agent` and nothing else, for 15
//!   minutes. An app could make the swap itself, so every rule is checked behind those routes and
//!   none in the MCP server. Neither token is a sign-in to Jigzi.
//!
//! An app asks for access to one MCP server. Only ours counts ([`RemoteTarget::mcp_urls`]), or
//! else a stranger's server could have an app fetch a token for it and use it here.

use chrono::{Duration, Utc};
use paseto::PasetoBuilder;
use rand::Rng;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use shared::{
    config::RemoteTarget,
    domain::{
        agent::AgentImageUploadRequest,
        connected_app::{ConnectedAppId, ConnectedAppRequest},
        user::UserId,
        visibility::SiteFeature,
    },
};
use sqlx::PgPool;
use url::{Host, Url};

use crate::{
    db::{
        connected_app::{self as db, Hash, NewApp},
        visibility,
    },
    error::Agent as Error,
    token::validate_token,
};

/// What the app may do. There is only one thing to ask for.
pub const SCOPE: &str = "jigs";

const CLIENT_FOOTER: &str = "connected-app-client";
const ACCESS_FOOTER: &str = "connected-app-access";
const AGENT_FOOTER: &str = "connected-app-agent";
const UPLOAD_FOOTER: &str = "connected-app-upload";
/// Of its own, so that an address for pictures takes no sound, and the other way round
const AUDIO_FOOTER: &str = "connected-app-audio";
const CLIENT_DAYS: i64 = 3650;
pub const ACCESS_SECONDS: i64 = 60 * 60;
pub const AGENT_SECONDS: i64 = 15 * 60;
const UPLOAD_SECONDS: i64 = 60 * 60;

const MAX_NAME_CHARS: usize = 60;
const MAX_REDIRECT_URIS: usize = 10;
const MAX_REDIRECT_URI_BYTES: usize = 300;
/// Apps on a person's computer that open with an address of their own instead of a web page
const APP_SCHEMES: &[&str] = &["cursor", "vscode", "vscode-insiders", "windsurf"];

/// What an app told about itself when it registered.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct Client {
    pub name: String,
    pub redirect_uris: Vec<String>,
}

fn hash(secret: &str) -> Hash {
    Sha256::digest(secret.as_bytes()).into()
}

fn new_secret() -> String {
    let mut bytes = [0_u8; 32];
    rand::thread_rng().fill(&mut bytes[..]);
    base64::encode_config(bytes, base64::URL_SAFE_NO_PAD)
}

fn token(
    key: &[u8; 32],
    footer: &str,
    valid: Duration,
    name: &str,
    value: serde_json::Value,
) -> anyhow::Result<String> {
    PasetoBuilder::new()
        .set_expiration(&(Utc::now() + valid))
        .set_encryption_key(key)
        .set_footer(footer)
        .set_claim(name, value)
        .build()
        .map_err(|err| anyhow::anyhow!("failed to create a token: {err}"))
}

fn is_loopback(url: &Url) -> bool {
    match url.host() {
        Some(Host::Domain(name)) => name == "localhost",
        Some(Host::Ipv4(ip)) => ip.is_loopback(),
        Some(Host::Ipv6(ip)) => ip.is_loopback(),
        None => false,
    }
}

/// An address that a person may be sent back to with a code.
fn redirect_url(uri: &str) -> Option<Url> {
    let url = Url::parse(uri).ok()?;
    let is_fine = match url.scheme() {
        "https" => url.host().is_some(),
        "http" => is_loopback(&url),
        scheme => APP_SCHEMES.contains(&scheme),
    };
    let is_plain =
        url.fragment().is_none() && url.username().is_empty() && url.password().is_none();
    (is_fine && is_plain && uri.len() <= MAX_REDIRECT_URI_BYTES).then_some(url)
}

/// The site that gets the access; `None` for an app on the person's own computer.
fn site(url: &Url) -> Option<String> {
    (url.scheme() == "https").then(|| url.host_str().unwrap_or_default().to_owned())
}

/// Register an app: gives its `client_id`, or `None` if its details can't be used.
pub fn register(
    key: &[u8; 32],
    name: Option<&str>,
    redirect_uris: Vec<String>,
) -> anyhow::Result<Option<(String, Client)>> {
    let is_fine = !redirect_uris.is_empty()
        && redirect_uris.len() <= MAX_REDIRECT_URIS
        && redirect_uris.iter().all(|uri| redirect_url(uri).is_some());
    if !is_fine {
        return Ok(None);
    }
    let name: String = name
        .unwrap_or_default()
        .chars()
        .filter(|c| c.is_alphanumeric() || c.is_ascii_punctuation() || *c == ' ')
        .take(MAX_NAME_CHARS)
        .collect();
    let name = match name.trim() {
        "" => "An app".to_owned(),
        name => name.to_owned(),
    };
    let client = Client {
        name,
        redirect_uris,
    };
    let id = token(
        key,
        CLIENT_FOOTER,
        Duration::days(CLIENT_DAYS),
        "client",
        serde_json::to_value(&client)?,
    )?;
    Ok(Some((id, client)))
}

fn client_of(key: &[u8; 32], client_id: &str) -> Option<Client> {
    let mut claims = validate_token(client_id, Some(CLIENT_FOOTER), key).ok()?;
    serde_json::from_value(claims.get_mut("client")?.take()).ok()
}

/// An app on the person's computer gets another port each time (RFC 8252, 7.3).
fn is_same_redirect(registered: &str, asked: &Url) -> bool {
    let Some(mut registered) = redirect_url(registered) else {
        return false;
    };
    if registered.scheme() == "http" && registered.set_port(asked.port()).is_err() {
        return false;
    }
    registered == *asked
}

/// Whether an app asks for the MCP server that belongs to this API.
pub fn is_our_mcp(target: RemoteTarget, resource: &str) -> bool {
    let resource = resource.trim_end_matches('/');
    let resource = resource.strip_suffix("/mcp").unwrap_or(resource);
    target
        .mcp_urls()
        .iter()
        .any(|url| resource.eq_ignore_ascii_case(url))
}

/// A request that is in order.
pub struct Checked {
    pub client: Client,
    pub site: Option<String>,
    redirect: Url,
}

/// Look at what an app asks for. An error is a sentence for the person: they are never sent on to
/// an address that isn't the app's.
pub fn check(
    key: &[u8; 32],
    target: RemoteTarget,
    request: &ConnectedAppRequest,
) -> Result<Checked, &'static str> {
    let client = client_of(key, &request.client_id).ok_or(
        "Jigzi doesn't know this app any more. Remove Jigzi from the app, then add it again.",
    )?;
    let redirect = redirect_url(&request.redirect_uri)
        .filter(|asked| {
            client
                .redirect_uris
                .iter()
                .any(|registered| is_same_redirect(registered, asked))
        })
        .ok_or(
            "This link would send you to an address that isn't the app's. Nothing was shared.",
        )?;
    if !is_our_mcp(target, &request.resource) {
        return Err(
            "This link asks for access through a server that isn't Jigzi's. Nothing was shared.",
        );
    }
    let is_pkce = request.code_challenge_method == "S256"
        && request.code_challenge.len() == 43
        && request.response_type == "code";
    if !is_pkce {
        return Err("This app doesn't sign in the way Jigzi needs. Try a newer version of it.");
    }
    Ok(Checked {
        site: site(&redirect),
        client,
        redirect,
    })
}

impl Checked {
    fn back(&self, target: RemoteTarget, state: Option<&str>, name: &str, value: &str) -> String {
        let mut url = self.redirect.clone();
        {
            let mut query = url.query_pairs_mut();
            query.append_pair(name, value);
            if let Some(state) = state {
                query.append_pair("state", state);
            }
            query.append_pair("iss", &target.api_url());
        }
        url.into()
    }

    /// Where to go when the person says no.
    pub fn deny_url(&self, target: RemoteTarget, state: Option<&str>) -> String {
        self.back(target, state, "error", "access_denied")
    }
}

/// The person said yes: gives the address that takes a code back to the app.
pub async fn approve(
    pool: &PgPool,
    target: RemoteTarget,
    user: UserId,
    request: &ConnectedAppRequest,
    checked: &Checked,
) -> sqlx::Result<String> {
    let code = new_secret();
    let app = NewApp {
        name: &checked.client.name,
        site: checked.site.as_deref(),
        client: hash(&request.client_id),
        redirect_uri: &request.redirect_uri,
        code_challenge: &request.code_challenge,
        code: hash(&code),
    };
    db::create(pool, user, app).await?;
    Ok(checked.back(target, request.state.as_deref(), "code", &code))
}

/// What an app holds.
pub struct Tokens {
    pub access: String,
    pub refresh: String,
}

fn tokens(
    key: &[u8; 32],
    app: Option<ConnectedAppId>,
    refresh: String,
) -> anyhow::Result<Option<Tokens>> {
    let Some(app) = app else { return Ok(None) };
    let access = token(
        key,
        ACCESS_FOOTER,
        Duration::seconds(ACCESS_SECONDS),
        "app",
        serde_json::to_value(app)?,
    )?;
    Ok(Some(Tokens { access, refresh }))
}

/// Swap a code for tokens; `None` if anything about it is wrong.
pub async fn redeem_code(
    pool: &PgPool,
    key: &[u8; 32],
    client_id: &str,
    code: &str,
    redirect_uri: &str,
    verifier: &str,
) -> anyhow::Result<Option<Tokens>> {
    let refresh = new_secret();
    let challenge = base64::encode_config(hash(verifier), base64::URL_SAFE_NO_PAD);
    let app = db::redeem_code(
        pool,
        hash(code),
        hash(client_id),
        redirect_uri,
        &challenge,
        hash(&refresh),
    )
    .await?;
    tokens(key, app, refresh)
}

/// The refresh token that follows this one. Always the same, so that an app that asks twice at once
/// doesn't hold one that no longer works. Nobody can work it out without the key.
fn next_secret(key: &[u8; 32], old: &str) -> String {
    let next = Sha256::new().chain(key).chain(hash(old)).finalize();
    base64::encode_config(next, base64::URL_SAFE_NO_PAD)
}

/// Swap a refresh token for new tokens; `None` if it isn't good any more.
pub async fn refresh(
    pool: &PgPool,
    key: &[u8; 32],
    client_id: &str,
    old: &str,
) -> anyhow::Result<Option<Tokens>> {
    let refresh = next_secret(key, old);
    let app = db::refresh(pool, hash(old), hash(client_id), hash(&refresh)).await?;
    tokens(key, app, refresh)
}

fn app_of(key: &[u8; 32], footer: &str, token: &str) -> Option<ConnectedAppId> {
    let mut claims = validate_token(token, Some(footer), key).ok()?;
    serde_json::from_value(claims.get_mut("app")?.take()).ok()
}

/// Swap an app's access token for an agent token; `None` if the access has ended.
pub async fn exchange(
    pool: &PgPool,
    key: &[u8; 32],
    access: &str,
) -> anyhow::Result<Option<String>> {
    let Some(app) = app_of(key, ACCESS_FOOTER, access) else {
        return Ok(None);
    };
    if db::user_of(pool, app).await?.is_none() {
        return Ok(None);
    }
    let valid = Duration::seconds(AGENT_SECONDS);
    let agent = token(key, AGENT_FOOTER, valid, "app", serde_json::to_value(app)?)?;
    Ok(Some(agent))
}

/// The person that an agent token works for, while the access lasts.
pub async fn agent_user(
    pool: &PgPool,
    key: &[u8; 32],
    token: &str,
) -> sqlx::Result<Option<UserId>> {
    match app_of(key, AGENT_FOOTER, token) {
        Some(app) => db::user_of(pool, app).await,
        None => Ok(None),
    }
}

/// Refuses while an admin hides AI apps, both to let one in and to let it work. The apps that a
/// person let in stay in the list, and go on when AI apps show again.
pub async fn check_visible(pool: &PgPool, target: RemoteTarget, user: UserId) -> Result<(), Error> {
    if visibility::has_feature(pool, target, user, SiteFeature::AiApps).await? {
        return Ok(());
    }
    Err(Error::bad("AI apps can't be used with Jigzi right now."))
}

/// What an app may upload with a ticket.
#[derive(Serialize, Deserialize, Clone, Debug)]
struct Upload {
    app: ConnectedAppId,
    image: AgentImageUploadRequest,
}

/// A ticket to upload pictures with, for the app that this agent token belongs to. It is part of an
/// address, so that an app can give that to a program such as curl, which never sees a token.
pub fn upload_ticket(
    key: &[u8; 32],
    agent: &str,
    image: AgentImageUploadRequest,
) -> anyhow::Result<Option<String>> {
    let Some(app) = app_of(key, AGENT_FOOTER, agent) else {
        return Ok(None);
    };
    let upload = serde_json::to_value(Upload { app, image })?;
    let valid = Duration::seconds(UPLOAD_SECONDS);
    token(key, UPLOAD_FOOTER, valid, "upload", upload).map(Some)
}

/// Whose picture comes with this ticket, and what was asked for; `None` once the ticket or
/// the app's access has ended.
pub async fn upload_user(
    pool: &PgPool,
    key: &[u8; 32],
    ticket: &str,
) -> sqlx::Result<Option<(UserId, AgentImageUploadRequest)>> {
    let upload = validate_token(ticket, Some(UPLOAD_FOOTER), key)
        .ok()
        .and_then(|mut claims| Some(claims.get_mut("upload")?.take()))
        .and_then(|upload| serde_json::from_value::<Upload>(upload).ok());
    let Some(Upload { app, image }) = upload else {
        return Ok(None);
    };
    Ok(db::user_of(pool, app).await?.map(|user| (user, image)))
}

/// A ticket to upload sound files with, like [`upload_ticket`].
pub fn audio_ticket(key: &[u8; 32], agent: &str) -> anyhow::Result<Option<String>> {
    let Some(app) = app_of(key, AGENT_FOOTER, agent) else {
        return Ok(None);
    };
    let valid = Duration::seconds(UPLOAD_SECONDS);
    token(key, AUDIO_FOOTER, valid, "app", serde_json::to_value(app)?).map(Some)
}

/// Whose sound file comes with this ticket; `None` once the ticket or the app's access has ended.
pub async fn audio_user(
    pool: &PgPool,
    key: &[u8; 32],
    ticket: &str,
) -> sqlx::Result<Option<UserId>> {
    match app_of(key, AUDIO_FOOTER, ticket) {
        Some(app) => db::user_of(pool, app).await,
        None => Ok(None),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const KEY: [u8; 32] = [7; 32];
    const LOCAL: RemoteTarget = RemoteTarget::Local;

    fn request(client_id: &str, redirect_uri: &str) -> ConnectedAppRequest {
        ConnectedAppRequest {
            client_id: client_id.to_owned(),
            redirect_uri: redirect_uri.to_owned(),
            response_type: "code".to_owned(),
            code_challenge: "a".repeat(43),
            code_challenge_method: "S256".to_owned(),
            resource: "http://localhost:4113/mcp".to_owned(),
            state: Some("a&b".to_owned()),
        }
    }

    fn client(redirect_uri: &str) -> String {
        register(&KEY, Some("Claude"), vec![redirect_uri.to_owned()])
            .unwrap()
            .unwrap()
            .0
    }

    #[test]
    fn redirects() {
        for fine in [
            "https://claude.ai/api/mcp/auth_callback",
            "http://localhost/callback",
            "http://127.0.0.1:3118/callback",
            "http://[::1]:1/",
            "cursor://anysphere.cursor-mcp/oauth/callback",
        ] {
            assert!(redirect_url(fine).is_some(), "{fine}");
        }
        for wrong in [
            "http://claude.ai/callback",
            "http://localhost.evil.test/",
            "https://claude.ai@evil.test/",
            "https://a.test/#x",
            "javascript:alert(1)",
            "data:text/html,x",
            "//a.test",
            "",
        ] {
            assert!(redirect_url(wrong).is_none(), "{wrong}");
        }
    }

    #[test]
    fn an_app_is_only_sent_to_its_own_address() {
        let web = client("https://claude.ai/api/mcp/auth_callback");
        let checked = check(
            &KEY,
            LOCAL,
            &request(&web, "https://claude.ai/api/mcp/auth_callback"),
        );
        let checked = checked.ok().unwrap();
        assert_eq!(checked.site.as_deref(), Some("claude.ai"));
        assert!(checked.deny_url(LOCAL, Some("a&b")).starts_with(
            "https://claude.ai/api/mcp/auth_callback?error=access_denied&state=a%26b&iss="
        ));
        for other in [
            "https://evil.test/api/mcp/auth_callback",
            "https://claude.ai:8443/api/mcp/auth_callback",
            "https://claude.ai/api/mcp/auth_callback/x",
            "http://localhost/",
        ] {
            assert!(
                check(&KEY, LOCAL, &request(&web, other)).is_err(),
                "{other}"
            );
        }
        let computer = client("http://localhost/callback");
        let checked = check(
            &KEY,
            LOCAL,
            &request(&computer, "http://localhost:51234/callback"),
        );
        assert_eq!(checked.ok().unwrap().site, None);
        let other = request(&computer, "http://127.0.0.1:51234/callback");
        assert!(check(&KEY, LOCAL, &other).is_err());
    }

    #[test]
    fn what_a_request_needs() {
        let uri = "https://claude.ai/cb";
        let id = client(uri);
        let with = |change: fn(&mut ConnectedAppRequest)| {
            let mut request = request(&id, uri);
            change(&mut request);
            check(&KEY, LOCAL, &request).is_ok()
        };
        assert!(with(|_| {}));
        assert!(with(
            |request| request.resource = "http://localhost:4113/".to_owned()
        ));
        assert!(!with(
            |request| request.resource = "https://evil.test/mcp".to_owned()
        ));
        assert!(!with(|request| request.resource = String::new()));
        assert!(!with(
            |request| request.code_challenge_method = "plain".to_owned()
        ));
        assert!(!with(|request| request.code_challenge.clear()));
        assert!(!with(|request| request.client_id = "x".to_owned()));
        assert!(check(&[8; 32], LOCAL, &request(&id, uri)).is_err());
    }

    #[test]
    fn a_token_is_only_good_for_its_own_purpose() {
        let app = ConnectedAppId(uuid::Uuid::from_u128(1));
        let access = tokens(&KEY, Some(app), String::new())
            .unwrap()
            .unwrap()
            .access;
        assert_eq!(app_of(&KEY, ACCESS_FOOTER, &access), Some(app));
        assert_eq!(app_of(&KEY, AGENT_FOOTER, &access), None);
        assert!(validate_token(&access, Some(UPLOAD_FOOTER), &KEY).is_err());
        assert!(client_of(&KEY, &access).is_none());
        assert!(validate_token(&access, Some("authorized"), &KEY).is_err());
    }
}
