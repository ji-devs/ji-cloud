//! The debug route's answers (`/asset/edit/ai-creator/debug`): no API calls. Turns use the same
//! step rule as the server.

use chrono::{Duration, Local};
use shared::domain::{
    ai_creator::{
        AiCreatorJobId, BuildStatus, ChatRequest, ChatResponse, ChatStep, HolidaySuggestion,
        LatestQuestion, ParshaSuggestion, SourceResponse, SuggestionsResponse,
    },
    jig::{assess_review::SourceKind, JigId},
    meta::AgeRangeId,
    module::body::ThemeId,
};
use uuid::Uuid;

/// The job id the debug build uses
pub const JOB_ID: AiCreatorJobId = AiCreatorJobId::from_u128(0);

/// Three age ranges
pub fn age_ranges() -> Vec<(AgeRangeId, String)> {
    vec![
        (AgeRangeId(Uuid::from_u128(1)), "Kindergarten".into()),
        (AgeRangeId(Uuid::from_u128(2)), "Grades 3–5".into()),
        (AgeRangeId(Uuid::from_u128(3)), "Grades 6–8".into()),
    ]
}

/// Chanukah in 6 days, Vayeshev and Miketz
pub fn suggestions() -> SuggestionsResponse {
    let today = Local::now().date_naive();
    SuggestionsResponse {
        holiday: Some(HolidaySuggestion {
            name: "Chanukah".into(),
            starts_on: today + Duration::days(6),
            erev_date: today + Duration::days(5),
            days_until: 6,
        }),
        parsha: Some(ParshaSuggestion {
            name: "Vayeshev".into(),
            shabbat_date: today + Duration::days(3),
        }),
        next_parsha: Some(ParshaSuggestion {
            name: "Miketz".into(),
            shabbat_date: today + Duration::days(10),
        }),
    }
}

/// A chat turn: typed text becomes the topic (or the count, if it's a number)
pub fn chat(req: &ChatRequest) -> ChatResponse {
    let mut brief = req.brief.clone();
    if req.typed {
        let text = req.user_text.trim();
        if let Ok(count) = text.parse::<u8>() {
            brief.question_count = Some(count.clamp(5, 50));
        } else if brief.topic.is_none() && !text.is_empty() {
            brief.topic = Some(text.to_owned());
        }
    }
    let mut step = ChatStep::for_brief(&brief);
    // a lesson supports 12 questions in the mock
    if step == ChatStep::Count || brief.source_ids.is_empty() {
        brief.source_capacity = None;
    } else if brief.source_capacity.is_none() {
        brief.source_capacity = Some(12);
        step = ChatStep::for_brief(&brief);
    }
    if step == ChatStep::Ready && brief.theme.is_none() {
        let topic = brief.topic_text().to_lowercase();
        brief.theme = Some(
            if topic.contains("chanukah") || topic.contains("hanukkah") {
                ThemeId::IlluminatingHanukkah
            } else {
                ThemeId::Jigzi
            },
        );
    }
    let missing = brief.missing();
    ChatResponse {
        step,
        assistant_text: None,
        chips: Vec::new(),
        ready: missing.is_empty(),
        missing,
        recommended_count: (step == ChatStep::ShortLesson).then_some(12),
        theme_preview: if step == ChatStep::Ready {
            brief.theme
        } else {
            None
        },
        brief,
    }
}

/// A source that was read
pub fn source(name: &str, is_pdf: bool) -> SourceResponse {
    SourceResponse {
        source_id: Uuid::from_u128((js_sys::Math::random() * u64::MAX as f64) as u128),
        name: name.to_owned(),
        kind: if is_pdf {
            SourceKind::Pdf
        } else {
            SourceKind::Text
        },
        pages: is_pdf.then_some(3),
        chars: 4_000,
    }
}

/// The build's status after `calls` advance calls (fails once at the check when `fail`)
pub fn status(calls: u32, total: u32, fail: bool) -> BuildStatus {
    let batches = total.div_ceil(10);
    let (step, written) = match calls {
        0 => (1, 0),
        n if n <= batches => (2, (n * 10).min(total)),
        n if n == batches + 1 => (3, total),
        n if n == batches + 2 => (4, total),
        _ => (5, total),
    };
    let errored = fail && calls == batches + 1;
    let checked = !errored && calls > batches + 1;
    BuildStatus {
        jig_id: JigId(Uuid::from_u128(0)),
        step: if errored { 3 } else { step },
        questions_written: written,
        questions_checked: if checked { total } else { 0 },
        total,
        latest: (written.saturating_sub(5)..written)
            .map(|i| LatestQuestion {
                n: i + 1,
                question: format!("Sample question {}?", i + 1),
                answer: format!("Answer {}", i + 1),
            })
            .collect(),
        done: calls > batches + 3,
        error: errored.then(|| shared::domain::ai_creator::BuildError {
            code: "upstream".into(),
            saved_count: written,
        }),
        pages: Some(3),
        activities: 4,
        awaiting_review: false,
    }
}
