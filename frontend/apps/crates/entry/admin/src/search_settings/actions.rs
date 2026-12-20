use std::{collections::HashSet, rc::Rc};

use dominator::clone;
use shared::{
    api::endpoints::admin::{GetSearchSettings, UpdateSearchSettings},
    domain::admin::{
        AdminSearchSettingsPath, SearchSettingsResponse, UpdateSearchSettingsRequest,
        CONTENT_TRANSLATION_LANGUAGES, CONTENT_TRANSLATION_USD_PER_MILLION_CHARS,
    },
};
use utils::{fetch::ApiEndpointExt, toasts};
use wasm_bindgen_futures::spawn_local;

use super::SearchSettings;

impl SearchSettings {
    pub(super) fn load(self: &Rc<Self>) {
        let state = self;
        spawn_local(clone!(state => async move {
            match GetSearchSettings::api_with_auth(AdminSearchSettingsPath(), None).await {
                Ok(resp) => {
                    state.load_error.set(None);
                    state.apply_response(resp);
                }
                Err(err) => {
                    state.load_error.set(Some(format!("Couldn't load the search settings: {err}")));
                }
            }
        }));
    }

    /// Shows `resp` as the saved settings and resets the form to it.
    fn apply_response(&self, resp: SearchSettingsResponse) {
        self.enabled.set(resp.content_translation_enabled);
        self.languages
            .set(resp.content_translation_languages.iter().cloned().collect());
        self.char_budget
            .set(resp.content_translation_char_budget.to_string());
        self.loaded.set(Some(resp));
    }

    /// The request for the fields that differ from the saved settings, or
    /// `None` when nothing changed.
    fn changes(&self) -> Result<Option<UpdateSearchSettingsRequest>, String> {
        let loaded = self.loaded.lock_ref();
        let Some(loaded) = loaded.as_ref() else {
            return Err("The settings haven't loaded yet.".to_string());
        };

        let mut req = UpdateSearchSettingsRequest::default();
        let mut changed = false;

        let enabled = self.enabled.get();
        if enabled != loaded.content_translation_enabled {
            req.content_translation_enabled = Some(enabled);
            changed = true;
        }

        let languages = self.languages.lock_ref();
        let loaded_languages: HashSet<String> = loaded
            .content_translation_languages
            .iter()
            .cloned()
            .collect();
        if *languages != loaded_languages {
            req.content_translation_languages = Some(ordered_languages(&languages));
            changed = true;
        }

        let budget = parse_char_budget(&self.char_budget.lock_ref())?;
        if budget != loaded.content_translation_char_budget {
            req.content_translation_char_budget = Some(budget);
            changed = true;
        }

        Ok(changed.then_some(req))
    }

    pub(super) fn save(self: &Rc<Self>) {
        let state = self;
        if state.saving.get() {
            return;
        }

        let req = match state.changes() {
            Ok(Some(req)) => req,
            Ok(None) => {
                state.save_error.set(None);
                toasts::notice("Nothing to save");
                return;
            }
            Err(err) => {
                state.save_error.set(Some(err));
                return;
            }
        };

        state.saving.set(true);
        state.save_error.set(None);
        spawn_local(clone!(state => async move {
            match UpdateSearchSettings::api_with_auth(AdminSearchSettingsPath(), Some(req)).await {
                Ok(resp) => {
                    state.apply_response(resp);
                    toasts::success("Search settings saved");
                }
                Err(err) => {
                    state.save_error.set(Some(format!("Couldn't save the search settings: {err}")));
                }
            }
            state.saving.set(false);
        }));
    }

    /// Resets the characters used to zero, right away. Unsaved form changes
    /// are kept.
    pub(super) fn reset_chars_used(self: &Rc<Self>) {
        let state = self;
        if state.saving.get() {
            return;
        }

        state.saving.set(true);
        state.save_error.set(None);
        spawn_local(clone!(state => async move {
            let req = UpdateSearchSettingsRequest {
                reset_chars_used: true,
                ..Default::default()
            };
            match UpdateSearchSettings::api_with_auth(AdminSearchSettingsPath(), Some(req)).await {
                Ok(resp) => {
                    state.loaded.set(Some(resp));
                    toasts::success("Characters used reset to zero");
                }
                Err(err) => {
                    state.save_error.set(Some(format!("Couldn't reset the characters used: {err}")));
                }
            }
            state.saving.set(false);
        }));
    }
}

/// The selected languages in the order of [`CONTENT_TRANSLATION_LANGUAGES`],
/// followed by any others (sorted), so the request is stable.
fn ordered_languages(selected: &HashSet<String>) -> Vec<String> {
    let mut languages: Vec<String> = CONTENT_TRANSLATION_LANGUAGES
        .iter()
        .filter(|code| selected.contains(**code))
        .map(|code| code.to_string())
        .collect();

    let mut others: Vec<String> = selected
        .iter()
        .filter(|code| !CONTENT_TRANSLATION_LANGUAGES.contains(&code.as_str()))
        .cloned()
        .collect();
    others.sort();
    languages.extend(others);

    languages
}

/// Parses the character budget as typed: a whole number, zero or more.
/// Thousands separators (`,`, `_`, spaces) are accepted.
pub(super) fn parse_char_budget(input: &str) -> Result<i64, String> {
    let digits: String = input
        .chars()
        .filter(|c| !matches!(c, ',' | '_') && !c.is_whitespace())
        .collect();

    if digits.is_empty() {
        return Err("Enter a character budget.".to_string());
    }

    match digits.parse::<i64>() {
        Ok(budget) if budget >= 0 => Ok(budget),
        _ => Err("The character budget must be a whole number, zero or more.".to_string()),
    }
}

/// Formats a count with thousands separators: `1234567` → `1,234,567`.
pub(super) fn format_count(n: i64) -> String {
    let digits = n.unsigned_abs().to_string();
    let mut out = String::with_capacity(digits.len() + digits.len() / 3 + 1);
    if n < 0 {
        out.push('-');
    }
    for (i, c) in digits.chars().enumerate() {
        if i > 0 && (digits.len() - i) % 3 == 0 {
            out.push(',');
        }
        out.push(c);
    }
    out
}

/// Formats dollars with cents and thousands separators: `1234.5` → `$1,234.50`.
pub(super) fn format_usd(amount: f64) -> String {
    if !amount.is_finite() {
        return "$?".to_string();
    }
    let cents = (amount * 100.0).round() as i64;
    let sign = if cents < 0 { "-" } else { "" };
    let cents = cents.unsigned_abs();
    format!(
        "{sign}${}.{:02}",
        format_count((cents / 100) as i64),
        cents % 100
    )
}

/// What sending `chars` characters to Google Translate costs, in dollars.
pub(super) fn chars_cost_usd(chars: i64) -> f64 {
    chars as f64 / 1_000_000.0 * CONTENT_TRANSLATION_USD_PER_MILLION_CHARS
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn counts() {
        assert_eq!(format_count(0), "0");
        assert_eq!(format_count(999), "999");
        assert_eq!(format_count(1000), "1,000");
        assert_eq!(format_count(1234567), "1,234,567");
        assert_eq!(format_count(-1234), "-1,234");
    }

    #[test]
    fn dollars() {
        assert_eq!(format_usd(0.0), "$0.00");
        assert_eq!(format_usd(0.004), "$0.00");
        assert_eq!(format_usd(12.5), "$12.50");
        assert_eq!(format_usd(1234.567), "$1,234.57");
        assert_eq!(format_usd(f64::NAN), "$?");
    }

    #[test]
    fn budgets() {
        assert_eq!(parse_char_budget("1000000"), Ok(1_000_000));
        assert_eq!(parse_char_budget(" 1,000,000 "), Ok(1_000_000));
        assert_eq!(parse_char_budget("0"), Ok(0));
        assert!(parse_char_budget("").is_err());
        assert!(parse_char_budget("-5").is_err());
        assert!(parse_char_budget("1.5").is_err());
        assert!(parse_char_budget("abc").is_err());
    }

    #[test]
    fn language_order() {
        let selected: HashSet<String> = ["yi", "en", "iw", "xx"]
            .iter()
            .map(|code| code.to_string())
            .collect();
        assert_eq!(ordered_languages(&selected), vec!["en", "iw", "yi", "xx"]);
    }

    #[test]
    fn cost() {
        assert_eq!(
            chars_cost_usd(1_000_000),
            CONTENT_TRANSLATION_USD_PER_MILLION_CHARS
        );
    }
}
