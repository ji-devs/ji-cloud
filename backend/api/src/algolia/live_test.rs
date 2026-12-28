//! Live check of the JIG index settings, records and search against a
//! throwaway Algolia test index. Ignored by default; run with
//!
//! ```sh
//! set -a; . <env file>; set +a   # ALGOLIA_TEST_APP_ID, ALGOLIA_TEST_KEY, ALGOLIA_TEST_INDEX
//! DATABASE_URL=<local db> cargo test --lib live_test -- --ignored --nocapture
//! ```
//!
//! It refuses to run unless the index name contains "test". It applies the
//! real `jig_index` settings (inside a rolled-back local transaction), indexes
//! two sample records through the real record builder, searches through the
//! real `search_jig`, and deletes the records again. Credentials are only read
//! from the environment and are never printed.

use std::{collections::HashMap, time::Duration};

use algolia::{request::BatchWriteRequest, ApiKey, AppId, Client as Inner};
use ji_core::settings::AlgoliaSettings;
use shared::domain::{jig::JigId, module::ModuleKind};
use sqlx::Connection;
use uuid::Uuid;

use super::{
    content::{self, ContentFields, Segment},
    ext::ExtClient,
    migration, Client,
};

fn env(name: &str) -> String {
    std::env::var(name).unwrap_or_else(|_| panic!("{} is not set", name))
}

async fn wait_for_task(inner: &Inner, index: &str, task_id: algolia::model::task::TaskId) {
    for _ in 0..60 {
        if let Ok(algolia::model::task::TaskStatus::Published) =
            inner.task_status(index, task_id).await
        {
            return;
        }
        tokio::time::sleep(Duration::from_millis(500)).await;
    }
    panic!("algolia task didn't finish");
}

fn base_record(name: &str) -> serde_json::Map<String, serde_json::Value> {
    match serde_json::json!({
        "name": name,
        "language": "en",
        "description": "Live test record",
        "age_ranges": [], "age_range_names": [], "affiliations": [], "affiliation_names": [],
        "resource_types": [], "resource_type_names": [], "categories": [], "category_names": [],
        "author_id": null, "author_name": null,
        "_tags": ["public", "isNotRated"],
        "locked": false, "other_keywords": "", "translated_keywords": "", "rating": null,
        "likes": 0, "plays": 0, "published_at": null,
        "translated_name": [], "translated_description": [], "blocked": false,
    }) {
        serde_json::Value::Object(map) => map,
        _ => unreachable!(),
    }
}

fn segment(position: u32, kind: ModuleKind, text: &str) -> Segment {
    Segment {
        module_id: Uuid::new_v4(),
        stable_id: Uuid::new_v4(),
        position,
        kind,
        text: text.to_owned(),
    }
}

#[tokio::test]
#[ignore]
async fn live_jig_index_settings_records_and_search() {
    let app_id = env("ALGOLIA_TEST_APP_ID");
    let key = env("ALGOLIA_TEST_KEY");
    let index = env("ALGOLIA_TEST_INDEX");
    assert!(index.contains("test"), "refusing to touch a non-test index");

    let inner = Inner::new(AppId::new(app_id.clone()), ApiKey(key.clone())).unwrap();
    let ext = ExtClient::new(&app_id, &key).unwrap();

    // 0. Remove records left by an earlier interrupted run (the marker
    //    words are made up, so only our sample records contain them).
    for marker in ["zorblaxquent", "plinkerbottle0"] {
        let params = super::ext::SearchParams {
            query: marker.to_owned(),
            attributes_to_retrieve: vec!["name"],
            ..Default::default()
        };
        let leftovers: super::ext::SearchResponse<content::JigHit> =
            ext.search(&index, &params).await.unwrap();
        for hit in leftovers.hits {
            let resp = inner.delete_object(&index, &hit.object_id).await.unwrap();
            wait_for_task(&inner, &index, resp.task_id).await;
            println!("removed a leftover sample record");
        }
    }

    // 1. The real startup settings, against the test index.
    let mut db = sqlx::PgConnection::connect(&env("DATABASE_URL"))
        .await
        .unwrap();
    let mut txn = db.begin().await.unwrap();
    migration::jig_index(&mut txn, &inner, &ext, &index)
        .await
        .unwrap();
    txn.rollback().await.unwrap();

    // settings tasks are asynchronous: wait until they show up
    let mut settings = serde_json::Value::Null;
    for _ in 0..30 {
        settings = ext.get_settings(&index).await.unwrap();
        if settings["indexLanguages"].as_array().map_or(0, |l| l.len()) == 12
            && settings["searchableAttributes"]
                .as_array()
                .map_or(false, |a| a.len() == 15)
        {
            break;
        }
        tokio::time::sleep(Duration::from_secs(1)).await;
    }
    println!(
        "settings: searchableAttributes={} indexLanguages={} queryLanguages={} ignorePlurals={} removeStopWords={} decompoundQuery={}",
        settings["searchableAttributes"],
        settings["indexLanguages"],
        settings["queryLanguages"],
        settings["ignorePlurals"],
        settings["removeStopWords"],
        settings["decompoundQuery"],
    );
    let searchable = settings["searchableAttributes"].as_array().unwrap();
    assert_eq!(
        searchable[searchable.len() - 4..],
        [
            serde_json::json!("unordered(content_text)"),
            serde_json::json!("unordered(translated_content_text)"),
            serde_json::json!("unordered(content_he_variants)"),
            serde_json::json!("unordered(translated_content_he_variants)"),
        ]
    );
    assert_eq!(settings["indexLanguages"].as_array().unwrap().len(), 12);
    assert_eq!(settings["ignorePlurals"], serde_json::json!(true));
    assert_eq!(settings["removeStopWords"], serde_json::json!(false));
    assert_eq!(settings["decompoundQuery"], serde_json::json!(true));

    // 2. Two records built by the real record builder: a small one with
    //    English, Hebrew (prefix + niqqud) and a translation, and one big
    //    enough to be trimmed to the cap.
    let small_id = Uuid::new_v4();
    let big_id = Uuid::new_v4();
    let small_segments = vec![
        segment(1, ModuleKind::Cover, "Welcome zorblaxquent class"),
        segment(
            3,
            ModuleKind::Memory,
            "apple\nבית הזרבלקס\nוהזרבלקס על השולחן",
        ),
        segment(4, ModuleKind::DragDrop, "הַפְּלוּנְטִיק וְהָאָרֶץ quizzlewomp books"),
        segment(5, ModuleKind::FindAnswer, "another zorblaxquent here"),
    ];
    let translations = HashMap::from([("es".to_owned(), "libros de frobnicatrix".to_owned())]);
    let small = ContentFields::new(&small_segments, "h", &translations, Some("h:en,es,iw"));
    let (small_body, small_fit) = content::fit_record(
        base_record("Glimmerdrax lesson"),
        &small_id.to_string(),
        small,
        content::MAX_RECORD_BYTES,
    );
    assert!(!small_fit.trimmed);

    let big_segments: Vec<Segment> = (0..20)
        .map(|i| {
            segment(
                i + 1,
                ModuleKind::Poster,
                &format!("plinkerbottle{} {}", i, "והספר בשבת לתורה word ".repeat(40)),
            )
        })
        .collect();
    let big = ContentFields::new(&big_segments, "h", &HashMap::new(), None);
    let (big_body, big_fit) = content::fit_record(
        base_record("Big live test record"),
        &big_id.to_string(),
        big,
        content::MAX_RECORD_BYTES,
    );
    println!(
        "record sizes: small {} B, big {} B (trimmed: {})",
        small_fit.size, big_fit.size, big_fit.trimmed
    );
    assert!(big_fit.trimmed && big_fit.size <= content::MAX_RECORD_BYTES);

    let resp = inner
        .batch(
            &index,
            &algolia::request::BatchWriteRequests {
                requests: vec![
                    BatchWriteRequest::UpdateObject {
                        body: small_body,
                        object_id: small_id.to_string(),
                    },
                    BatchWriteRequest::UpdateObject {
                        body: big_body,
                        object_id: big_id.to_string(),
                    },
                ],
            },
        )
        .await
        .expect("records over the plan limit would fail here");
    wait_for_task(&inner, &index, resp.task_id).await;

    // 3. Search through the real search_jig.
    let client = Client::new(Some(AlgoliaSettings {
        application_id: app_id.clone(),
        management_key: None,
        backend_search_key: Some(key.clone()),
        media_index: Some(index.clone()),
        jig_index: Some(index.clone()),
        resource_index: Some(index.clone()),
        frontend_search_key: None,
        playlist_index: Some(index.clone()),
        circle_index: Some(index.clone()),
        public_user_index: Some(index.clone()),
        user_index: Some(index.clone()),
        course_index: Some(index.clone()),
    }))
    .unwrap()
    .unwrap();

    let search = |q: &'static str, language: Option<&'static str>| {
        let client = client.clone();
        async move {
            client
                .search_jig(
                    q,
                    None,
                    language.map(str::to_owned),
                    &[],
                    &[],
                    &[],
                    &[],
                    None,
                    None,
                    None,
                    None,
                    &[],
                    20,
                    None,
                    None,
                    Default::default(),
                    false,
                )
                .await
                .unwrap()
                .unwrap()
        }
    };

    // (rank, snippet, matched position, more count)
    let check = |label: &str, results: &super::JigSearchResults, id: Uuid| {
        let rank = results
            .ids
            .iter()
            .position(|j| *j == JigId(id))
            .map(|r| r + 1);
        let found = results.matches.get(&JigId(id));
        let snippet = found.and_then(|f| f.snippet.clone());
        let activity = found.and_then(|f| f.activity.clone());
        println!(
            "{}: rank {:?} of {} hits, snippet {:?}, activity {:?}",
            label,
            rank,
            results.total_hits,
            snippet,
            activity
                .as_ref()
                .map(|(m, more)| (m.position, m.kind, *more))
        );
        (rank, snippet, activity.map(|(m, more)| (m.position, more)))
    };

    // Checks are collected so the records are always cleaned up.
    let mut failures: Vec<String> = Vec::new();
    let mut expect = |ok: bool, what: &str| {
        if !ok {
            failures.push(what.to_owned());
        }
    };

    // English, two activities
    let r = search("zorblaxquent", None).await;
    let (rank, snippet, activity) = check("english", &r, small_id);
    expect(rank.is_some(), "english: found");
    expect(
        snippet.map_or(false, |s| s.contains("<mark>zorblaxquent</mark>")),
        "english: highlighted snippet",
    );
    expect(activity == Some((1, 1)), "english: first activity, +1 more");

    // Hebrew bare word finds the prefixed one ("זרבלקס" in "והזרבלקס"/"הזרבלקס")
    let r = search("זרבלקס", None).await;
    let (rank, snippet, activity) = check("hebrew prefix", &r, small_id);
    expect(rank.is_some(), "hebrew prefix: found");
    expect(
        snippet.map_or(false, |s| s.contains("<mark>")),
        "hebrew prefix: highlighted",
    );
    expect(
        activity.map(|a| a.0) == Some(3),
        "hebrew prefix: activity 3",
    );

    // niqqud-free query finds niqqud text
    let r = search("הפלונטיק", None).await;
    let (rank, snippet, activity) = check("niqqud text", &r, small_id);
    expect(rank.is_some(), "niqqud text: found");
    expect(
        snippet.map_or(false, |s| s.contains("<mark>")),
        "niqqud text: highlighted",
    );
    expect(activity.map(|a| a.0) == Some(4), "niqqud text: activity 4");

    // query with niqqud finds text without it
    let r = search("הַזַּרְבְּלַקְס", None).await;
    let (rank, _, _) = check("niqqud query", &r, small_id);
    expect(rank.is_some(), "niqqud query: found");

    // plurals: "book" finds "books"
    let r = search("quizzlewomp book", None).await;
    let (rank, _, _) = check("plural", &r, small_id);
    expect(rank.is_some(), "plural: found");

    // translated excerpt: snippet, no activity
    let r = search("frobnicatrix", None).await;
    let (rank, snippet, activity) = check("translated", &r, small_id);
    expect(rank.is_some(), "translated: found");
    expect(
        snippet.is_some() && activity.is_none(),
        "translated: snippet only",
    );

    // title match: no snippet
    let r = search("glimmerdrax", None).await;
    let (rank, snippet, activity) = check("title", &r, small_id);
    expect(rank.is_some(), "title: found");
    expect(snippet.is_none() && activity.is_none(), "title: no snippet");

    // the big, trimmed record is searchable
    let r = search("plinkerbottle0", None).await;
    let (rank, _, activity) = check("big record", &r, big_id);
    expect(rank.is_some(), "big record: found");
    expect(activity.map(|a| a.0) == Some(1), "big record: activity 1");

    // a language filter with an Algolia-unsupported language still works
    let _ = search("zorblaxquent", Some("yi")).await;

    // 4. Clean up.
    for id in [small_id, big_id] {
        let resp = inner.delete_object(&index, &id.to_string()).await.unwrap();
        wait_for_task(&inner, &index, resp.task_id).await;
    }

    assert!(failures.is_empty(), "failed: {:?}", failures);
}
