//! Omission pairs: for every exported type with a key serde may leave out, one fixture with each
//! such key absent and one with each present. Both are hand-written JSON literals that must
//! deserialize into the type and serialize back unchanged.

use serde::de::DeserializeOwned;
use serde::Serialize;
use serde_json::{json, Value};

use super::golden::{emit_only, wire_expect, Fixture, Typed};

pub struct Pair {
    /// defining path without `shared::`; only the `contract` target's coverage test reads it
    #[allow(dead_code)]
    pub rust: String,
    pub absent: Fixture,
    pub present: Fixture,
}

fn pair<T: Serialize + DeserializeOwned + Typed>(
    name: &str,
    absent: Value,
    present: Value,
) -> Pair {
    let full = std::any::type_name::<T>();
    let rust = full
        .split('<')
        .next()
        .unwrap_or(full)
        .trim_start_matches("shared::")
        .to_owned();
    let build = |suffix: &str, v: Value| {
        let name = format!("omit-{name}-{suffix}");
        let value: T = serde_json::from_value(v.clone())
            .unwrap_or_else(|e| panic!("{name}: does not deserialize: {e}"));
        wire_expect(&name, &value, v)
    };
    Pair {
        rust,
        absent: build("absent", absent),
        present: build("present", present),
    }
}

/// For types with a field that reads another form than it writes (a deserializer for a
/// comma-separated string, no serializer): `present_reads` is what goes in, `present` what serde
/// writes. Such a value does not round-trip, so the present fixture is pinned to its literal only.
fn pair_reads<T: Serialize + DeserializeOwned + Typed>(
    name: &str,
    absent: Value,
    present_reads: Value,
    present: Value,
) -> Pair {
    let mut p = pair::<T>(name, absent.clone(), absent);
    let fixture = format!("omit-{name}-present");
    let value: T = serde_json::from_value(present_reads)
        .unwrap_or_else(|e| panic!("{fixture}: does not deserialize: {e}"));
    p.present = emit_only(&fixture, &value, present);
    p
}

/// `base` with the keys of `extra` added.
fn plus(base: &Value, extra: Value) -> Value {
    let mut out = base.clone();
    let map = out.as_object_mut().expect("an object");
    for (k, v) in extra.as_object().expect("an object") {
        assert!(
            map.insert(k.clone(), v.clone()).is_none(),
            "{k} is already there"
        );
    }
    out
}

const ID1: &str = "00000000-0000-4000-8000-000000000001";
const ID2: &str = "00000000-0000-4000-8000-000000000002";

/// The types that gained keys for Assess & Review, search matches, tracing, word puzzles and
/// AI image editing: the present form is the absent one plus those keys.
fn feature_pairs() -> Vec<Pair> {
    const AT: &str = "2024-05-01T12:30:00Z";
    let jig_data = json!({
        "createdAt": AT, "lastEdited": null, "draftOrLive": "live", "displayName": "Chanukah review",
        "modules": [{ "id": ID1, "stable_id": ID2, "kind": "WordPuzzles", "is_complete": true }],
        "ageRanges": [ID1], "affiliations": [], "language": "en", "categories": [], "additionalResources": [],
        "description": "", "defaultPlayerSettings": { "direction": "ltr", "scoring": true, "dragAssist": false },
        "theme": "Chalkboard", "audioBackground": null,
        "audioEffects": { "feedbackPositive": [], "feedbackNegative": [] },
        "privacyLevel": "unlisted", "locked": false, "otherKeywords": "", "translatedKeywords": "",
        "translatedDescription": {}
    });
    let jig = json!({
        "id": ID1, "publishedAt": AT, "creatorId": ID1, "authorId": ID1, "authorName": "Teacher", "likes": 1,
        "plays": 2, "liveUpToDate": true, "jigData": jig_data, "isLiked": false,
        "adminData": { "rating": null, "blocked": false, "curated": false, "premium": false, "requiresSignature": false },
        "maxScore": 10, "shareUrl": "", "studentShareUrl": ""
    });
    let session = json!({ "modules": [], "visited": [ID2] });
    let matching_card = json!({ "failed_tries": 1 });
    let quiz_round = json!({ "card_index": 2, "failed_tries": 1 });
    let assist = json!({ "text": "Match the pairs", "audio": null });
    let editor_state = json!({ "step": "Two", "steps_completed": ["One"] });
    let card = |text: &str| json!({ "audio": null, "card_content": { "Text": text } });
    let cards = json!({
        "editor_state": editor_state, "instructions": assist, "feedback": assist, "mode": "WordsAndImages",
        "pairs": [[card("How many nights is Chanukah?"), card("Eight")]], "theme": "Chalkboard", "background": null
    });
    let puzzle = json!({
        "base": {
            "instructions": assist, "feedback": assist, "theme": "Chalkboard",
            "backgrounds": { "layer_1": null, "layer_2": null }, "stickers": []
        },
        "editor_state": editor_state, "mode": "WordSearch",
        "topic": { "text": "Chanukah", "age": "Ages7To9", "language": "English" },
        "words": [{
            "id": ID1, "text": "Eight", "origin": "Suggested", "image": null, "audio": null,
            "clue": { "text": "How many nights is Chanukah?", "origin": "Suggested", "image": null, "audio": null }
        }],
        "word_search": null, "crossword": null,
        "play_settings": {
            "directions": { "across": true, "down": true, "diagonal": false, "backwards": false },
            "word_list_shows": "Clues", "timer": "CountUp", "hints": true, "play_word_sound": true, "show_score": true,
            "crossword_input": "Keyboard", "check_answers": "AtTheEnd"
        }
    });
    let puzzle_topic = json!({ "text": "Chanukah", "age": "Ages7To9", "language": "Hebrew" });
    let clues_request =
        json!({ "topic": "Chanukah", "age": "Ages7To9", "language": "Hebrew", "words": ["נר"] });
    let service_call = json!({
        "service": "recraft", "operation": "remove_background", "summary": "Recraft: remove background", "cost_micro_usd": 10_000
    });
    let message = json!({ "text": "Make the hat blue" });
    let transform = json!({
        "translation": [0.0, 0.0, 0.0], "rotation": [0.0, 0.0, 0.0, 1.0], "scale": [1.0, 1.0, 1.0], "origin": [0.0, 0.0, 0.0]
    });
    let text =
        json!({ "value": "x", "transform": transform, "hover_animation": null, "hidden": null });
    let sprite = json!({
        "image": { "id": ID1, "lib": "User", "kind": "png" }, "transform": transform, "effects": [],
        "flip_horizontal": false, "flip_vertical": false, "hover_animation": null, "hidden": null
    });
    let cover_settings = json!({ "next": "Auto" });
    let poster_settings = json!({ "next": "ClickNext" });
    vec![
        pair::<shared::domain::module::body::_groups::design::Text>(
            "design-text",
            text.clone(),
            plus(
                &text,
                json!({ "link": "Finish", "audio": { "id": ID1, "lib": "User" } }),
            ),
        ),
        pair::<shared::domain::module::body::_groups::design::Sprite>(
            "design-sprite",
            sprite.clone(),
            plus(
                &sprite,
                json!({ "link": { "Module": ID2 }, "audio": { "id": ID1, "lib": "User" } }),
            ),
        ),
        pair::<shared::domain::module::body::cover::PlaySettings>(
            "cover-play-settings",
            cover_settings.clone(),
            plus(&cover_settings, json!({ "after_link": "Return" })),
        ),
        pair::<shared::domain::module::body::poster::PlaySettings>(
            "poster-play-settings",
            poster_settings.clone(),
            plus(&poster_settings, json!({ "after_link": "CarryOn" })),
        ),
        pair::<shared::domain::admin::UpdateImageGenerationSettingsRequest>(
            "update-image-generation-settings-request",
            json!({}),
            json!({"model": "Fast", "maxPerDay": 2, "maxTotalDollars": 3}),
        ),
        pair::<shared::domain::admin::UpdateSearchSettingsRequest>(
            "admin-update-search-settings-request",
            json!({}),
            json!({
                "contentTranslationEnabled": true, "contentTranslationLanguages": ["en", "iw"],
                "contentTranslationCharBudget": 5_000_000, "resetCharsUsed": true
            }),
        ),
        pair::<shared::domain::jig::JigData>(
            "jig-jig-data",
            jig_data.clone(),
            plus(
                &jig_data,
                json!({ "assessReview": { "reshuffle_every_play": false, "topic": "Chanukah" } }),
            ),
        ),
        pair::<shared::domain::jig::JigResponse>(
            "jig-jig-response",
            jig.clone(),
            plus(
                &jig,
                json!({
                    "snippet": "How many nights is <mark>Chanukah</mark>?",
                    "matchedActivity": { "moduleId": ID1, "position": 3, "kind": "WordPuzzles", "moreCount": 2 }
                }),
            ),
        ),
        pair::<shared::domain::jig::codes::JigPlaySession>(
            "jig-codes-jig-play-session",
            session.clone(),
            plus(
                &session,
                json!({ "seed": 3_735_928_559_u32, "deal": [{ "stable_module_id": ID2, "question_ids": [ID1] }] }),
            ),
        ),
        pair::<shared::domain::jig::codes::JigPlaySessionMatchingCard>(
            "jig-codes-jig-play-session-matching-card",
            matching_card.clone(),
            plus(&matching_card, json!({ "question_id": ID1 })),
        ),
        pair::<shared::domain::jig::codes::JigPlaySessionCardQuizRound>(
            "jig-codes-jig-play-session-card-quiz-round",
            quiz_round.clone(),
            plus(&quiz_round, json!({ "question_id": ID1 })),
        ),
        pair::<shared::domain::module::body::_groups::cards::BaseContent>(
            "cards-base-content",
            cards.clone(),
            plus(&cards, json!({ "question_ids": [ID1] })),
        ),
        pair::<shared::domain::module::body::word_puzzles::Content>(
            "word-puzzles-content",
            puzzle.clone(),
            plus(
                &puzzle,
                json!({ "assess_review": { "questions_per_play": 8, "ai_mode": "Crossword" } }),
            ),
        ),
        pair::<shared::domain::module::body::word_puzzles::Topic>(
            "word-puzzles-topic",
            puzzle_topic.clone(),
            plus(&puzzle_topic, json!({ "clue_language": "English" })),
        ),
        pair::<shared::domain::word_puzzles::SuggestCluesRequest>(
            "word-puzzles-suggest-clues-request",
            clues_request.clone(),
            plus(&clues_request, json!({ "clue_language": "English" })),
        ),
        pair::<shared::domain::image::ai_edit::ImageAiServiceCall>(
            "image-ai-edit-image-ai-service-call",
            service_call.clone(),
            plus(&service_call, json!({ "prompt": "A blue hat" })),
        ),
        pair::<shared::domain::image::user::UserImageCreateRequest>(
            "image-user-create-request",
            json!({ "size": "Sticker" }),
            json!({ "size": "Sticker", "background": true, "name": "text" }),
        ),
        pair::<shared::domain::image::ai_edit::ImageAiMessageRequest>(
            "image-ai-edit-image-ai-message-request",
            message.clone(),
            plus(
                &message,
                json!({ "mask_png_base64": "iVBORw0KGgo=", "base_variation_id": ID2 }),
            ),
        ),
        pair::<shared::domain::tracing_alphabet::TracingAlphabetUpdateRequest>(
            "tracing-alphabet-update-request",
            json!({}),
            json!({ "name": "Yiddish", "direction": "rtl", "has_case": false }),
        ),
    ]
}

pub fn all() -> Vec<Pair> {
    let mut out = base_pairs();
    out.extend(feature_pairs());
    out
}

#[allow(clippy::too_many_lines)]
fn base_pairs() -> Vec<Pair> {
    vec![
        pair::<shared::domain::additional_resource::AdditionalResourceUpdateRequest>(
            "additional-resource-additional-resource-update-request",
            json!({}),
            json!({"jigId": "00000000-0000-4000-8000-000000000001", "displayName": "text", "resourceTypeId": "00000000-0000-4000-8000-000000000001", "imageId": "00000000-0000-4000-8000-000000000001"}),
        ),
        pair::<shared::domain::admin::SearchSchoolsParams>(
            "admin-search-schools-params",
            json!({"page": 2, "page_limit": 2}),
            json!({"q": "text", "verified": true, "page": 2, "page_limit": 2}),
        ),
        pair::<shared::domain::billing::Subscription>(
            "billing-subscription",
            json!({"subscription_id": "00000000-0000-4000-8000-000000000001", "stripe_subscription_id": "text", "subscription_plan_type": "individual-basic-monthly", "auto_renew": true, "status": "Inactive", "is_trial": true, "current_period_end": "2024-05-01T12:30:00Z", "account_id": "00000000-0000-4000-8000-000000000001", "latest_invoice_id": null, "amount_due_in_cents": null, "price": 2, "applied_coupon": null, "created_at": "2024-05-01T12:30:00Z"}),
            json!({"subscription_id": "00000000-0000-4000-8000-000000000001", "stripe_subscription_id": "text", "subscription_plan_type": "individual-basic-monthly", "auto_renew": true, "status": "Inactive", "is_trial": true, "current_period_end": "2024-05-01T12:30:00Z", "account_id": "00000000-0000-4000-8000-000000000001", "latest_invoice_id": "text", "amount_due_in_cents": 2, "price": 2, "applied_coupon": {"coupon_name": "text", "coupon_percent": 0.5, "coupon_from": "2024-05-01T12:30:00Z", "coupon_to": "2024-05-01T12:30:00Z"}, "created_at": "2024-05-01T12:30:00Z", "updated_at": "2024-05-01T12:30:00Z"}),
        ),
        pair::<shared::domain::billing::AppliedCoupon>(
            "billing-applied-coupon",
            json!({"coupon_name": "text", "coupon_from": "2024-05-01T12:30:00Z"}),
            json!({"coupon_name": "text", "coupon_percent": 0.5, "coupon_from": "2024-05-01T12:30:00Z", "coupon_to": "2024-05-01T12:30:00Z"}),
        ),
        pair::<shared::domain::billing::UpdateSubscriptionRecord>(
            "billing-update-subscription-record",
            json!({"stripe_subscription_id": "text", "subscription_plan_id": "00000000-0000-4000-8000-000000000001"}),
            json!({"stripe_subscription_id": "text", "subscription_plan_id": "00000000-0000-4000-8000-000000000001", "status": "Inactive", "current_period_end": "2024-05-01T12:30:00Z", "latest_invoice_id": "text", "is_trial": true, "price": 2, "coupon_name": "text", "coupon_percent": 0.5, "coupon_from": "2024-05-01T12:30:00Z", "coupon_to": "2024-05-01T12:30:00Z"}),
        ),
        pair::<shared::domain::billing::Account>(
            "billing-account",
            json!({"account_id": "00000000-0000-4000-8000-000000000001", "account_type": "Individual", "created_at": "2024-05-01T12:30:00Z"}),
            json!({"account_id": "00000000-0000-4000-8000-000000000001", "account_type": "Individual", "stripe_customer_id": "text", "payment_method": {"stripe_payment_method_id": "text", "payment_method_type": "ApplePay"}, "subscription": {"subscription_id": "00000000-0000-4000-8000-000000000001", "stripe_subscription_id": "text", "subscription_plan_type": "individual-basic-monthly", "auto_renew": true, "status": "Inactive", "is_trial": true, "current_period_end": "2024-05-01T12:30:00Z", "account_id": "00000000-0000-4000-8000-000000000001", "latest_invoice_id": "text", "amount_due_in_cents": 2, "price": 2, "applied_coupon": {"coupon_name": "text", "coupon_percent": 0.5, "coupon_from": "2024-05-01T12:30:00Z", "coupon_to": "2024-05-01T12:30:00Z"}, "created_at": "2024-05-01T12:30:00Z", "updated_at": "2024-05-01T12:30:00Z"}, "created_at": "2024-05-01T12:30:00Z", "updated_at": "2024-05-01T12:30:00Z"}),
        ),
        pair::<shared::domain::billing::School>(
            "billing-school",
            json!({"id": "00000000-0000-4000-8000-000000000001", "school_name": "text", "email": "text", "account_id": "00000000-0000-4000-8000-000000000001", "created_at": "2024-05-01T12:30:00Z"}),
            json!({"id": "00000000-0000-4000-8000-000000000001", "school_name": "text", "location": {"k": 1}, "email": "text", "description": "text", "profile_image": "00000000-0000-4000-8000-000000000001", "website": "text", "organization_type": "text", "account_id": "00000000-0000-4000-8000-000000000001", "created_at": "2024-05-01T12:30:00Z", "updated_at": "2024-05-01T12:30:00Z"}),
        ),
        pair::<shared::domain::billing::AdminSchool>(
            "billing-admin-school",
            json!({"id": "00000000-0000-4000-8000-000000000001", "school_name": "text", "internal_school_name": null, "verified": true, "email": "text", "account_id": "00000000-0000-4000-8000-000000000001", "created_at": "2024-05-01T12:30:00Z"}),
            json!({"id": "00000000-0000-4000-8000-000000000001", "school_name": "text", "internal_school_name": {"id": "00000000-0000-4000-8000-000000000001", "name": "text"}, "verified": true, "location": {"k": 1}, "email": "text", "description": "text", "profile_image": "00000000-0000-4000-8000-000000000001", "website": "text", "organization_type": "text", "account_id": "00000000-0000-4000-8000-000000000001", "created_at": "2024-05-01T12:30:00Z", "updated_at": "2024-05-01T12:30:00Z"}),
        ),
        pair::<shared::domain::billing::CreateSchoolAccountRequest>(
            "billing-create-school-account-request",
            json!({"name": "text", "email": "text"}),
            json!({"name": "text", "email": "text", "location": {"k": 1}, "description": "text", "profile_image": "00000000-0000-4000-8000-000000000001", "website": "text", "organization_type": "text"}),
        ),
        pair::<shared::domain::billing::UpdateSchoolAccountRequest>(
            "billing-update-school-account-request",
            json!({}),
            json!({"email": "text", "school_name": "text", "location": {"k": 1}, "description": "text", "profile_image": "00000000-0000-4000-8000-000000000001", "website": "text", "organization_type": "text"}),
        ),
        pair::<shared::domain::billing::UpgradeSubscriptionPlanRequest>(
            "billing-upgrade-subscription-plan-request",
            json!({"plan_type": "individual-basic-monthly"}),
            json!({"plan_type": "individual-basic-monthly", "promotion_code": "text"}),
        ),
        pair::<shared::domain::category::Category>(
            "category-category",
            json!({"id": "00000000-0000-4000-8000-000000000001", "user_scopes": ["Admin"], "name": "text", "created_at": "2024-05-01T12:30:00Z", "updated_at": null}),
            json!({"id": "00000000-0000-4000-8000-000000000001", "user_scopes": ["Admin"], "name": "text", "children": [{"id": "00000000-0000-4000-8000-000000000001", "user_scopes": ["Admin"], "name": "text", "children": [{"id": "00000000-0000-4000-8000-000000000001", "user_scopes": [], "name": "text", "created_at": "2024-05-01T12:30:00Z", "updated_at": "2024-05-01T12:30:00Z"}], "created_at": "2024-05-01T12:30:00Z", "updated_at": "2024-05-01T12:30:00Z"}], "created_at": "2024-05-01T12:30:00Z", "updated_at": "2024-05-01T12:30:00Z"}),
        ),
        pair::<shared::domain::category::UpdateCategoryRequest>(
            "category-update-category-request",
            json!({"name": null, "index": null}),
            json!({"name": "text", "parent_id": "00000000-0000-4000-8000-000000000001", "index": 2, "user_scopes": ["Admin"]}),
        ),
        pair::<shared::domain::circle::CircleUpdateRequest>(
            "circle-circle-update-request",
            json!({}),
            json!({"displayName": "text", "description": "text", "image": "00000000-0000-4000-8000-000000000001"}),
        ),
        pair::<shared::domain::circle::CircleBrowseQuery>(
            "circle-circle-browse-query",
            json!({}),
            json!({"creatorId": "me", "users": "00000000-0000-4000-8000-000000000001", "page": 2, "pageLimit": 2, "orderBy": "memberCount"}),
        ),
        pair::<shared::domain::circle::CircleSearchQuery>(
            "circle-circle-search-query",
            json!({}),
            json!({"q": "text", "page": 2, "creatorId": "me", "creatorName": "text", "pageLimit": 2}),
        ),
        pair::<shared::domain::circle::BrowseMembersQuery>(
            "circle-browse-members-query",
            json!({}),
            json!({"admin": true}),
        ),
        pair::<shared::domain::course::unit::CourseUnitUpdateRequest>(
            "unit-course-unit-update-request",
            json!({"index": null}),
            json!({"displayName": "text", "description": "text", "imageId": "00000000-0000-4000-8000-000000000001", "index": 2}),
        ),
        pair::<shared::domain::course::CourseCreateRequest>(
            "course-course-create-request",
            json!({"displayName": "text", "description": "text", "language": "text"}),
            json!({"displayName": "text", "description": "text", "language": "text", "categories": ["00000000-0000-4000-8000-000000000001"]}),
        ),
        pair::<shared::domain::course::CourseUpdateDraftDataRequest>(
            "course-course-update-draft-data-request",
            json!({}),
            json!({"displayName": "text", "authorId": "00000000-0000-4000-8000-000000000001", "description": "text", "duration": 2, "language": "text", "privacyLevel": "public", "otherKeywords": "text", "categories": ["00000000-0000-4000-8000-000000000001"], "units": ["00000000-0000-4000-8000-000000000001"]}),
        ),
        pair_reads::<shared::domain::course::CourseBrowseQuery>(
            "course-course-browse-query",
            json!({}),
            json!({"isPublished": true, "authorId": "me", "page": 2, "draftOrLive": "draft", "privacyLevel": "public", "blocked": true, "pageLimit": 2, "resourceTypes": "00000000-0000-4000-8000-000000000001", "orderBy": "playCount"}),
            json!({"isPublished": true, "authorId": "me", "page": 2, "draftOrLive": "draft", "privacyLevel": "public", "blocked": true, "pageLimit": 2, "resourceTypes": "00000000-0000-4000-8000-000000000001", "orderBy": "playCount"}),
        ),
        pair_reads::<shared::domain::course::CourseSearchQuery>(
            "course-course-search-query",
            json!({}),
            json!({"q": "text", "page": 2, "language": "text", "isPublished": true, "authorId": "me", "authorName": "text", "otherKeywords": "text", "translatedKeywords": "text", "privacyLevel": "public", "blocked": true, "pageLimit": 2, "resourceTypes": "00000000-0000-4000-8000-000000000001", "categories": "00000000-0000-4000-8000-000000000001"}),
            json!({"q": "text", "page": 2, "language": "text", "isPublished": true, "authorId": "me", "authorName": "text", "otherKeywords": "text", "translatedKeywords": "text", "privacyLevel": "public", "blocked": true, "pageLimit": 2, "resourceTypes": "00000000-0000-4000-8000-000000000001", "categories": "00000000-0000-4000-8000-000000000001"}),
        ),
        pair::<shared::domain::course::CourseUpdateAdminDataRequest>(
            "course-course-update-admin-data-request",
            json!({}),
            json!({"rating": "one", "blocked": true, "curated": true, "premium": true, "requiresSignature": true}),
        ),
        pair::<shared::domain::html_package::HtmlPackageCreateRequest>(
            "html-package-create-request",
            json!({ "name": "Maze", "files": [{ "path": "index.html", "size": 5 }] }),
            json!({ "name": "Maze", "files": [], "zipSize": 5 }),
        ),
        pair::<shared::domain::html_package::AdminHtmlPackageListQuery>(
            "html-package-admin-html-package-list-query",
            json!({}),
            json!({"status": "rejected", "page": 1}),
        ),
        pair::<shared::domain::image::user::UserImageListQuery>(
            "user-user-image-list-query",
            json!({}),
            json!({"kind": "Canvas", "q": "text", "after": "00000000-0000-4000-8000-000000000001"}),
        ),
        pair::<shared::domain::image::ImageUpdateRequest>(
            "image-image-update-request",
            json!({"name": null, "description": null, "is_premium": null, "styles": null, "age_ranges": null, "affiliations": null, "categories": null, "tags": null}),
            json!({"name": "text", "description": "text", "is_premium": true, "publish_at": {"At": "2024-05-01T12:30:00Z"}, "styles": ["00000000-0000-4000-8000-000000000001"], "age_ranges": ["00000000-0000-4000-8000-000000000001"], "affiliations": ["00000000-0000-4000-8000-000000000001"], "categories": ["00000000-0000-4000-8000-000000000001"], "tags": [2]}),
        ),
        pair::<shared::domain::image::recent::UserRecentImageUpsertRequest>(
            "image-recent-user-recent-image-upsert-request",
            json!({"id": "00000000-0000-4000-8000-000000000001", "library": "User", "kind": "png"}),
            json!({"id": "00000000-0000-4000-8000-000000000001", "library": "User", "kind": "png", "used_as": "Picture"}),
        ),
        pair::<shared::domain::image::recent::UserRecentImageListRequest>(
            "image-recent-user-recent-image-list-request",
            json!({"limit": 2}),
            json!({"limit": 2, "used_as": "Background"}),
        ),
        pair::<shared::domain::image::ImageSearchQuery>(
            "image-image-search-query",
            json!({"q": "text"}),
            json!({"q": "text", "size": "Canvas", "page": 2, "styles": "00000000-0000-4000-8000-000000000001", "ageRanges": "00000000-0000-4000-8000-000000000001", "affiliations": "00000000-0000-4000-8000-000000000001", "categories": "00000000-0000-4000-8000-000000000001", "tags": "3", "tagsPriority": "3", "isPremium": true, "isPublished": true, "pageLimit": 2}),
        ),
        pair::<shared::domain::image::ImageBrowseQuery>(
            "image-image-browse-query",
            json!({}),
            json!({"isPublished": true, "size": "Canvas", "page": 2, "pageLimit": 2}),
        ),
        pair::<shared::domain::jig::codes::JigCodeListRequest>(
            "codes-jig-code-list-request",
            json!({}),
            json!({"jigId": "00000000-0000-4000-8000-000000000001"}),
        ),
        pair::<shared::domain::jig::curation::JigCurationUpdateRequest>(
            "curation-jig-curation-update-request",
            json!({}),
            json!({"displayName": true, "language": true, "goals": true, "categories": true, "description": true, "ageRanges": true, "affiliations": true, "additionalResources": true, "curationStatus": "new"}),
        ),
        pair::<shared::domain::jig::report::JigReport>(
            "report-jig-report",
            json!({"id": "00000000-0000-4000-8000-000000000001", "jigId": "00000000-0000-4000-8000-000000000001", "reportType": "offensive", "createdAt": "2024-05-01T12:30:00Z"}),
            json!({"id": "00000000-0000-4000-8000-000000000001", "jigId": "00000000-0000-4000-8000-000000000001", "reportType": "offensive", "reporterId": "00000000-0000-4000-8000-000000000001", "reporterName": "text", "reporterEmail": "text", "createdAt": "2024-05-01T12:30:00Z"}),
        ),
        pair::<shared::domain::jig::JigCreateRequest>(
            "jig-jig-create-request",
            json!({"displayName": "text", "language": "text", "description": "text", "defaultPlayerSettings": {"direction": "ltr", "scoring": true, "dragAssist": true}}),
            json!({"displayName": "text", "ageRanges": ["00000000-0000-4000-8000-000000000001"], "affiliations": ["00000000-0000-4000-8000-000000000001"], "language": "text", "categories": ["00000000-0000-4000-8000-000000000001"], "description": "text", "defaultPlayerSettings": {"direction": "ltr", "scoring": true, "dragAssist": true}}),
        ),
        pair::<shared::domain::jig::JigUpdateAdminDataRequest>(
            "jig-jig-update-admin-data-request",
            json!({}),
            json!({"rating": "one", "blocked": true, "curated": true, "premium": true, "requiresSignature": true}),
        ),
        pair::<shared::domain::jig::JigUpdateDraftDataRequest>(
            "jig-jig-update-draft-data-request",
            json!({}),
            json!({"displayName": "text", "language": "text", "categories": ["00000000-0000-4000-8000-000000000001"], "ageRanges": ["00000000-0000-4000-8000-000000000001"], "affiliations": ["00000000-0000-4000-8000-000000000001"], "authorId": "00000000-0000-4000-8000-000000000001", "description": "text", "defaultPlayerSettings": {"direction": "ltr", "scoring": true, "dragAssist": true}, "theme": "Blank", "audioBackground": "funForKids", "audioEffects": {"feedbackPositive": ["correct"], "feedbackNegative": ["bang"]}, "privacyLevel": "public", "otherKeywords": "text"}),
        ),
        pair_reads::<shared::domain::jig::JigBrowseQuery>(
            "jig-jig-browse-query",
            json!({}),
            json!({"isPublished": true, "authorId": "me", "page": 2, "draftOrLive": "draft", "privacyLevel": "public", "blocked": true, "pageLimit": 2, "resourceTypes": "00000000-0000-4000-8000-000000000001", "orderBy": "createdAt", "builtWithAiCreator": true}),
            json!({"isPublished": true, "authorId": "me", "page": 2, "draftOrLive": "draft", "privacyLevel": "public", "blocked": true, "pageLimit": 2, "resourceTypes": "00000000-0000-4000-8000-000000000001", "orderBy": "createdAt", "builtWithAiCreator": true}),
        ),
        pair_reads::<shared::domain::jig::JigSearchQuery>(
            "jig-jig-search-query",
            json!({}),
            json!({"q": "text", "page": 2, "language": "text", "ageRanges": "00000000-0000-4000-8000-000000000001", "affiliations": "00000000-0000-4000-8000-000000000001", "resourceTypes": "00000000-0000-4000-8000-000000000001", "categories": "00000000-0000-4000-8000-000000000001", "isPublished": true, "authorId": "me", "authorName": "text", "otherKeywords": "text", "translatedKeywords": "text", "privacyLevel": "public", "blocked": true, "pageLimit": 2, "isRated": true}),
            json!({"q": "text", "page": 2, "language": "text", "ageRanges": "00000000-0000-4000-8000-000000000001", "affiliations": "00000000-0000-4000-8000-000000000001", "resourceTypes": "00000000-0000-4000-8000-000000000001", "categories": "00000000-0000-4000-8000-000000000001", "isPublished": true, "authorId": "me", "authorName": "text", "otherKeywords": "text", "translatedKeywords": "text", "privacyLevel": "public", "blocked": true, "pageLimit": 2, "isRated": true}),
        ),
        pair::<shared::domain::jig::ListLikedRequest>(
            "jig-list-liked-request",
            json!({}),
            json!({"page": 2, "pageLimit": 2}),
        ),
        pair::<shared::domain::jig::ListPlayedRequest>(
            "jig-list-played-request",
            json!({}),
            json!({"page": 2, "pageLimit": 2}),
        ),
        pair::<shared::domain::locale::ListEntryQuery>(
            "locale-list-entry-query",
            json!({}),
            json!({"bundles": "00000000-0000-4000-8000-000000000001", "groupBy": "bundle"}),
        ),
        pair::<shared::domain::locale::UpdateEntryRequest>(
            "locale-update-entry-request",
            json!({}),
            json!({"bundleId": "00000000-0000-4000-8000-000000000001", "section": "text", "itemKindId": "00000000-0000-4000-8000-000000000001", "english": "text", "hebrew": "text", "status": "approved", "zeplinReference": "text", "comments": "text", "inApp": true, "inElement": true, "inMock": true}),
        ),
        pair::<shared::domain::module::body::drag_drop::Content>(
            "drag-drop-content",
            json!({"instructions": {"text": "text", "audio": {"id": "00000000-0000-4000-8000-000000000001", "lib": "Global"}}, "theme": "Blank", "backgrounds": {"layer_1": {"Color": {"r": 1, "g": 2, "b": 3, "a": 4}}, "layer_2": {"Color": {"r": 1, "g": 2, "b": 3, "a": 4}}}, "items": [{"sticker": {"Sprite": {"image": {"id": "00000000-0000-4000-8000-000000000001", "lib": "Global", "kind": "png"}, "transform": {"translation": [1.5, 1.5, 1.5], "rotation": [1.5, 1.5, 1.5, 1.5], "scale": [1.5, 1.5, 1.5], "origin": [1.5, 1.5, 1.5]}, "effects": [], "flip_horizontal": true, "flip_vertical": true, "hover_animation": "Grow", "hidden": {"OnClick": "Appear"}}}, "kind": "Static"}], "editor_state": {"step": "One", "steps_completed": ["One"]}, "mode": "SettingTable", "target_areas": [{"trace": {"transform": {"translation": [1.5, 1.5, 1.5], "rotation": [1.5, 1.5, 1.5, 1.5], "scale": [1.5, 1.5, 1.5], "origin": [1.5, 1.5, 1.5]}, "shape": {"Rect": [1.5, 1.5]}, "kind": "Wrong", "audio": {"id": "00000000-0000-4000-8000-000000000001", "lib": "Global"}, "text": "text"}}], "play_settings": {"time_limit": 2, "hint": "None"}, "feedback": {"text": "text", "audio": {"id": "00000000-0000-4000-8000-000000000001", "lib": "Global"}}}),
            json!({"instructions": {"text": "text", "audio": {"id": "00000000-0000-4000-8000-000000000001", "lib": "Global"}}, "theme": "Blank", "backgrounds": {"layer_1": {"Color": {"r": 1, "g": 2, "b": 3, "a": 4}}, "layer_2": {"Color": {"r": 1, "g": 2, "b": 3, "a": 4}}}, "items": [{"sticker": {"Sprite": {"image": {"id": "00000000-0000-4000-8000-000000000001", "lib": "Global", "kind": "png"}, "transform": {"translation": [1.5, 1.5, 1.5], "rotation": [1.5, 1.5, 1.5, 1.5], "scale": [1.5, 1.5, 1.5], "origin": [1.5, 1.5, 1.5]}, "effects": [], "flip_horizontal": true, "flip_vertical": true, "hover_animation": "Grow", "hidden": {"OnClick": "Appear"}}}, "kind": "Static"}], "item_targets": [{"sticker_idx": 2, "transform": {"translation": [1.5, 1.5, 1.5], "rotation": [1.5, 1.5, 1.5, 1.5], "scale": [1.5, 1.5, 1.5], "origin": [1.5, 1.5, 1.5]}, "trace_idx": 2}], "editor_state": {"step": "One", "steps_completed": ["One"]}, "mode": "SettingTable", "target_areas": [{"trace": {"transform": {"translation": [1.5, 1.5, 1.5], "rotation": [1.5, 1.5, 1.5, 1.5], "scale": [1.5, 1.5, 1.5], "origin": [1.5, 1.5, 1.5]}, "shape": {"Rect": [1.5, 1.5]}, "kind": "Wrong", "audio": {"id": "00000000-0000-4000-8000-000000000001", "lib": "Global"}, "text": "text"}}], "play_settings": {"time_limit": 2, "hint": "None"}, "feedback": {"text": "text", "audio": {"id": "00000000-0000-4000-8000-000000000001", "lib": "Global"}}}),
        ),
        pair::<shared::domain::module::body::legacy::activity::SaySomething>(
            "activity-say-something",
            json!({"advance_trigger": "audio_end"}),
            json!({"advance_trigger": "audio_end", "audio_filename": "text", "advance_index": 2}),
        ),
        pair::<shared::domain::module::body::legacy::activity::Soundboard>(
            "activity-soundboard",
            json!({"one_at_a_time": true, "show_hints": true, "items": [{"audio_filename": "text", "text": "text", "jump_index": 2, "hotspot": {"shape": {"Rect": [1.5, 1.5]}, "transform_matrix": [1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5]}}]}),
            json!({"audio_filename": "text", "bg_audio_filename": "text", "highlight_color": "text", "one_at_a_time": true, "show_hints": true, "items": [{"audio_filename": "text", "text": "text", "jump_index": 2, "hotspot": {"shape": {"Rect": [1.5, 1.5]}, "transform_matrix": [1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5]}}]}),
        ),
        pair::<shared::domain::module::body::legacy::activity::SoundboardItem>(
            "activity-soundboard-item",
            json!({"hotspot": {"shape": {"Rect": [1.5, 1.5]}, "transform_matrix": [1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5]}}),
            json!({"audio_filename": "text", "text": "text", "jump_index": 2, "hotspot": {"shape": {"Rect": [1.5, 1.5]}, "transform_matrix": [1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5]}}),
        ),
        pair::<shared::domain::module::body::legacy::activity::Video>(
            "activity-video",
            json!({"src": {"youtube": "text"}}),
            json!({"transform_matrix": [1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5], "src": {"youtube": "text"}, "range": [1.5, 1.5]}),
        ),
        pair::<shared::domain::module::body::legacy::activity::Puzzle>(
            "activity-puzzle",
            json!({"fly_back_to_origin": true, "show_preview": true, "show_hints": true, "theme": "regular", "items": [{"audio_filename": "text", "hotspot": {"shape": {"Rect": [1.5, 1.5]}, "transform_matrix": [1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5]}}]}),
            json!({"audio_filename": "text", "jump_index": 2, "fly_back_to_origin": true, "show_preview": true, "show_hints": true, "theme": "regular", "items": [{"audio_filename": "text", "hotspot": {"shape": {"Rect": [1.5, 1.5]}, "transform_matrix": [1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5]}}]}),
        ),
        pair::<shared::domain::module::body::legacy::activity::PuzzleItem>(
            "activity-puzzle-item",
            json!({"hotspot": {"shape": {"Rect": [1.5, 1.5]}, "transform_matrix": [1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5]}}),
            json!({"audio_filename": "text", "hotspot": {"shape": {"Rect": [1.5, 1.5]}, "transform_matrix": [1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5]}}),
        ),
        pair::<shared::domain::module::body::legacy::activity::TalkType>(
            "activity-talk-type",
            json!({"show_hints": true, "items": [{"texts": ["text"], "audio_filename": "text", "answer_kind": "text", "input_language": "text", "hotspot": {"shape": {"Rect": [1.5, 1.5]}, "transform_matrix": [1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5]}}]}),
            json!({"audio_filename": "text", "jump_index": 2, "show_hints": true, "items": [{"texts": ["text"], "audio_filename": "text", "answer_kind": "text", "input_language": "text", "hotspot": {"shape": {"Rect": [1.5, 1.5]}, "transform_matrix": [1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5]}}]}),
        ),
        pair::<shared::domain::module::body::legacy::activity::TalkTypeItem>(
            "activity-talk-type-item",
            json!({"answer_kind": "text", "hotspot": {"shape": {"Rect": [1.5, 1.5]}, "transform_matrix": [1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5]}}),
            json!({"texts": ["text"], "audio_filename": "text", "answer_kind": "text", "input_language": "text", "hotspot": {"shape": {"Rect": [1.5, 1.5]}, "transform_matrix": [1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5]}}),
        ),
        pair::<shared::domain::module::body::legacy::activity::Hotspot>(
            "activity-hotspot",
            json!({"shape": {"Rect": [1.5, 1.5]}}),
            json!({"shape": {"Rect": [1.5, 1.5]}, "transform_matrix": [1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5]}),
        ),
        pair::<shared::domain::module::body::legacy::design::Sticker>(
            "design-sticker",
            json!({"filename": "text", "transform_matrix": [1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5], "hide": true, "kind": "background"}),
            json!({"filename": "text", "transform_matrix": [1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5], "hide": true, "hide_toggle": "once", "animation": {"once": true, "tap": true}, "audio_filename": "text", "override_size": [1.5, 1.5], "kind": "background"}),
        ),
        pair::<shared::domain::module::body::legacy::slide::Slide>(
            "slide-slide",
            json!({"image_full": "text", "design": {"bgs": ["text"], "stickers": [{"filename": "text", "transform_matrix": [1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5], "hide": true, "hide_toggle": "once", "animation": {"once": true, "tap": true}, "audio_filename": "text", "override_size": [1.5, 1.5], "kind": "background"}]}}),
            json!({"image_full": "text", "design": {"bgs": ["text"], "stickers": [{"filename": "text", "transform_matrix": [1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5], "hide": true, "hide_toggle": "once", "animation": {"once": true, "tap": true}, "audio_filename": "text", "override_size": [1.5, 1.5], "kind": "background"}]}, "activity": {"ask_questions": {"items": [{"question_filename": "text", "answer_filename": "text", "wrong_filename": "text", "hotspot": {"shape": {"Rect": [1.5, 1.5]}, "transform_matrix": [1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5]}}]}}}),
        ),
        pair::<shared::domain::playlist::PlaylistCreateRequest>(
            "playlist-playlist-create-request",
            json!({"displayName": "text", "description": "text", "language": "text"}),
            json!({"displayName": "text", "description": "text", "ageRanges": ["00000000-0000-4000-8000-000000000001"], "affiliations": ["00000000-0000-4000-8000-000000000001"], "language": "text", "categories": ["00000000-0000-4000-8000-000000000001"]}),
        ),
        pair::<shared::domain::playlist::PlaylistUpdateDraftDataRequest>(
            "playlist-playlist-update-draft-data-request",
            json!({}),
            json!({"displayName": "text", "authorId": "00000000-0000-4000-8000-000000000001", "description": "text", "language": "text", "privacyLevel": "public", "otherKeywords": "text", "categories": ["00000000-0000-4000-8000-000000000001"], "ageRanges": ["00000000-0000-4000-8000-000000000001"], "affiliations": ["00000000-0000-4000-8000-000000000001"], "items": ["00000000-0000-4000-8000-000000000001"]}),
        ),
        pair_reads::<shared::domain::playlist::PlaylistBrowseQuery>(
            "playlist-playlist-browse-query",
            json!({}),
            json!({"isPublished": true, "authorId": "me", "page": 2, "draftOrLive": "draft", "privacyLevel": "public", "pageLimit": 2, "resourceTypes": "00000000-0000-4000-8000-000000000001", "orderBy": "createdAt"}),
            json!({"isPublished": true, "authorId": "me", "page": 2, "draftOrLive": "draft", "privacyLevel": "public", "pageLimit": 2, "resourceTypes": "00000000-0000-4000-8000-000000000001", "orderBy": "createdAt"}),
        ),
        pair_reads::<shared::domain::playlist::PlaylistSearchQuery>(
            "playlist-playlist-search-query",
            json!({}),
            json!({"q": "text", "page": 2, "language": "text", "isPublished": true, "authorId": "me", "authorName": "text", "otherKeywords": "text", "translatedKeywords": "text", "privacyLevel": "public", "pageLimit": 2, "ageRanges": "00000000-0000-4000-8000-000000000001", "affiliations": "00000000-0000-4000-8000-000000000001", "resourceTypes": "00000000-0000-4000-8000-000000000001", "categories": "00000000-0000-4000-8000-000000000001", "items": "00000000-0000-4000-8000-000000000001", "isRated": true}),
            json!({"q": "text", "page": 2, "language": "text", "isPublished": true, "authorId": "me", "authorName": "text", "otherKeywords": "text", "translatedKeywords": "text", "privacyLevel": "public", "pageLimit": 2, "ageRanges": "00000000-0000-4000-8000-000000000001", "affiliations": "00000000-0000-4000-8000-000000000001", "resourceTypes": "00000000-0000-4000-8000-000000000001", "categories": "00000000-0000-4000-8000-000000000001", "items": "00000000-0000-4000-8000-000000000001", "isRated": true}),
        ),
        pair::<shared::domain::playlist::PlaylistUpdateAdminDataRequest>(
            "playlist-playlist-update-admin-data-request",
            json!({}),
            json!({"rating": "one", "blocked": true, "curated": true, "premium": true, "requiresSignature": true}),
        ),
        pair::<shared::domain::playlist::ListLikedRequest>(
            "playlist-list-liked-request",
            json!({}),
            json!({"page": 2, "pageLimit": 2}),
        ),
        pair::<shared::domain::resource::curation::ResourceCurationUpdateRequest>(
            "curation-resource-curation-update-request",
            json!({}),
            json!({"displayName": true, "language": true, "categories": true, "description": true, "ageRanges": true, "affiliations": true, "additionalResources": true, "curationStatus": "new"}),
        ),
        pair::<shared::domain::resource::report::ResourceReport>(
            "report-resource-report",
            json!({"id": "00000000-0000-4000-8000-000000000001", "resourceId": "00000000-0000-4000-8000-000000000001", "reportType": "offensive", "createdAt": "2024-05-01T12:30:00Z"}),
            json!({"id": "00000000-0000-4000-8000-000000000001", "resourceId": "00000000-0000-4000-8000-000000000001", "reportType": "offensive", "reporterId": "00000000-0000-4000-8000-000000000001", "reporterName": "text", "reporterEmail": "text", "createdAt": "2024-05-01T12:30:00Z"}),
        ),
        pair::<shared::domain::resource::ResourceCreateRequest>(
            "resource-resource-create-request",
            json!({"displayName": "text", "description": "text", "language": "text"}),
            json!({"displayName": "text", "description": "text", "ageRanges": ["00000000-0000-4000-8000-000000000001"], "affiliations": ["00000000-0000-4000-8000-000000000001"], "language": "text", "categories": ["00000000-0000-4000-8000-000000000001"]}),
        ),
        pair::<shared::domain::resource::ResourceUpdateDraftDataRequest>(
            "resource-resource-update-draft-data-request",
            json!({}),
            json!({"displayName": "text", "language": "text", "categories": ["00000000-0000-4000-8000-000000000001"], "ageRanges": ["00000000-0000-4000-8000-000000000001"], "affiliations": ["00000000-0000-4000-8000-000000000001"], "authorId": "00000000-0000-4000-8000-000000000001", "description": "text", "privacyLevel": "public", "otherKeywords": "text"}),
        ),
        pair_reads::<shared::domain::resource::ResourceBrowseQuery>(
            "resource-resource-browse-query",
            json!({}),
            json!({"isPublished": true, "authorId": "me", "page": 2, "draftOrLive": "draft", "privacyLevel": "public", "blocked": true, "pageLimit": 2, "resourceTypes": "00000000-0000-4000-8000-000000000001", "orderBy": "createdAt"}),
            json!({"isPublished": true, "authorId": "me", "page": 2, "draftOrLive": "draft", "privacyLevel": "public", "blocked": true, "pageLimit": 2, "resourceTypes": "00000000-0000-4000-8000-000000000001", "orderBy": "createdAt"}),
        ),
        pair_reads::<shared::domain::resource::ResourceSearchQuery>(
            "resource-resource-search-query",
            json!({}),
            json!({"q": "text", "page": 2, "language": "text", "ageRanges": "00000000-0000-4000-8000-000000000001", "affiliations": "00000000-0000-4000-8000-000000000001", "resourceTypes": "00000000-0000-4000-8000-000000000001", "categories": "00000000-0000-4000-8000-000000000001", "isPublished": true, "authorId": "me", "authorName": "text", "otherKeywords": "text", "translatedKeywords": "text", "privacyLevel": "public", "blocked": true, "pageLimit": 2, "isRated": true}),
            json!({"q": "text", "page": 2, "language": "text", "ageRanges": "00000000-0000-4000-8000-000000000001", "affiliations": "00000000-0000-4000-8000-000000000001", "resourceTypes": "00000000-0000-4000-8000-000000000001", "categories": "00000000-0000-4000-8000-000000000001", "isPublished": true, "authorId": "me", "authorName": "text", "otherKeywords": "text", "translatedKeywords": "text", "privacyLevel": "public", "blocked": true, "pageLimit": 2, "isRated": true}),
        ),
        pair::<shared::domain::resource::ResourceUpdateAdminDataRequest>(
            "resource-resource-update-admin-data-request",
            json!({}),
            json!({"rating": "one", "blocked": true, "curated": true, "premium": true}),
        ),
        pair::<shared::domain::resource::ListLikedRequest>(
            "resource-list-liked-request",
            json!({}),
            json!({"page": 2, "pageLimit": 2}),
        ),
        pair::<shared::domain::search::WebImageSearchQuery>(
            "search-web-image-search-query",
            json!({"q": "text"}),
            json!({"q": "text", "imageType": "clipart"}),
        ),
        pair::<shared::domain::session::CreateSessionResponse>(
            "session-create-session-response",
            json!({"register": {"csrf": "text"}}),
            json!({"register": {"csrf": "text", "oauth_profile": {"email": "text", "name": "text", "profilePicture": "text", "givenName": "text", "familyName": "text", "locale": "text"}, "needs_email_verification": true}}),
        ),
        pair::<shared::domain::user::public_user::PublicUser>(
            "public-user-public-user",
            json!({"id": "00000000-0000-4000-8000-000000000001", "username": "text", "givenName": "text", "familyName": "text", "profileImage": null, "following": true, "badge": null, "circles": ["00000000-0000-4000-8000-000000000001"], "jigCount": 2, "resourceCount": 2, "courseCount": 2, "playlistCount": 2, "totalAssetCount": 2}),
            json!({"id": "00000000-0000-4000-8000-000000000001", "username": "text", "givenName": "text", "familyName": "text", "profileImage": "00000000-0000-4000-8000-000000000001", "following": true, "bio": "text", "badge": "masterTeacher", "languagesSpoken": ["text"], "organization": "text", "persona": ["text"], "countryShort": "text", "countryLong": "text", "circles": ["00000000-0000-4000-8000-000000000001"], "jigCount": 2, "resourceCount": 2, "courseCount": 2, "playlistCount": 2, "totalAssetCount": 2}),
        ),
        pair::<shared::domain::user::public_user::UserBrowseQuery>(
            "public-user-user-browse-query",
            json!({"pageLimit": null}),
            json!({"page": 2, "pageLimit": 2, "circles": "00000000-0000-4000-8000-000000000001", "orderBy": "assetCount", "badge": "masterTeacher"}),
        ),
        pair::<shared::domain::user::public_user::SearchPublicUserQuery>(
            "public-user-search-public-user-query",
            json!({}),
            json!({"q": "text", "page": 2, "userId": "me", "username": "text", "name": "text", "languagesSpoken": "text", "organization": "text", "persona": "text", "bio": "text", "pageLimit": 2}),
        ),
        pair::<shared::domain::user::public_user::BrowsePublicUserJigsQuery>(
            "public-user-browse-public-user-jigs-query",
            json!({}),
            json!({"page": 2, "pageLimit": 2}),
        ),
        pair::<shared::domain::class::GivenJigUpdateRequest>(
            "class-given-jig-update-request",
            json!({"instructions": "text"}),
            json!({"instructions": "text", "instructionsAudio": "00000000-0000-4000-8000-000000000001"}),
        ),
        pair::<shared::domain::user::public_user::BrowsePublicUserResourcesQuery>(
            "public-user-browse-public-user-resources-query",
            json!({}),
            json!({"page": 2, "pageLimit": 2}),
        ),
        pair::<shared::domain::user::public_user::BrowsePublicUserPlaylistsQuery>(
            "public-user-browse-public-user-playlists-query",
            json!({}),
            json!({"page": 2, "pageLimit": 2}),
        ),
        pair::<shared::domain::user::public_user::BrowsePublicUserFollowersQuery>(
            "public-user-browse-public-user-followers-query",
            json!({}),
            json!({"page": 2, "pageLimit": 2}),
        ),
        pair::<shared::domain::user::public_user::BrowsePublicUserFollowingsQuery>(
            "public-user-browse-public-user-followings-query",
            json!({}),
            json!({"page": 2, "pageLimit": 2}),
        ),
        pair::<shared::domain::user::UserLookupQuery>(
            "user-user-lookup-query",
            json!({}),
            json!({"id": "00000000-0000-4000-8000-000000000001", "name": "text"}),
        ),
        pair::<shared::domain::user::UserProfile>(
            "user-user-profile",
            json!({"id": "00000000-0000-4000-8000-000000000001", "username": "text", "email": "text", "is_oauth": true, "given_name": "text", "family_name": "text", "profile_image": null, "language_app": "text", "language_emails": "text", "languages_spoken": ["text"], "opt_into_edu_resources": true, "over_18": true, "timezone": "Asia/Jerusalem", "bio": "text", "badge": null, "location_public": true, "organization_public": true, "persona_public": true, "languages_spoken_public": true, "bio_public": true, "created_at": "2024-05-01T12:30:00Z", "total_jig_count": 2, "jig_count": 2, "resource_count": 2, "course_count": 2, "playlist_count": 2, "total_asset_count": 2, "daily_jig_play_count": 2}),
            json!({"id": "00000000-0000-4000-8000-000000000001", "username": "text", "email": "text", "is_oauth": true, "given_name": "text", "family_name": "text", "profile_image": "00000000-0000-4000-8000-000000000001", "language_app": "text", "language_emails": "text", "languages_spoken": ["text"], "opt_into_edu_resources": true, "over_18": true, "timezone": "Asia/Jerusalem", "bio": "text", "badge": "masterTeacher", "location_public": true, "organization_public": true, "persona_public": true, "languages_spoken_public": true, "bio_public": true, "circles": ["00000000-0000-4000-8000-000000000001"], "scopes": ["Admin"], "created_at": "2024-05-01T12:30:00Z", "updated_at": "2024-05-01T12:30:00Z", "organization": "text", "persona": ["text"], "subjects": ["00000000-0000-4000-8000-000000000001"], "age_ranges": ["00000000-0000-4000-8000-000000000001"], "affiliations": ["00000000-0000-4000-8000-000000000001"], "location": {"k": 1}, "total_jig_count": 2, "jig_count": 2, "resource_count": 2, "course_count": 2, "playlist_count": 2, "total_asset_count": 2, "daily_jig_play_count": 2, "account_summary": {"account_id": "00000000-0000-4000-8000-000000000001", "school_id": "00000000-0000-4000-8000-000000000001", "school_name": "text", "plan_type": "individual-basic-monthly", "plan_tier": "Free", "overridden": true, "subscription_status": "Inactive", "is_admin": true, "overdue": true, "verified": true}}),
        ),
        pair::<shared::domain::user::CreateProfileRequest>(
            "user-create-profile-request",
            json!({"username": "text", "over_18": true, "given_name": "text", "family_name": "text", "language_app": "text", "language_emails": "text", "languages_spoken": ["text"], "timezone": "Asia/Jerusalem", "opt_into_edu_resources": true}),
            json!({"username": "text", "over_18": true, "given_name": "text", "family_name": "text", "profile_image_url": "text", "language_app": "text", "language_emails": "text", "languages_spoken": ["text"], "timezone": "Asia/Jerusalem", "opt_into_edu_resources": true, "organization": "text", "persona": ["text"], "subjects": ["00000000-0000-4000-8000-000000000001"], "age_ranges": ["00000000-0000-4000-8000-000000000001"], "affiliations": ["00000000-0000-4000-8000-000000000001"], "location": {"k": 1}}),
        ),
        pair::<shared::domain::user::PatchProfileRequest>(
            "user-patch-profile-request",
            json!({}),
            json!({"username": "text", "given_name": "text", "family_name": "text", "profile_image": "00000000-0000-4000-8000-000000000001", "bio": "text", "language_app": "text", "language_emails": "text", "languages_spoken": ["text"], "timezone": "Asia/Jerusalem", "opt_into_edu_resources": true, "organization_public": true, "persona_public": true, "languages_spoken_public": true, "location_public": true, "bio_public": true, "organization": "text", "persona": ["text"], "subjects": ["00000000-0000-4000-8000-000000000001"], "age_ranges": ["00000000-0000-4000-8000-000000000001"], "affiliations": ["00000000-0000-4000-8000-000000000001"], "location": {"k": 1}}),
        ),
        pair::<shared::domain::user::PatchProfileAdminDataRequest>(
            "user-patch-profile-admin-data-request",
            json!({"email": "text"}),
            json!({"badge": "masterTeacher", "email": "text", "blocked": true}),
        ),
        pair_reads::<shared::domain::user::UserBrowseQuery>(
            "user-user-browse-query",
            json!({}),
            json!({"userId": "00000000-0000-4000-8000-000000000001", "page": 2, "pageLimit": 2, "badge": "masterTeacher", "blocked": true, "flagged": true}),
            json!({"userId": "00000000-0000-4000-8000-000000000001", "page": 2, "pageLimit": 2, "badge": "masterTeacher", "blocked": true, "flagged": true}),
        ),
        pair::<shared::domain::user::UserSearchQuery>(
            "user-user-search-query",
            json!({}),
            json!({"q": "text", "userId": "00000000-0000-4000-8000-000000000001", "page": 2, "pageLimit": 2, "blocked": true, "flagged": true}),
        ),
        pair::<shared::domain::agent::AgentJigListQuery>(
            "agent-jig-list-query",
            json!({}),
            json!({"q": "text", "page": 2}),
        ),
        pair::<shared::domain::agent::AgentOwnImagesQuery>(
            "agent-own-images-query",
            json!({}),
            json!({"q": "text", "after": "00000000-0000-4000-8000-000000000001"}),
        ),
        pair::<shared::domain::agent::AgentImageSearchQuery>(
            "agent-image-search-query",
            json!({"q": "text"}),
            json!({"q": "text", "page": 2}),
        ),
        pair::<shared::domain::connected_app::ConnectedAppRequest>(
            "connected-app-request",
            json!({"clientId": "text", "redirectUri": "text", "responseType": "text", "codeChallenge": "text", "codeChallengeMethod": "text", "resource": "text"}),
            json!({"clientId": "text", "redirectUri": "text", "responseType": "text", "codeChallenge": "text", "codeChallengeMethod": "text", "resource": "text", "state": "text"}),
        ),
        pair::<shared::domain::agent::AgentJigUpdateRequest>(
            "agent-jig-update-request",
            json!({}),
            json!({"displayName": "text", "description": "text", "language": "text", "theme": "Blank", "ageRanges": ["00000000-0000-4000-8000-000000000001"], "affiliations": ["00000000-0000-4000-8000-000000000001"], "categories": ["00000000-0000-4000-8000-000000000001"], "playerSettings": {"direction": "ltr", "scoring": true, "dragAssist": true}, "backgroundMusic": "happyWhistle", "audioEffects": {"feedbackPositive": ["correct"], "feedbackNegative": ["bang"]}, "privacyLevel": "public", "additionalResources": [{"displayName": "text", "resourceTypeId": "00000000-0000-4000-8000-000000000001", "link": "https://example.com/"}]}),
        ),
        pair::<shared::domain::agent::AgentModuleCreateRequest>(
            "agent-module-create-request",
            json!({"body": {"htmlPackage": {"content": null}}}),
            json!({"body": {"htmlPackage": {"content": null}}, "index": 2}),
        ),
        pair::<shared::domain::agent::AgentModuleUpdateRequest>(
            "agent-module-update-request",
            json!({"version": "text"}),
            json!({"version": "text", "body": {"htmlPackage": {"content": null}}, "index": 2}),
        ),
    ]
}
