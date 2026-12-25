//! `fixtures.ts` and `query-fixtures.ts`: every golden inlined as a literal and checked with
//! `satisfies`, so the TypeScript compiler proves the generated types accept the real JSON.

use std::collections::BTreeSet;

use super::emit::{import_line, referenced_names, HEADER};
use super::golden::{canonical, Direction, Fixture, QueryGolden};

fn ident(name: &str) -> String {
    let mut out = String::new();
    let mut upper = false;
    for c in name.chars() {
        if c == '-' || c == '.' || c == '_' {
            upper = true;
        } else if upper {
            out.extend(c.to_uppercase());
            upper = false;
        } else {
            out.push(c);
        }
    }
    out
}

/// A JSON value as a TypeScript literal (JSON is valid TS; indentation added for nesting).
fn literal(v: &serde_json::Value, indent: usize) -> String {
    let text = super::golden::pretty(&canonical(v));
    let pad = "  ".repeat(indent);
    let mut out = String::new();
    for (i, line) in text.trim_end().lines().enumerate() {
        if i > 0 {
            out.push('\n');
            out.push_str(&pad);
        }
        out.push_str(line);
    }
    out
}

pub fn render_fixtures(fixtures: &[Fixture], exported: &BTreeSet<String>) -> String {
    let mut used = BTreeSet::new();
    for f in fixtures {
        used.extend(referenced_names(&f.ts_type, exported));
    }
    let mut out = String::from(HEADER);
    out.push('\n');
    out.push_str(&import_line(&used));
    let mut sorted: Vec<&Fixture> = fixtures.iter().collect();
    sorted.sort_by(|a, b| a.name.cmp(&b.name));
    for f in sorted {
        out.push('\n');
        let note = match f.direction {
            Direction::Wire => "",
            Direction::Input => "/** Accepted on input only; see fixtures/{name}.json for what the backend reads. */\n",
            Direction::WasmClientSent => "/** What a wasm-built client sent; the backend form ignores the extra field. */\n",
        };
        out.push_str(&note.replace("{name}", &f.name));
        out.push_str(&format!(
            "export const {} = {} satisfies {};\n",
            ident(&f.name),
            literal(&f.value, 0),
            f.ts_type
        ));
    }
    out
}

pub fn render_queries(queries: &[QueryGolden]) -> String {
    let mut out = String::from(HEADER);
    out.push('\n');
    out.push_str("import type { Endpoints } from \"./endpoints\";\n\n");
    out.push_str(
        "/** Query-string goldens: the old client's serde_qs 0.8.5 encoding of `value`. */\n",
    );
    out.push_str("export const queryFixtures = {\n");
    for q in queries {
        let key = serde_json::to_string(q.endpoint).expect("key");
        out.push_str(&format!(
            "  {key}: {{\n    value: {} satisfies Endpoints[{key}][\"req\"],\n    query: {},\n    backend: {},\n  }},\n",
            literal(&q.value, 2),
            serde_json::to_string(&q.query).expect("query"),
            serde_json::to_string(q.backend).expect("backend"),
        ));
    }
    out.push_str("};\n");
    out
}
