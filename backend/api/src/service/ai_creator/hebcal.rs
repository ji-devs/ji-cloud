//! AR1 suggestions from Hebcal: the next holiday within 14 days and this and next week's
//! parsha, on the diaspora calendar (`i=off`). Cached in memory for 6 hours. Any failure gives
//! empty suggestions.

use chrono::{Duration as ChronoDuration, NaiveDate, Utc};
use serde::Deserialize;
use shared::domain::ai_creator::{HolidaySuggestion, ParshaSuggestion, SuggestionsResponse};
use std::{
    sync::Mutex,
    time::{Duration, Instant},
};

/// How long suggestions are cached
const CACHE_FOR: Duration = Duration::from_hours(6);
/// Holidays starting within this many days are offered
const HOLIDAY_WITHIN_DAYS: i64 = 14;

static CACHE: Mutex<Option<(Instant, NaiveDate, SuggestionsResponse)>> = Mutex::new(None);

/// One Hebcal item
#[derive(Deserialize, Debug, Clone)]
pub struct Item {
    /// "Chanukah: 3 Candles", "Parashat Vayeshev", …
    pub title: String,
    /// `YYYY-MM-DD`, or a date-time for candle lighting
    pub date: String,
    /// "holiday", "parashat", …
    #[serde(default)]
    pub category: String,
    /// "major", "minor", …
    #[serde(default)]
    pub subcat: Option<String>,
}

#[derive(Deserialize)]
struct HebcalResponse {
    #[serde(default)]
    items: Vec<Item>,
}

fn date_of(item: &Item) -> Option<NaiveDate> {
    NaiveDate::parse_from_str(item.date.get(..10)?, "%Y-%m-%d").ok()
}

/// A holiday's name for display and for the topic: cut at a colon, without a trailing day
/// number or "(CH''M)": "Chanukah: 3 Candles" → "Chanukah", "Pesach II" → "Pesach",
/// "Sukkot III (CH''M)" → "Sukkot".
#[must_use]
pub fn clean_holiday_name(title: &str) -> String {
    let name = title.split(':').next().unwrap_or(title).trim();
    let name = name.strip_suffix("(CH''M)").map_or(name, str::trim);
    let mut words: Vec<&str> = name.split_whitespace().collect();
    while words.len() > 1 {
        let last = words[words.len() - 1];
        let is_day = last.chars().all(|c| matches!(c, 'I' | 'V' | 'X'))
            || last.chars().all(|c| c.is_ascii_digit());
        if is_day {
            words.pop();
        } else {
            break;
        }
    }
    words.join(" ")
}

/// The parsha's name without "Parashat "
fn parsha_name(title: &str) -> String {
    title
        .strip_prefix("Parashat ")
        .unwrap_or(title)
        .trim()
        .to_owned()
}

/// Work out the suggestions from Hebcal's items, for `today`.
#[must_use]
pub fn suggestions_from(items: &[Item], today: NaiveDate) -> SuggestionsResponse {
    let holiday = items
        .iter()
        .filter(|item| item.category == "holiday")
        .filter(|item| {
            matches!(item.subcat.as_deref(), Some("major" | "minor"))
                && !item.title.starts_with("Erev")
        })
        .filter_map(|item| Some((item, date_of(item)?)))
        .filter(|(_, date)| *date >= today && (*date - today).num_days() <= HOLIDAY_WITHIN_DAYS)
        .min_by_key(|(_, date)| *date)
        .and_then(|(item, starts_on)| {
            let name = clean_holiday_name(&item.title);
            // A holiday already under way isn't offered: its first day is before today
            let first_day = items
                .iter()
                .filter(|other| {
                    other.category == "holiday"
                        && !other.title.starts_with("Erev")
                        && clean_holiday_name(&other.title) == name
                })
                .filter_map(date_of)
                .min()
                .unwrap_or(starts_on);
            if first_day < starts_on && first_day < today {
                return None;
            }
            let erev_date = items
                .iter()
                .filter(|other| other.title.starts_with("Erev"))
                .filter(|other| other.title.contains(name.as_str()))
                .filter_map(date_of)
                .find(|date| *date <= starts_on && (starts_on - *date).num_days() <= 1)
                // Chanukah's "1 Candle" item is already the evening it starts
                .unwrap_or(if item.title.contains("Candle") {
                    starts_on
                } else {
                    starts_on - ChronoDuration::days(1)
                });
            Some(HolidaySuggestion {
                name,
                starts_on,
                erev_date,
                days_until: (starts_on - today).num_days(),
            })
        });

    let mut parshiot = items
        .iter()
        .filter(|item| item.category == "parashat")
        .filter_map(|item| Some((parsha_name(&item.title), date_of(item)?)))
        .filter(|(_, date)| *date >= today)
        .collect::<Vec<_>>();
    parshiot.sort_by_key(|(_, date)| *date);
    let mut parshiot = parshiot
        .into_iter()
        .map(|(name, shabbat_date)| ParshaSuggestion { name, shabbat_date });

    SuggestionsResponse {
        holiday,
        parsha: parshiot.next(),
        next_parsha: parshiot.next(),
    }
}

/// A fixed sample for mock runs: Chanukah in 6 days, Vayeshev and Miketz
#[must_use]
pub fn sample(today: NaiveDate) -> SuggestionsResponse {
    SuggestionsResponse {
        holiday: Some(HolidaySuggestion {
            name: "Chanukah".into(),
            starts_on: today + ChronoDuration::days(6),
            erev_date: today + ChronoDuration::days(5),
            days_until: 6,
        }),
        parsha: Some(ParshaSuggestion {
            name: "Vayeshev".into(),
            shabbat_date: today + ChronoDuration::days(3),
        }),
        next_parsha: Some(ParshaSuggestion {
            name: "Miketz".into(),
            shabbat_date: today + ChronoDuration::days(10),
        }),
    }
}

/// The suggestions for today (UTC), from the cache or Hebcal
pub async fn suggestions() -> SuggestionsResponse {
    let today = Utc::now().date_naive();
    if let Some((at, day, cached)) = CACHE
        .lock()
        .unwrap_or_else(std::sync::PoisonError::into_inner)
        .clone()
    {
        if day == today && at.elapsed() < CACHE_FOR {
            return cached;
        }
    }
    let url = format!(
        "https://www.hebcal.com/hebcal?v=1&cfg=json&maj=on&min=on&mod=off&nx=off&ss=off&mf=off&c=off&s=on&i=off&start={today}&end={}",
        today + ChronoDuration::days(21)
    );
    let fetched = async {
        let client = reqwest::Client::builder()
            .timeout(Duration::from_secs(10))
            .build()
            .ok()?;
        let response = client.get(&url).send().await.ok()?;
        if !response.status().is_success() {
            log::warn!("Hebcal returned {}", response.status());
            return None;
        }
        response.json::<HebcalResponse>().await.ok()
    }
    .await;
    let Some(fetched) = fetched else {
        log::warn!("Hebcal failed; no AI Creator suggestions");
        return SuggestionsResponse::default();
    };
    let result = suggestions_from(&fetched.items, today);
    *CACHE
        .lock()
        .unwrap_or_else(std::sync::PoisonError::into_inner) =
        Some((Instant::now(), today, result.clone()));
    result
}

#[cfg(test)]
mod tests {
    use super::*;

    fn item(title: &str, date: &str, category: &str, subcat: Option<&str>) -> Item {
        Item {
            title: title.into(),
            date: date.into(),
            category: category.into(),
            subcat: subcat.map(Into::into),
        }
    }

    fn day(s: &str) -> NaiveDate {
        NaiveDate::parse_from_str(s, "%Y-%m-%d").unwrap()
    }

    #[test]
    fn names() {
        assert_eq!(clean_holiday_name("Chanukah: 3 Candles"), "Chanukah");
        assert_eq!(clean_holiday_name("Pesach II"), "Pesach");
        assert_eq!(clean_holiday_name("Sukkot III (CH''M)"), "Sukkot");
        assert_eq!(clean_holiday_name("Rosh Hashana 5787"), "Rosh Hashana");
        assert_eq!(clean_holiday_name("Purim"), "Purim");
    }

    #[test]
    fn holiday_and_parshiot() {
        let items = vec![
            item("Parashat Vayeshev", "2026-12-26", "parashat", None),
            item("Erev Chanukah", "2027-01-03", "holiday", Some("major")),
            item(
                "Chanukah: 1 Candle",
                "2027-01-03T16:30:00-05:00",
                "holiday",
                Some("major"),
            ),
            item(
                "Chanukah: 2 Candles",
                "2027-01-04",
                "holiday",
                Some("major"),
            ),
            item("Parashat Miketz", "2027-01-02", "parashat", None),
        ];
        let got = suggestions_from(&items, day("2026-12-21"));
        let holiday = got.holiday.unwrap();
        assert_eq!(holiday.name, "Chanukah");
        assert_eq!(holiday.starts_on, day("2027-01-03"));
        assert_eq!(holiday.erev_date, day("2027-01-03"));
        assert_eq!(holiday.days_until, 13);
        assert_eq!(got.parsha.unwrap().name, "Vayeshev");
        assert_eq!(got.next_parsha.unwrap().name, "Miketz");
    }

    #[test]
    fn holiday_too_far_or_under_way() {
        let items = vec![item("Purim", "2027-02-20", "holiday", Some("major"))];
        assert!(suggestions_from(&items, day("2026-12-21"))
            .holiday
            .is_none());
        // Chanukah started yesterday: not offered
        let items = vec![
            item("Chanukah: 1 Candle", "2026-12-20", "holiday", Some("major")),
            item(
                "Chanukah: 2 Candles",
                "2026-12-21",
                "holiday",
                Some("major"),
            ),
        ];
        assert!(suggestions_from(&items, day("2026-12-21"))
            .holiday
            .is_none());
        // modern / minor fasts aren't "major"/"minor"
        let items = vec![item("Yom HaShoah", "2026-12-25", "holiday", Some("modern"))];
        assert!(suggestions_from(&items, day("2026-12-21"))
            .holiday
            .is_none());
    }
}
