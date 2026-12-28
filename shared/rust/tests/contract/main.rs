//! The API contract exporter and its completeness checks.
//!
//! `cargo test --manifest-path shared/rust/Cargo.toml --features backend,ts --test contract`
//! writes the TypeScript types, the endpoint registry and the golden wire fixtures into
//! `$CONTRACT_OUT_DIR`, or, without it, into a directory under the Cargo target tmp dir. Only
//! `task contract:generate` (which sets the variable, then copies) updates the committed
//! `frontend/src/contract/generated/`.

// the hand-written JSON literals of the omission pairs nest deeper than json!'s default allows
#![recursion_limit = "512"]

mod corpus;
mod emit;
mod endpoints;
mod fixtures;
mod golden;
mod module_body;
mod names;
mod omissions;
mod queries;
mod render_endpoints;
mod render_fixtures;
mod scan;
mod stored_bodies;
mod types;

use std::collections::{BTreeMap, BTreeSet};
use std::path::PathBuf;

use emit::{render_types, Reach, TypeEntry};
use scan::Route;
use shared::domain::limits::LimitName;

fn out_dir() -> PathBuf {
    std::env::var_os("CONTRACT_OUT_DIR").map_or_else(
        || PathBuf::from(env!("CARGO_TARGET_TMPDIR")).join("contract-generated"),
        PathBuf::from,
    )
}

fn write(path: PathBuf, contents: &str) {
    std::fs::create_dir_all(path.parent().expect("parent")).expect("create dir");
    std::fs::write(&path, contents).unwrap_or_else(|e| panic!("write {}: {e}", path.display()));
}

/// Exported names: unique, and each type's CV-1 rename is the one in the table.
fn checked_types() -> Vec<TypeEntry> {
    let entries = types::all();
    let mut by_name: BTreeMap<&str, Vec<&str>> = BTreeMap::new();
    for e in &entries {
        by_name
            .entry(e.ts_name.as_str())
            .or_default()
            .push(e.rust.as_str());
    }
    let dups: Vec<_> = by_name.iter().filter(|(_, v)| v.len() > 1).collect();
    assert!(
        dups.is_empty(),
        "duplicate exported TypeScript names: {dups:?}"
    );
    for e in &entries {
        assert_eq!(
            e.ts_name,
            names::ts_name_of(&e.rust),
            "exported name of {} differs from the CV-1 rule/table",
            e.rust
        );
    }
    entries
}

/// The fixtures of `fixtures.rs` and the omission pairs of `omissions.rs`.
fn all_fixtures() -> Vec<golden::Fixture> {
    let mut out = fixtures::all();
    out.extend(
        omissions::all()
            .into_iter()
            .flat_map(|p| [p.absent, p.present]),
    );
    out
}

/// What the public limits are until an admin changes them, for a frontend that can't ask the API.
fn render_limit_defaults() -> String {
    let defaults: BTreeMap<LimitName, u32> = LimitName::ALL
        .into_iter()
        .filter(|name| name.is_public())
        .map(|name| {
            (
                name,
                name.rule().default.expect("a public limit is a number"),
            )
        })
        .collect();
    format!(
        "{}import type {{ LimitName }} from \"./types\";\n\nexport const LIMIT_DEFAULTS = {} as const satisfies Partial<Record<LimitName, number>>;\n",
        emit::HEADER,
        serde_json::to_string_pretty(&defaults).expect("numbers"),
    )
}

/// Everything the generator writes, as (relative path, contents).
fn render_all() -> Vec<(String, String)> {
    let types = checked_types();
    let exported: BTreeSet<String> = types.iter().map(|e| e.ts_name.clone()).collect();
    let entries = endpoints::all();
    let fixtures = all_fixtures();
    let queries = queries::all();
    let mut out = vec![
        ("types.ts".to_owned(), render_types(&types)),
        (
            "endpoints.ts".to_owned(),
            render_endpoints::render(&entries, &exported),
        ),
        (
            "fixtures.ts".to_owned(),
            render_fixtures::render_fixtures(&fixtures, &exported),
        ),
        (
            "query-fixtures.ts".to_owned(),
            render_fixtures::render_queries(&queries),
        ),
        ("limit-defaults.ts".to_owned(), render_limit_defaults()),
    ];
    out.extend(golden::files(&fixtures, &queries));
    out.extend(module_body::files());
    out
}

#[test]
fn generate() {
    let files = render_all();
    let out = out_dir();
    if out.exists() {
        std::fs::remove_dir_all(&out).expect("clear output directory");
    }
    for (name, contents) in &files {
        write(out.join(name), contents);
    }
}

/// Same input, same bytes: no HashMap order, timestamps or absolute paths leak into the output.
#[test]
fn output_is_deterministic_and_clean() {
    let a = render_all();
    let b = render_all();
    assert_eq!(a, b, "two renders in one process differ");
    let root = scan::repo_root().to_string_lossy().into_owned();
    for (name, contents) in &a {
        assert!(
            contents.starts_with(emit::HEADER) || contents.contains(golden::JSON_NOTE),
            "{name}: missing the generated-file header"
        );
        assert!(
            !contents.contains(&root),
            "{name}: contains an absolute path"
        );
        if name.ends_with(".ts") {
            let code = scan::strip_comments(contents);
            let words: BTreeSet<&str> = code
                .split(|c: char| !(c.is_ascii_alphanumeric() || c == '_'))
                .collect();
            for banned in ["any", "bigint"] {
                assert!(
                    !words.contains(banned),
                    "{name}: contains `{banned}` outside comments"
                );
            }
        }
        // Rust doc comments are not carried into the types (see emit::render_types)
        if name == "types.ts" {
            assert!(!contents.contains("/**"), "{name}: carries a doc comment");
        }
    }
}

/// Every GET endpoint whose request is not `()` has a query golden for that exact request type.
#[test]
fn every_get_query_has_a_golden() {
    let goldens: BTreeMap<&str, String> = queries::all()
        .into_iter()
        .map(|q| (q.endpoint, q.type_name))
        .collect();
    let excluded: BTreeMap<&str, &str> = queries::EXCLUDED.iter().copied().collect();
    let entries = endpoints::all();
    let gets: BTreeMap<&str, &str> = entries
        .iter()
        .filter(|e| e.method == "GET" && !e.req_is_unit)
        .map(|e| (e.key.as_str(), e.req.as_str()))
        .collect();
    let mut problems = Vec::new();
    for (key, req) in &gets {
        match (goldens.get(key), excluded.contains_key(key)) {
            (Some(t), false) if t == req => {}
            (Some(t), false) => {
                problems.push(format!("{key}: golden type {t}, endpoint request {req}"))
            }
            (None, true) => {}
            (None, false) => problems.push(format!("{key}: no query golden and no exclusion")),
            (Some(_), true) => problems.push(format!("{key}: both a golden and an exclusion")),
        }
    }
    for k in goldens.keys().chain(excluded.keys()) {
        if !gets.contains_key(k) {
            problems.push(format!(
                "{k}: golden or exclusion for an endpoint that is not a GET with a request"
            ));
        }
    }
    assert!(problems.is_empty(), "{}", problems.join("\n"));
}

/// The rename table is exactly what CV-1 gives for the exported set.
#[test]
fn cv1_renames_follow_the_rule() {
    let paths: Vec<String> = checked_types()
        .iter()
        .map(|e| e.rust.trim_start_matches("shared::").to_owned())
        .collect();
    let rule = names::cv1_renames(&paths);
    let table: BTreeMap<String, String> = names::RENAMES
        .iter()
        .map(|(p, n)| ((*p).to_owned(), (*n).to_owned()))
        .collect();
    assert_eq!(
        table, rule,
        "names::RENAMES differs from CV-1 applied to the exported types"
    );
}

/// Fixture names cited by the reviewed tables exist.
#[test]
fn reviewed_tables_cite_existing_fixtures() {
    let names: BTreeSet<String> = all_fixtures().into_iter().map(|f| f.name).collect();
    let cites = names::REVIEWED_SERDE_ATTRIBUTES
        .iter()
        .map(|(path, position, what, _, cited)| (format!("{path} {position} `{what}`"), *cited))
        .chain(
            names::REVIEWED_HAND_IMPLS
                .iter()
                .map(|(path, _, cited)| ((*path).to_owned(), *cited)),
        )
        .chain(
            names::REVIEWED_OMISSION_EXCEPTIONS
                .iter()
                .map(|(path, _, cited)| ((*path).to_owned(), *cited)),
        );
    for (who, cited) in cites {
        for c in cited.split(", ") {
            let ok = match c.strip_suffix('*') {
                Some("query/") => !queries::all().is_empty(),
                Some(prefix) => names.iter().any(|n| n.starts_with(prefix)),
                None => names.contains(c),
            };
            assert!(ok, "{who} cites missing fixture {c}");
        }
    }
}

#[test]
fn every_reachable_type_is_exported() {
    let exported: BTreeSet<String> = checked_types().into_iter().map(|e| e.ts_name).collect();
    let mut reach = Reach::new();
    for e in endpoints::all() {
        (e.reach)(&mut reach);
    }
    saved_payload_roots(&mut reach);
    let missing: Vec<_> = reach.names.difference(&exported).collect();
    assert!(
        missing.is_empty(),
        "reachable but not exported: {missing:?}"
    );
}

/// The registry is exactly the endpoint impls found in source, and each compiled entry has the
/// METHOD and Path type its source declares. Keys come from the endpoint types themselves.
#[test]
fn registry_matches_shared_source() {
    let entries = endpoints::all();
    let source = scan::api_endpoint_impls();
    let registry: BTreeSet<String> = entries.iter().map(|e| e.key.clone()).collect();
    let keys: BTreeSet<String> = source.keys().cloned().collect();
    let only_source: Vec<_> = keys.difference(&registry).collect();
    let only_registry: Vec<_> = registry.difference(&keys).collect();
    assert!(
        only_source.is_empty() && only_registry.is_empty(),
        "impl ApiEndpoint without a registry entry: {only_source:?}; registry entry without an impl: {only_registry:?}"
    );
    let mut problems = Vec::new();
    for e in &entries {
        let s = &source[&e.key];
        if s.method != e.method || s.path_type != e.path_type {
            problems.push(format!(
                "{}: source says {} {}, compiled {} {}",
                e.key, s.method, s.path_type, e.method, e.path_type
            ));
        }
    }
    assert!(problems.is_empty(), "{}", problems.join("\n"));
}

#[test]
fn registry_entries_are_consistent() {
    let entries = endpoints::all();
    let exported: BTreeSet<String> = checked_types().into_iter().map(|e| e.ts_name).collect();
    let mut keys = BTreeSet::new();
    for e in &entries {
        assert!(keys.insert(e.key.clone()), "duplicate key {}", e.key);
        assert_eq!(
            e.part_names().len(),
            e.parts.len(),
            "{}: placeholders vs listed path parts",
            e.key
        );
        for f in &e.flags {
            if let endpoints::Flag::SuccessBodyDiffers(_, body, _) = f {
                assert!(
                    exported.contains(*body),
                    "{}: {body} is not an exported type",
                    e.key
                );
            }
        }
    }
}

/// The routes the backend registers (`.route(` calls only) are exactly the registry minus the
/// endpoints flagged as having no route, each once except the known duplicate, plus the pinned
/// non-endpoint routes.
#[test]
fn registry_matches_backend_routes() {
    let mut registered: BTreeMap<String, Vec<String>> = BTreeMap::new();
    let mut literal = Vec::new();
    let entries = endpoints::all();
    let path_by_key: BTreeMap<&str, &str> =
        entries.iter().map(|e| (e.key.as_str(), e.path)).collect();
    let routes = scan::backend_routes();
    let shadowed = scan::shadowed_by_a_resource(&routes, &path_by_key);
    assert!(
        shadowed.is_empty(),
        "registered both in a web::resource and outside it: {shadowed:#?}"
    );
    for r in routes {
        match r {
            Route::Endpoint {
                key, path_of, at, ..
            } => {
                // a `web::resource(..)` names one endpoint's path for all its routes
                assert_eq!(
                    path_by_key.get(key.as_str()),
                    path_by_key.get(path_of.as_str()),
                    "{key} is registered on the path of {path_of}, which differs, at {at}"
                );
                registered.entry(key).or_default().push(at);
            }
            Route::Literal { path, .. } => literal.push(path),
        }
    }
    let routed: BTreeSet<String> = entries.iter().map(|e| e.key.clone()).collect();
    let backend: BTreeSet<String> = registered.keys().cloned().collect();
    let only_backend: Vec<_> = backend.difference(&routed).collect();
    let only_registry: Vec<_> = routed.difference(&backend).collect();
    assert!(
        only_backend.is_empty() && only_registry.is_empty(),
        "routed by the backend but not in the registry: {only_backend:?}; in the registry without a backend route: {only_registry:?}"
    );
    let twice: BTreeMap<&str, &Vec<String>> = registered
        .iter()
        .filter(|(_, v)| v.len() > 1)
        .map(|(k, v)| (k.as_str(), v))
        .collect();
    assert!(
        twice.is_empty(),
        "endpoints registered more than once: {twice:?}"
    );
    literal.sort();
    assert_eq!(
        literal,
        [
            "/.well-known/oauth-authorization-server",
            "/v1/html-package-source/{id}/run",
            "/v1/html-package/{id}/run",
            "/v1/oauth/exchange",
            "/v1/oauth/register",
            "/v1/oauth/token",
            "/v1/scheduler/expired-emails-clean",
            "/v1/scheduler/media-clean",
            "/v1/scheduler/translate-descriptions",
            "/v1/scheduler/update-algolia",
            "/v1/stripe-webhook",
        ],
        "literal (non-ApiEndpoint) routes"
    );
    let mut by_pair: BTreeMap<(&str, &str), Vec<&str>> = BTreeMap::new();
    for e in entries.iter().filter(|e| routed.contains(&e.key)) {
        by_pair.entry((e.method, e.path)).or_default().push(&e.key);
    }
    let shared_pairs: Vec<_> = by_pair.iter().filter(|(_, v)| v.len() > 1).collect();
    assert!(
        shared_pairs.is_empty(),
        "routed endpoints sharing a method and path: {shared_pairs:?}"
    );
}

/// Every serde type in shared/rust/src derives TS or is excluded here with a reason; every type
/// deriving TS is in the export list.
#[test]
fn every_serde_type_is_exported_or_excluded() {
    let exclusions: BTreeMap<&str, &str> = names::EXCLUDED.iter().copied().collect();
    let exported: BTreeSet<String> = checked_types()
        .into_iter()
        .map(|e| e.rust.trim_start_matches("shared::").to_owned())
        .collect();
    let mut problems = Vec::new();
    let mut seen = BTreeSet::new();
    for t in scan::serde_types(&scan::shared_source()) {
        seen.insert(t.path.clone());
        let excluded = exclusions.contains_key(t.path.as_str());
        match (t.derives_ts, excluded, exported.contains(&t.path)) {
            (true, false, true) | (false, true, false) => {}
            (true, true, _) => {
                problems.push(format!("{} derives TS but is excluded ({})", t.path, t.at))
            }
            (false, false, _) => problems.push(format!(
                "{} has serde but neither derives TS nor is excluded ({})",
                t.path, t.at
            )),
            (true, false, false) => problems.push(format!(
                "{} derives TS but is not in types.rs ({})",
                t.path, t.at
            )),
            (false, true, true) => {
                problems.push(format!("{} is excluded but exported ({})", t.path, t.at))
            }
        }
    }
    for path in exported.iter().chain(
        exclusions
            .keys()
            .map(|k| (*k).to_owned())
            .collect::<Vec<_>>()
            .iter(),
    ) {
        if !seen.contains(path) {
            problems.push(format!("{path} is listed but the scan did not find it"));
        }
    }
    assert!(problems.is_empty(), "{}", problems.join("\n"));
}

/// The exported items, by defining path.
fn exported_items(src: &scan::SourceScan) -> Vec<&scan::Item> {
    let exported: BTreeSet<String> = checked_types()
        .into_iter()
        .map(|e| e.rust.trim_start_matches("shared::").to_owned())
        .collect();
    src.items
        .iter()
        .filter(|i| exported.contains(&i.path))
        .collect()
}

/// ts-rs skips serde keys it does not parse at a position (container, variant, field: see
/// `scan::ts_rs_parsed`), and silently drops a whole `serde(..)` attribute it cannot parse (any
/// `key(..)` list form). The crate builds ts-rs with `no-serde-warnings`; this test is stricter
/// than those warnings: every such entry, every conditional serde attribute and every attribute
/// macro on an exported type (mirrored types and `wrap_uuid!` ids included) must be in a reviewed table with the reason
/// the generated type is still right and the fixtures that prove it. A new one fails here.
#[test]
fn unsupported_serde_attributes_are_reviewed() {
    let src = scan::shared_source();
    let mut actual: BTreeSet<(String, String, String)> = BTreeSet::new();
    let mut missing_override = Vec::new();
    for item in exported_items(&src).into_iter().chain(&src.wrapped_items) {
        for f in scan::review_findings(item) {
            actual.insert((item.path.clone(), f.position, f.what));
        }
        let fields: Vec<&scan::Field> = match &item.shape {
            scan::Shape::Struct(fs) => fs.iter().collect(),
            scan::Shape::Enum(vs) => vs.iter().flat_map(|v| v.fields.iter()).collect(),
        };
        for f in fields {
            let writes_other = scan::serde_entries(&f.attrs)
                .iter()
                .any(|e| e.key == "serialize_with" || e.key == "with");
            let overridden = scan::ts_args(&f.attrs).iter().any(|a| {
                a.split(',').any(|p| {
                    let p = p.trim();
                    p.starts_with("type =") || p.starts_with("as =")
                })
            });
            if writes_other && !overridden {
                missing_override.push(format!(
                    "{} field {}",
                    item.path,
                    f.name.clone().unwrap_or_default()
                ));
            }
        }
    }
    assert!(
        missing_override.is_empty(),
        "serialize_with/with without #[ts(type|as)]: {missing_override:?}"
    );
    let reviewed: BTreeSet<(String, String, String)> = names::REVIEWED_SERDE_ATTRIBUTES
        .iter()
        .map(|(path, position, what, _, _)| {
            (
                (*path).to_owned(),
                (*position).to_owned(),
                (*what).to_owned(),
            )
        })
        .collect();
    let unreviewed: Vec<String> = actual
        .difference(&reviewed)
        .map(|(path, position, what)| {
            format!("({path:?}, {position:?}, {what:?}, <why harmless>, <fixtures>),")
        })
        .collect();
    let stale: Vec<_> = reviewed.difference(&actual).collect();
    assert!(
        unreviewed.is_empty() && stale.is_empty(),
        "unreviewed (review, then add to names::REVIEWED_SERDE_ATTRIBUTES):\n{}\nstale: {stale:#?}",
        unreviewed.join("\n")
    );
}

/// `ts(..)` arguments decide the TypeScript on their own. Each one on an exported type (and on
/// the mirrors) is mechanically justified or reviewed:
/// - `optional` / `optional = nullable` on a field: `optional_fields_match_serde` checks it;
/// - a container `rename` that is the CV-1 name in `names::RENAMES`;
/// - `type = "string"` on a field whose serde row says the field is written as that string;
/// - on a mirror: `flatten`, `optional` and `rename_all`, which `mirrors_match_their_structs` checks;
/// - anything else must be a row of `names::REVIEWED_TS_ARGS`, whose fixture shows the field or
///   variant in real serde output.
#[test]
fn ts_overrides_are_justified_or_reviewed() {
    let src = scan::shared_source();
    let renames: BTreeSet<(&str, &str)> = names::RENAMES.iter().copied().collect();
    // a field's `type = "string"` is justified by its serde row only when that row's reason says
    // the field is written as that string (CSV_STRING, LIST_STRING); any other override needs its
    // own row in REVIEWED_TS_ARGS
    let string_rows: BTreeSet<(&str, &str)> = names::REVIEWED_SERDE_ATTRIBUTES
        .iter()
        .filter(|(_, _, _, reason, _)| {
            *reason == names::CSV_STRING || *reason == names::LIST_STRING
        })
        .map(|(p, pos, _, _, _)| (*p, *pos))
        .collect();
    let mirrors: BTreeSet<&str> = src.mirrored.iter().map(|(_, m)| m.as_str()).collect();
    let mut actual: BTreeSet<(String, String, String)> = BTreeSet::new();
    let mut items: Vec<&scan::Item> = exported_items(&src);
    items.extend(
        src.items
            .iter()
            .filter(|i| mirrors.contains(i.path.as_str())),
    );
    items.extend(&src.wrapped_items);
    for item in items {
        let is_mirror = mirrors.contains(item.path.as_str());
        for (position, arg) in scan::ts_arg_sites(item) {
            let key = arg.split([' ', '=']).next().unwrap_or_default();
            let field = position.contains("field ");
            let justified = match key {
                "optional" if field => arg.replace(' ', "") != "optional=false",
                "rename" if position == "container" => {
                    let name = arg
                        .split_once('=')
                        .map(|(_, v)| v.trim().trim_matches('"'))
                        .unwrap_or_default();
                    renames.contains(&(item.path.as_str(), name))
                }
                "type" if field && arg == "type = \"string\"" => {
                    string_rows.contains(&(item.path.as_str(), position.as_str()))
                }
                "flatten" | "optional" | "rename_all" if is_mirror => true,
                _ => false,
            };
            if !justified {
                actual.insert((item.path.clone(), position, arg));
            }
        }
    }
    let reviewed: BTreeSet<(String, String, String)> = names::REVIEWED_TS_ARGS
        .iter()
        .map(|(p, pos, a, _, _, _)| ((*p).to_owned(), (*pos).to_owned(), (*a).to_owned()))
        .collect();
    let unreviewed: Vec<String> = actual
        .difference(&reviewed)
        .map(|(p, pos, a)| {
            format!("({p:?}, {pos:?}, {a:?}, <why the TS is right>, <fixture>, <probe>),")
        })
        .collect();
    let stale: Vec<_> = reviewed.difference(&actual).collect();
    assert!(
        unreviewed.is_empty() && stale.is_empty(),
        "ts(..) overrides not justified (review, then add to names::REVIEWED_TS_ARGS):\n{}\nstale: {stale:#?}",
        unreviewed.join("\n")
    );
    // each row's fixture shows the overridden field or variant in real serde output
    let fixtures: BTreeMap<String, serde_json::Value> = all_fixtures()
        .into_iter()
        .map(|f| (f.name, f.value))
        .collect();
    fn has_key(v: &serde_json::Value, k: &str) -> bool {
        match v {
            serde_json::Value::Object(m) => m.contains_key(k) || m.values().any(|x| has_key(x, k)),
            serde_json::Value::Array(a) => a.iter().any(|x| has_key(x, k)),
            _ => false,
        }
    }
    fn has_value(v: &serde_json::Value, s: &str) -> bool {
        match v {
            serde_json::Value::String(x) => x == s,
            serde_json::Value::Object(m) => m.values().any(|x| has_value(x, s)),
            serde_json::Value::Array(a) => a.iter().any(|x| has_value(x, s)),
            _ => false,
        }
    }
    for (path, position, arg, _, fixture, probe) in names::REVIEWED_TS_ARGS {
        let v = fixtures
            .get(*fixture)
            .unwrap_or_else(|| panic!("{path} {position} `{arg}` cites missing fixture {fixture}"));
        let ok = match probe.split_once(':') {
            Some(("key", k)) => has_key(v, k),
            Some(("value", s)) => has_value(v, s),
            _ => false,
        };
        assert!(
            ok,
            "{path} {position} `{arg}`: fixture {fixture} does not show {probe}"
        );
    }
}

/// serde impls generated by a `macro_rules!` have no type name the scan can tie to an export;
/// each must be reviewed by location.
#[test]
fn macro_generated_serde_impls_are_reviewed() {
    let src = scan::shared_source();
    let reviewed: BTreeSet<&str> = names::REVIEWED_MACRO_IMPLS
        .iter()
        .map(|(at, _)| *at)
        .collect();
    let actual: BTreeSet<&str> = src.macro_serde.iter().map(String::as_str).collect();
    let unreviewed: Vec<_> = actual.difference(&reviewed).collect();
    let stale: Vec<_> = reviewed.difference(&actual).collect();
    assert!(
        unreviewed.is_empty() && stale.is_empty(),
        "unreviewed: {unreviewed:?}; stale: {stale:?}"
    );
}

/// A hand-written `impl Serialize`/`impl Deserialize` decides the JSON on its own; ts-rs only
/// sees the type definition. Every exported type with one is reviewed.
#[test]
fn hand_written_serde_impls_are_reviewed() {
    let src = scan::shared_source();
    let exported: BTreeSet<String> = checked_types()
        .into_iter()
        .map(|e| e.rust.trim_start_matches("shared::").to_owned())
        .collect();
    let actual: BTreeSet<&str> = src
        .hand_serde
        .iter()
        .map(|(p, _)| p.as_str())
        .filter(|p| exported.contains(*p))
        .collect();
    let reviewed: BTreeSet<&str> = names::REVIEWED_HAND_IMPLS
        .iter()
        .map(|(p, _, _)| *p)
        .collect();
    let unreviewed: Vec<_> = actual.difference(&reviewed).collect();
    let stale: Vec<_> = reviewed.difference(&actual).collect();
    assert!(
        unreviewed.is_empty() && stale.is_empty(),
        "exported types with a hand-written serde impl not in names::REVIEWED_HAND_IMPLS: {unreviewed:?}; stale rows: {stale:?}"
    );
}

/// The optionality rule on every exported struct and struct variant: a key serde may leave out
/// (`skip_serializing_if`, `skip_serializing`, or an `Option` under `#[skip_serializing_none]`) is
/// `name?: T` in TypeScript (without `| null` for an `Option`); every other key is required.
#[test]
fn optional_fields_match_serde() {
    let src = scan::shared_source();
    let mirrored: BTreeSet<&str> = src.mirrored.iter().map(|(r, _)| r.as_str()).collect();
    let mut problems = Vec::new();
    for item in exported_items(&src)
        .into_iter()
        .filter(|i| !mirrored.contains(i.path.as_str()))
    {
        for (form, option) in scan::field_forms(item) {
            if !form.agrees(option) {
                problems.push(format!(
                    "{} {}: serde may omit it: {}; TS optional: {}; TS drops null: {}",
                    item.path, form.position, form.omittable, form.ts_optional, form.ts_drops_null
                ));
            }
        }
    }
    assert!(problems.is_empty(), "{}", problems.join("\n"));
}

/// `UpdateNullable`/`UpdateNonNullable` write their Keep variant as `null`; their TS types assume
/// Keep is never written. So every field of those types is skipped on Keep, or spells its TS type
/// itself (and has a fixture of the Keep form).
#[test]
fn update_fields_are_skipped_on_keep_or_typed() {
    let src = scan::shared_source();
    let mut problems = Vec::new();
    for item in exported_items(&src) {
        let fields: Vec<&scan::Field> = match &item.shape {
            scan::Shape::Struct(fs) => fs.iter().collect(),
            scan::Shape::Enum(vs) => vs.iter().flat_map(|v| v.fields.iter()).collect(),
        };
        for f in fields.into_iter().filter(|f| {
            f.ty.starts_with("UpdateNullable<") || f.ty.starts_with("UpdateNonNullable<")
        }) {
            let skipped = scan::serde_entries(&f.attrs)
                .iter()
                .any(|e| e.key == "skip_serializing_if" && e.text.contains("is_keep"));
            let typed = scan::ts_args(&f.attrs)
                .iter()
                .any(|a| a.starts_with("as =") || a.starts_with("type ="));
            if !skipped && !typed {
                problems.push(format!(
                    "{} field {}",
                    item.path,
                    f.name.clone().unwrap_or_default()
                ));
            }
        }
    }
    assert!(
        problems.is_empty(),
        "Update* fields written as null on Keep with a TS type that cannot say so: {problems:?}"
    );
}

/// A `ts_via_mirror!` mirror has the same fields, in the same order, with the same wire names,
/// types (a flattened `Option<T>` as `FlattenOption<T>`) and optionality as the real struct.
#[test]
fn mirrors_match_their_structs() {
    let src = scan::shared_source();
    assert!(
        !src.mirrored.is_empty(),
        "the scan found no ts_via_mirror! use"
    );
    for (real, mirror) in &src.mirrored {
        let r = src
            .items
            .iter()
            .find(|i| &i.path == real)
            .expect("real struct");
        let m = src
            .items
            .iter()
            .find(|i| &i.path == mirror)
            .expect("mirror struct");
        let d = scan::mirror_differences(r, m);
        assert!(d.is_empty(), "{real} vs {mirror}: {d:?}");
    }
}

/// Every exported type with a key serde may leave out has a fixture pair showing the key absent
/// and present (`omissions.rs`), or a reviewed exception.
#[test]
fn omittable_keys_have_fixtures() {
    let src = scan::shared_source();
    let pairs: BTreeMap<String, omissions::Pair> = omissions::all()
        .into_iter()
        .map(|p| (p.rust.clone(), p))
        .collect();
    let exceptions: BTreeSet<&str> = names::REVIEWED_OMISSION_EXCEPTIONS
        .iter()
        .map(|(p, _, _)| *p)
        .collect();
    let mut problems = Vec::new();
    let mut needed = BTreeSet::new();
    for item in exported_items(&src) {
        let omittable: Vec<scan::FieldForm> = scan::field_forms(item)
            .into_iter()
            .map(|(f, _)| f)
            .filter(|f| f.omittable)
            .collect();
        if omittable.is_empty() {
            continue;
        }
        needed.insert(item.path.clone());
        if exceptions.contains(item.path.as_str()) {
            continue;
        }
        let Some(pair) = pairs.get(&item.path) else {
            problems.push(format!(
                "{}: no omission fixture pair and no reviewed exception",
                item.path
            ));
            continue;
        };
        let object = |v: &serde_json::Value,
                      f: &scan::FieldForm|
         -> Option<serde_json::Map<String, serde_json::Value>> {
            match &f.variant_key {
                Some(tag) => v.get(tag).and_then(|x| x.as_object()).cloned(),
                None => v.as_object().cloned(),
            }
        };
        for f in &omittable {
            let absent = object(&pair.absent.value, f);
            let present = object(&pair.present.value, f);
            if absent.as_ref().is_none_or(|o| o.contains_key(&f.wire_name)) {
                problems.push(format!(
                    "{} {}: `{}` is not left out in {}",
                    item.path, f.position, f.wire_name, pair.absent.name
                ));
            }
            if present
                .as_ref()
                .is_none_or(|o| !o.contains_key(&f.wire_name))
            {
                problems.push(format!(
                    "{} {}: `{}` is missing in {}",
                    item.path, f.position, f.wire_name, pair.present.name
                ));
            }
        }
    }
    for p in pairs.keys() {
        if !needed.contains(p) {
            problems.push(format!(
                "{p}: omission pair for a type without omittable keys"
            ));
        }
    }
    for p in &exceptions {
        if !needed.contains(*p) || pairs.contains_key(*p) {
            problems.push(format!("{p}: stale omission exception"));
        }
    }
    assert!(problems.is_empty(), "{}", problems.join("\n"));
}

#[test]
fn path_part_formats_match_rust() {
    use shared::api::endpoints::PathPart;
    use shared::domain::asset::AssetType;
    use shared::domain::session::{GetOAuthUrlServiceKind, OAuthUrlKind};
    for v in [
        AssetType::Jig,
        AssetType::Playlist,
        AssetType::Resource,
        AssetType::Course,
    ] {
        assert_eq!(serde_json::to_value(v).expect("json"), v.get_path_string());
    }
    for v in [OAuthUrlKind::Login, OAuthUrlKind::Register] {
        assert_eq!(serde_json::to_value(v).expect("json"), v.get_path_string());
    }
    assert_eq!(
        serde_json::to_value(GetOAuthUrlServiceKind::Google).expect("json"),
        GetOAuthUrlServiceKind::Google.get_path_string()
    );
    // the derived PathPart formats the inner i32, not JigCode's zero-padded ToString
    assert_eq!(
        shared::domain::jig::codes::JigCode(4321).get_path_string(),
        "4321"
    );
}

/// Saved module payload roots (what `jig_data_module.contents` stores), for the reachability check.
fn saved_payload_roots(r: &mut Reach) {
    use shared::domain::module::body;
    r.root::<body::Body>();
    r.root::<body::memory::ModuleData>();
    r.root::<body::matching::ModuleData>();
    r.root::<body::flashcards::ModuleData>();
    r.root::<body::card_quiz::ModuleData>();
    r.root::<body::poster::ModuleData>();
    r.root::<body::video::ModuleData>();
    r.root::<body::embed::ModuleData>();
    r.root::<body::tapping_board::ModuleData>();
    r.root::<body::drag_drop::ModuleData>();
    r.root::<body::cover::ModuleData>();
    r.root::<body::resource_cover::ModuleData>();
    r.root::<body::find_answer::ModuleData>();
    r.root::<body::tracing::ModuleData>();
    r.root::<body::word_puzzles::ModuleData>();
    r.root::<body::html_package::ModuleData>();
    r.root::<body::alef_bet_wheel::ModuleData>();
    r.root::<body::shoresh_wheel::ModuleData>();
    r.root::<body::dig_site::ModuleData>();
    r.root::<body::say_it::ModuleData>();
    r.root::<body::legacy::ModuleData>();
    r.root::<body::legacy::slide::Slide>();
}
