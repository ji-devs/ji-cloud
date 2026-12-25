//! `endpoints.ts`: the type-level map `Endpoints` and the `endpoints` value with the same facts.

use std::collections::BTreeSet;

use super::emit::{import_line, referenced_names, HEADER};
use super::endpoints::{Entry, Flag};

fn q(s: &str) -> String {
    serde_json::to_string(s).expect("string literal")
}

struct FlagView {
    raw_body: Option<&'static str>,
    req_in_query: Option<&'static str>,
    no_backend_route: Option<&'static str>,
    empty_success_body: Option<(u16, &'static str)>,
    text_csv: Option<&'static str>,
    success_body_differs: Option<(u16, &'static str, &'static str)>,
}

fn flags(e: &Entry) -> FlagView {
    let mut v = FlagView {
        raw_body: None,
        req_in_query: None,
        no_backend_route: None,
        empty_success_body: None,
        text_csv: None,
        success_body_differs: None,
    };
    for f in &e.flags {
        match *f {
            Flag::RawBody(s) => v.raw_body = Some(s),
            Flag::ReqInQuery(s) => v.req_in_query = Some(s),
            Flag::NoBackendRoute(s) => v.no_backend_route = Some(s),
            Flag::EmptySuccessBody(code, s) => v.empty_success_body = Some((code, s)),
            Flag::TextCsv(s) => v.text_csv = Some(s),
            Flag::SuccessBodyDiffers(code, body, s) => {
                v.success_body_differs = Some((code, body, s))
            }
        }
    }
    v
}

fn source(s: Option<&str>) -> String {
    s.map_or_else(|| "null".to_owned(), |s| format!("{{ source: {} }}", q(s)))
}

fn flags_literal(e: &Entry) -> String {
    let f = flags(e);
    let empty = f.empty_success_body.map_or_else(
        || "null".to_owned(),
        |(code, s)| format!("{{ status: {code}, source: {} }}", q(s)),
    );
    let differs = f.success_body_differs.map_or_else(
        || "null".to_owned(),
        |(code, body, s)| {
            format!(
                "{{ status: {code}, bodyType: {}, source: {} }}",
                q(body),
                q(s)
            )
        },
    );
    let csv = f.text_csv.map_or_else(
        || "null".to_owned(),
        |s| format!("{{ delimiter: \"\\t\", source: {} }}", q(s)),
    );
    format!(
        "{{ rawBody: {}, reqInQuery: {}, noBackendRoute: {}, emptySuccessBody: {}, successBodyDiffers: {}, textCsv: {} }}",
        source(f.raw_body),
        source(f.req_in_query),
        source(f.no_backend_route),
        empty,
        differs,
        csv,
    )
}

fn parts_type(e: &Entry) -> String {
    format!("readonly {}", parts_literal(e))
}

fn parts_literal(e: &Entry) -> String {
    let names = e.part_names();
    let items: Vec<String> = names
        .iter()
        .zip(&e.parts)
        .map(|(n, p)| format!("{{ name: {}, format: {} }}", q(n), q(p.format)))
        .collect();
    format!("[{}]", items.join(", "))
}

fn params_type(e: &Entry) -> String {
    let names = e.part_names();
    if names.is_empty() {
        return "{ [key: string]: never }".to_owned();
    }
    let items: Vec<String> = names
        .iter()
        .zip(&e.parts)
        .map(|(n, p)| format!("{n}: {}", p.ts))
        .collect();
    format!("{{ {} }}", items.join("; "))
}

pub fn render(entries: &[Entry], exported: &BTreeSet<String>) -> String {
    let mut used = BTreeSet::new();
    for e in entries {
        for expr in [&e.req, &e.res, &e.err] {
            used.extend(referenced_names(expr, exported));
        }
        for p in &e.parts {
            used.extend(referenced_names(&p.ts, exported));
        }
    }
    let mut out = String::from(HEADER);
    out.push('\n');
    out.push_str(&import_line(&used));
    out.push_str(
        "
/** How a path part becomes a segment: see documentation/docs/frontend/contract.md. */
export type PathPartFormat = \"uuid\" | \"decimal\" | \"serde-string\" | \"unimplemented\";

/** A documented irregularity, with the source line that shows it. */
export type FlagSource = { source: string };

/** Facts about one endpoint, at type level. `req` travels as `reqIn` says. */
export type EndpointShape = {
  method: \"GET\" | \"POST\" | \"PUT\" | \"PATCH\" | \"DELETE\";
  path: string;
  pathParts: ReadonlyArray<{ name: string; format: PathPartFormat }>;
  pathParams: object;
  req: unknown;
  reqIn: \"query\" | \"json\" | \"none\";
  res: unknown;
  err: unknown;
  flags: {
    rawBody: FlagSource | null;
    reqInQuery: FlagSource | null;
    noBackendRoute: FlagSource | null;
    emptySuccessBody: (FlagSource & { status: number }) | null;
    successBodyDiffers: (FlagSource & { status: number; bodyType: string }) | null;
    textCsv: (FlagSource & { delimiter: \"\\t\" }) | null;
  };
};

export type Endpoints = {
",
    );
    for e in entries {
        out.push_str(&format!(
            "  {}: {{\n    method: {};\n    path: {};\n    pathParts: {};\n    pathParams: {};\n    req: {};\n    reqIn: {};\n    res: {};\n    err: {};\n    flags: {};\n  }};\n",
            q(&e.key),
            q(e.method),
            q(e.path),
            parts_type(e),
            params_type(e),
            if e.req_is_unit { "null".to_owned() } else { e.req.clone() },
            q(e.req_in()),
            e.res,
            e.err,
            flags_literal(e),
        ));
    }
    out.push_str("};\n\nexport type EndpointKey = keyof Endpoints;\n\n");
    out.push_str(
        "/** The runtime facts of `Endpoints` (everything except the payload types). */\n",
    );
    out.push_str("export type EndpointMeta<K extends EndpointKey> = Pick<Endpoints[K], \"method\" | \"path\" | \"pathParts\" | \"reqIn\" | \"flags\">;\n\n");
    out.push_str("export const endpoints = {\n");
    for e in entries {
        out.push_str(&format!(
            "  {}: {{ method: {}, path: {}, pathParts: {}, reqIn: {}, flags: {} }},\n",
            q(&e.key),
            q(e.method),
            q(e.path),
            parts_literal(e),
            q(e.req_in()),
            flags_literal(e),
        ));
    }
    out.push_str("} as const satisfies { readonly [K in EndpointKey]: EndpointMeta<K> };\n\n");
    out.push_str(&format!(
        "/** All {} endpoint keys, sorted. */\nexport const endpointKeys = [\n",
        entries.len()
    ));
    for e in entries {
        out.push_str(&format!("  {},\n", q(&e.key)));
    }
    out.push_str("] as const satisfies ReadonlyArray<EndpointKey>;\n");
    out
}
