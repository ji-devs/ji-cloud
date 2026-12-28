//! Fixture plumbing shared by both test targets. Nothing here depends on ts-rs, so the
//! `contract_fixtures` target (built with `--features backend` only) writes the same JSON.

use serde::{de::DeserializeOwned, Serialize};
use serde_json::Value;

/// Implemented by every type when the `ts` feature is off, by `TS` types when it is on, so the
/// same fixture code compiles in both targets.
#[cfg(feature = "ts")]
pub trait Typed: ts_rs::TS + 'static {}
#[cfg(feature = "ts")]
impl<T: ts_rs::TS + 'static> Typed for T {}
#[cfg(not(feature = "ts"))]
pub trait Typed {}
#[cfg(not(feature = "ts"))]
impl<T> Typed for T {}

#[cfg(feature = "ts")]
pub fn ts_name<T: Typed>() -> String {
    T::name(&ts_rs::Config::new().with_large_int("number"))
}
#[cfg(not(feature = "ts"))]
pub fn ts_name<T: Typed>() -> String {
    String::new()
}

/// What a fixture shows.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Direction {
    /// The JSON serde produces under `backend`, which the backend also accepts back.
    Wire,
    /// Accepted on input only (legacy or alternate forms); `value` is the literal sent.
    Input,
    /// What a wasm-built client sent for a field whose wire form depends on the `backend` feature.
    WasmClientSent,
}

impl Direction {
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Wire => "wire",
            Self::Input => "input",
            Self::WasmClientSent => "wasm-client-sent",
        }
    }
}

pub struct Fixture {
    /// file stem, kebab-case
    pub name: String,
    pub direction: Direction,
    pub value: Value,
    /// TypeScript type expression the value must satisfy (empty without the `ts` feature); only
    /// the `contract` target reads it
    #[allow(dead_code)]
    pub ts_type: String,
    /// for input fixtures: what the backend form re-serializes the input to
    pub reemits: Option<Value>,
}

fn json<T: Serialize>(v: &T) -> Value {
    serde_json::to_value(v).expect("serialize fixture")
}

/// A wire fixture: serialize, then assert deserialize -> serialize gives the same JSON.
pub fn wire<T: Serialize + DeserializeOwned + Typed>(name: &str, value: &T) -> Fixture {
    let first = json(value);
    let back: T = serde_json::from_value(first.clone())
        .unwrap_or_else(|e| panic!("{name}: does not deserialize back: {e}\n{first}"));
    assert_eq!(
        json(&back),
        first,
        "{name}: serialize -> deserialize -> serialize changed the JSON"
    );
    Fixture {
        name: name.to_owned(),
        direction: Direction::Wire,
        value: first,
        ts_type: ts_name::<T>(),
        reemits: None,
    }
}

/// A wire fixture whose JSON is also pinned to a hand-written literal, so the golden is not only
/// checked against itself.
pub fn wire_expect<T: Serialize + DeserializeOwned + Typed>(
    name: &str,
    value: &T,
    expected: Value,
) -> Fixture {
    let f = wire(name, value);
    assert_eq!(
        f.value, expected,
        "{name}: serde output differs from the hand-written expectation"
    );
    f
}

/// Serialize-only types (no Deserialize impl): the JSON is pinned to a literal instead of a round trip.
pub fn emit_only<T: Serialize + Typed>(name: &str, value: &T, expected: Value) -> Fixture {
    let v = json(value);
    assert_eq!(
        v, expected,
        "{name}: serde output differs from the hand-written expectation"
    );
    Fixture {
        name: name.to_owned(),
        direction: Direction::Wire,
        value: v,
        ts_type: ts_name::<T>(),
        reemits: None,
    }
}

/// An input-only form: the literal deserializes into `T` (the backend form) and re-serializes to
/// `reemits`. `ts_type` is the TypeScript type the literal satisfies.
pub fn input<T: Serialize + DeserializeOwned>(
    name: &str,
    direction: Direction,
    literal: Value,
    ts_type: &str,
    reemits: Value,
) -> Fixture {
    let parsed: T = serde_json::from_value(literal.clone())
        .unwrap_or_else(|e| panic!("{name}: the backend form does not accept the input: {e}"));
    assert_eq!(
        json(&parsed),
        reemits,
        "{name}: the backend form re-serializes the input differently"
    );
    let ts_type = if cfg!(feature = "ts") {
        ts_type.to_owned()
    } else {
        String::new()
    };
    Fixture {
        name: name.to_owned(),
        direction,
        value: literal,
        ts_type,
        reemits: Some(reemits),
    }
}

/// A form the backend type does NOT read: the literal must fail to deserialize into `T`. Used for
/// a wasm-built client's form that differs from the backend's, to pin the mismatch.
pub fn input_rejected<T: DeserializeOwned>(
    name: &str,
    direction: Direction,
    literal: Value,
    ts_type: &str,
) -> Fixture {
    assert!(
        serde_json::from_value::<T>(literal.clone()).is_err(),
        "{name}: the backend form now reads this input; update the fixture and the docs"
    );
    let ts_type = if cfg!(feature = "ts") {
        ts_type.to_owned()
    } else {
        String::new()
    };
    Fixture {
        name: name.to_owned(),
        direction,
        value: literal,
        ts_type,
        reemits: Some(Value::String("rejected".into())),
    }
}

/// Recursively sorts object keys: fixture files must not depend on serde_json's map feature
/// flags or on HashMap iteration order.
pub fn canonical(v: &Value) -> Value {
    match v {
        Value::Object(m) => {
            let mut keys: Vec<&String> = m.keys().collect();
            keys.sort();
            let mut out = serde_json::Map::new();
            for k in keys {
                out.insert(k.clone(), canonical(&m[k]));
            }
            Value::Object(out)
        }
        Value::Array(a) => Value::Array(a.iter().map(canonical).collect()),
        other => other.clone(),
    }
}

/// Pretty JSON with keys in sorted order regardless of the map implementation.
pub fn pretty(v: &Value) -> String {
    fn go(v: &Value, indent: usize, out: &mut String) {
        let pad = "  ".repeat(indent + 1);
        match v {
            Value::Object(m) if !m.is_empty() => {
                let mut keys: Vec<&String> = m.keys().collect();
                keys.sort();
                out.push_str("{\n");
                for (i, k) in keys.iter().enumerate() {
                    out.push_str(&pad);
                    out.push_str(&serde_json::to_string(k).expect("key"));
                    out.push_str(": ");
                    go(&m[*k], indent + 1, out);
                    if i + 1 < keys.len() {
                        out.push(',');
                    }
                    out.push('\n');
                }
                out.push_str(&"  ".repeat(indent));
                out.push('}');
            }
            Value::Array(a) if !a.is_empty() => {
                out.push_str("[\n");
                for (i, x) in a.iter().enumerate() {
                    out.push_str(&pad);
                    go(x, indent + 1, out);
                    if i + 1 < a.len() {
                        out.push(',');
                    }
                    out.push('\n');
                }
                out.push_str(&"  ".repeat(indent));
                out.push(']');
            }
            other => out.push_str(&serde_json::to_string(other).expect("scalar")),
        }
    }
    let mut out = String::new();
    go(v, 0, &mut out);
    out.push('\n');
    out
}

pub const JSON_NOTE: &str = "Generated, do not edit. Regenerate with `task contract:generate`.";

/// A query-string golden: the old client encoded `value` with serde_qs 0.8.5 as `query`; the
/// backend decodes queries with actix `web::Query` (serde_urlencoded), with the outcome recorded.
pub struct QueryGolden {
    pub endpoint: &'static str,
    /// exported TypeScript name of the request type
    pub type_name: String,
    pub value: Value,
    pub query: String,
    /// `decodes` (to the same value), `decodes-differently` (fields lost or changed: `decoded`
    /// holds what the backend sees), or `rejects`
    pub backend: &'static str,
    pub decoded: Option<Value>,
}

pub fn query<T: Serialize + DeserializeOwned + Typed>(
    endpoint: &'static str,
    value: &T,
) -> QueryGolden {
    let json_value = json(value);
    let query = serde_qs::to_string(value).unwrap_or_else(|e| panic!("{endpoint}: serde_qs: {e}"));
    let (backend, decoded) = match actix_web::web::Query::<T>::from_query(&query) {
        Ok(q) => {
            let d = json(&q.into_inner());
            if d == json_value {
                ("decodes", None)
            } else {
                ("decodes-differently", Some(d))
            }
        }
        Err(_) => ("rejects", None),
    };
    let type_name = super::names::ts_name_of(
        std::any::type_name::<T>()
            .split('<')
            .next()
            .unwrap_or_default(),
    );
    #[cfg(feature = "ts")]
    assert_eq!(type_name, ts_name::<T>(), "{endpoint}: request type name");
    QueryGolden {
        endpoint,
        type_name,
        value: json_value,
        query,
        backend,
        decoded,
    }
}

/// The JSON files of every fixture and query golden: `fixtures/<name>.json`, `fixtures/query/<endpoint>.json`.
pub fn files(fixtures: &[Fixture], queries: &[QueryGolden]) -> Vec<(String, String)> {
    let mut out = Vec::new();
    let mut names = std::collections::BTreeSet::new();
    for f in fixtures {
        assert!(
            names.insert(f.name.clone()),
            "duplicate fixture name {}",
            f.name
        );
        let mut m = serde_json::Map::new();
        m.insert("//".into(), Value::String(JSON_NOTE.into()));
        m.insert(
            "direction".into(),
            Value::String(f.direction.as_str().into()),
        );
        m.insert("value".into(), canonical(&f.value));
        match &f.reemits {
            Some(Value::String(r)) if r == "rejected" => {
                m.insert(
                    "backendReads".into(),
                    Value::String("rejected: the backend type does not deserialize this".into()),
                );
            }
            Some(r) => {
                m.insert("backendReads".into(), canonical(r));
            }
            None => {}
        }
        out.push((
            format!("fixtures/{}.json", f.name),
            pretty(&Value::Object(m)),
        ));
    }
    for q in queries {
        let mut m = serde_json::Map::new();
        m.insert("//".into(), Value::String(JSON_NOTE.into()));
        m.insert("endpoint".into(), Value::String(q.endpoint.into()));
        m.insert("type".into(), Value::String(q.type_name.clone()));
        m.insert("value".into(), canonical(&q.value));
        m.insert("query".into(), Value::String(q.query.clone()));
        m.insert("backend".into(), Value::String(q.backend.into()));
        if let Some(d) = &q.decoded {
            m.insert("backendDecoded".into(), canonical(d));
        }
        out.push((
            format!("fixtures/query/{}.json", q.endpoint),
            pretty(&Value::Object(m)),
        ));
    }
    out
}
