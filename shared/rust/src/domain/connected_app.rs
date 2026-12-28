//! AI apps that a person let into their account, such as Claude: signing in to the MCP server.
//!
//! See `documentation/docs/architecture/how-it-runs/mcp.md`.

use chrono::{DateTime, Utc};
use macros::make_path_parts;
use serde::{Deserialize, Serialize};

use crate::api::endpoints::PathPart;

wrap_uuid! {
    /// Wrapper type around [`Uuid`](uuid::Uuid), represents the ID of a connected app.
    pub struct ConnectedAppId
}

make_path_parts!(ConnectedAppRequestPath => "/v1/connected-app/request");
make_path_parts!(ConnectedAppApprovePath => "/v1/connected-app/approve");

/// What an app asks for, from the address it sent the person to. The names are OAuth's.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct ConnectedAppRequest {
    /// Which app, from its registration
    pub client_id: String,
    /// Where to send the person afterwards
    pub redirect_uri: String,
    /// `code`
    pub response_type: String,
    /// The app's proof that it asked, hashed
    pub code_challenge: String,
    /// `S256`
    pub code_challenge_method: String,
    /// The address of the MCP server that the app wants to use
    pub resource: String,
    /// The app gets this back as it is
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub state: Option<String>,
}

/// A request that is in order, for the person to decide on.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct ConnectedAppRequestResponse {
    /// What the app calls itself. Anyone can claim any name.
    pub name: String,
    /// The site that gets the access, or `None` for an app on the person's own computer
    pub site: Option<String>,
    /// Where to go if the person says no
    pub deny_url: String,
}

/// The answer to a yes.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct ConnectedAppApproveResponse {
    /// Where to go now, back to the app
    pub url: String,
}

make_path_parts!(ConnectedAppListPath => "/v1/connected-app");
make_path_parts!(ConnectedAppDeletePath => "/v1/connected-app/{}" => ConnectedAppId);

/// An app that has access.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct ConnectedApp {
    /// Its id
    pub id: ConnectedAppId,
    /// What it calls itself
    pub name: String,
    /// The site that got the access, or `None` for an app on the person's own computer
    pub site: Option<String>,
    /// When the person let it in
    pub created_at: DateTime<Utc>,
    /// When it last did something
    pub last_used_at: DateTime<Utc>,
}

/// The apps that have access, newest first.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct ConnectedAppListResponse {
    /// The apps
    pub apps: Vec<ConnectedApp>,
}
