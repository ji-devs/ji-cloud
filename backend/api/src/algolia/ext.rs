//! Small extension of the Algolia client for settings and search parameters
//! the `algolia-rs` fork can't express (index languages, plurals, snippets,
//! highlight tags, attributes to retrieve, ...).
//!
//! It talks to Algolia's REST API directly with the same application id and
//! key the fork's client uses, and mirrors its retry behaviour (try the next
//! host on a timeout, connection error or 5xx).

use std::time::Duration;

use rand::seq::SliceRandom;
use reqwest::header::{HeaderMap, HeaderValue};
use serde::{de::DeserializeOwned, Deserialize, Serialize};

/// Index settings that the fork's `SetSettings` doesn't support. Sent as a
/// partial settings update (`PUT /1/indexes/{index}/settings`): settings left
/// out are unchanged.
#[derive(Serialize, Debug, Clone, Default)]
#[serde(rename_all = "camelCase")]
pub(crate) struct LanguageSettings {
    pub index_languages: Vec<&'static str>,
    pub query_languages: Vec<&'static str>,
    pub ignore_plurals: bool,
    pub remove_stop_words: bool,
    pub decompound_query: bool,
}

/// The part of an index's settings that decides the order of the results.
#[derive(Serialize, Deserialize, Debug, Default, PartialEq)]
pub(crate) struct RankingSettings {
    #[serde(default)]
    pub ranking: Vec<String>,
}

impl RankingSettings {
    /// Records that match an optional filter come first, whatever else the order depends on.
    /// The rest is set in Algolia's dashboard, and stays as it is.
    pub(crate) fn with_filters_first(self) -> Self {
        const FILTERS: &str = "filters";
        const DEFAULT: [&str; 8] = [
            "typo",
            "geo",
            "words",
            "filters",
            "proximity",
            "attribute",
            "exact",
            "custom",
        ];
        let ranking = if self.ranking.is_empty() {
            DEFAULT.map(str::to_owned).to_vec()
        } else {
            self.ranking
        };
        let others = ranking.into_iter().filter(|it| it != FILTERS);
        Self {
            ranking: std::iter::once(FILTERS.to_owned()).chain(others).collect(),
        }
    }
}

/// Search parameters for `POST /1/indexes/{index}/query`.
#[derive(Serialize, Debug, Clone, Default)]
#[serde(rename_all = "camelCase")]
pub(crate) struct SearchParams {
    pub query: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub page: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub hits_per_page: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub filters: Option<String>,
    /// Filters that leave nothing out: a record that matches one comes before those that don't.
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub optional_filters: Vec<String>,
    pub get_ranking_info: bool,
    /// An empty list means every searchable attribute.
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub restrict_searchable_attributes: Vec<&'static str>,
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub sum_or_filters_scores: bool,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub query_languages: Vec<&'static str>,
    pub attributes_to_retrieve: Vec<&'static str>,
    pub attributes_to_highlight: Vec<&'static str>,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub attributes_to_snippet: Vec<&'static str>,
    pub highlight_pre_tag: &'static str,
    pub highlight_post_tag: &'static str,
    #[serde(rename = "snippetEllipsisText")]
    pub snippet_ellipsis_text: &'static str,
}

/// The parts of a search response we use.
#[derive(Deserialize, Debug)]
pub(crate) struct SearchResponse<T> {
    pub hits: Vec<T>,
    #[serde(rename = "nbHits")]
    pub hit_count: u64,
    #[serde(rename = "nbPages")]
    pub page_count: u32,
}

#[derive(Clone)]
pub(crate) struct ExtClient {
    http: reqwest::Client,
    app_id: String,
}

enum Host {
    /// `{app}.algolia.net`, for writes.
    Write,
    /// `{app}-dsn.algolia.net`, for reads.
    Read,
}

impl ExtClient {
    pub fn new(app_id: &str, api_key: &str) -> anyhow::Result<Self> {
        let mut headers = HeaderMap::new();
        headers.append("X-Algolia-Application-Id", HeaderValue::from_str(app_id)?);
        let mut key = HeaderValue::from_str(api_key)?;
        key.set_sensitive(true);
        headers.append("X-Algolia-API-Key", key);

        let http = reqwest::ClientBuilder::new()
            .default_headers(headers)
            .timeout(Duration::from_secs(10))
            .connect_timeout(Duration::from_secs(5))
            .build()?;

        Ok(Self {
            http,
            app_id: app_id.to_owned(),
        })
    }

    fn hosts(&self, host: Host) -> Vec<String> {
        let first = match host {
            Host::Write => format!("{}.algolia.net", self.app_id),
            Host::Read => format!("{}-dsn.algolia.net", self.app_id),
        };
        let mut fallbacks: Vec<String> = (1..=3)
            .map(|n| format!("{}-{}.algolianet.com", self.app_id, n))
            .collect();
        fallbacks.shuffle(&mut rand::thread_rng());

        std::iter::once(first).chain(fallbacks).collect()
    }

    async fn send<T: DeserializeOwned>(
        &self,
        host: Host,
        path: &str,
        build: impl Fn(&reqwest::Client, String) -> reqwest::RequestBuilder,
    ) -> anyhow::Result<T> {
        let mut last_error = None;

        for host in self.hosts(host) {
            let url = format!("https://{}/1/{}", host, path);
            match build(&self.http, url).send().await {
                Ok(resp) if resp.status().is_server_error() => {
                    last_error = Some(anyhow::anyhow!("algolia server error {}", resp.status()));
                }
                Ok(resp) if !resp.status().is_success() => {
                    let status = resp.status();
                    // Algolia's error body is `{"message": "..."}`; it never
                    // contains our record content, only a description.
                    let message = resp.text().await.unwrap_or_default();
                    anyhow::bail!("algolia request failed ({}): {}", status, message);
                }
                Ok(resp) => return Ok(resp.json::<T>().await?),
                Err(e) if e.is_timeout() || e.is_connect() => {
                    last_error = Some(e.into());
                }
                Err(e) => return Err(e.into()),
            }
        }

        Err(last_error.unwrap_or_else(|| anyhow::anyhow!("algolia request timed out")))
    }

    /// Partial settings update.
    pub async fn set_settings<S: Serialize>(
        &self,
        index: &str,
        settings: &S,
    ) -> anyhow::Result<()> {
        let path = format!("indexes/{}/settings", index);
        let _: serde_json::Value = self
            .send(Host::Write, &path, |http, url| http.put(url).json(settings))
            .await?;
        Ok(())
    }

    /// Reads an index's settings.
    pub async fn get_settings<T: DeserializeOwned>(&self, index: &str) -> anyhow::Result<T> {
        let path = format!("indexes/{}/settings", index);
        self.send(Host::Read, &path, |http, url| http.get(url))
            .await
    }

    pub async fn search<T: DeserializeOwned>(
        &self,
        index: &str,
        params: &SearchParams,
    ) -> anyhow::Result<SearchResponse<T>> {
        let path = format!("indexes/{}/query", index);
        self.send(Host::Read, &path, |http, url| http.post(url).json(params))
            .await
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn language_settings_serialize_to_algolia_names() {
        let settings = LanguageSettings {
            index_languages: vec!["en", "he"],
            query_languages: vec!["en", "he"],
            ignore_plurals: true,
            remove_stop_words: false,
            decompound_query: true,
        };
        let value = serde_json::to_value(&settings).unwrap();
        assert_eq!(
            value,
            serde_json::json!({
                "indexLanguages": ["en", "he"],
                "queryLanguages": ["en", "he"],
                "ignorePlurals": true,
                "removeStopWords": false,
                "decompoundQuery": true,
            })
        );
    }

    #[test]
    fn filters_come_first_in_the_ranking() {
        let names = |it: &[&str]| it.iter().map(|it| it.to_string()).collect::<Vec<_>>();
        let set: RankingSettings = serde_json::from_str(
            r#"{"ranking":["desc(rating)","words","filters","custom"],"x":1}"#,
        )
        .unwrap();
        assert_eq!(
            set.with_filters_first().ranking,
            names(&["filters", "desc(rating)", "words", "custom"])
        );
        assert_eq!(
            RankingSettings::default().with_filters_first().ranking,
            names(&[
                "filters",
                "typo",
                "geo",
                "words",
                "proximity",
                "attribute",
                "exact",
                "custom"
            ])
        );
    }

    #[test]
    fn search_params_serialize_to_algolia_names() {
        let params = SearchParams {
            query: "q".to_owned(),
            page: Some(2),
            hits_per_page: Some(20),
            filters: Some("blocked:false".to_owned()),
            optional_filters: vec!["author_id:a<score=1>".to_owned()],
            get_ranking_info: false,
            restrict_searchable_attributes: vec!["name"],
            sum_or_filters_scores: true,
            query_languages: vec!["he"],
            attributes_to_retrieve: vec!["content_modules"],
            attributes_to_highlight: vec!["name"],
            attributes_to_snippet: vec!["content_text:20"],
            highlight_pre_tag: "<mark>",
            highlight_post_tag: "</mark>",
            snippet_ellipsis_text: "…",
        };
        let value = serde_json::to_value(&params).unwrap();
        assert_eq!(
            value,
            serde_json::json!({
                "query": "q",
                "page": 2,
                "hitsPerPage": 20,
                "filters": "blocked:false",
                "optionalFilters": ["author_id:a<score=1>"],
                "getRankingInfo": false,
                "restrictSearchableAttributes": ["name"],
                "sumOrFiltersScores": true,
                "queryLanguages": ["he"],
                "attributesToRetrieve": ["content_modules"],
                "attributesToHighlight": ["name"],
                "attributesToSnippet": ["content_text:20"],
                "highlightPreTag": "<mark>",
                "highlightPostTag": "</mark>",
                "snippetEllipsisText": "…",
            })
        );
    }
}
