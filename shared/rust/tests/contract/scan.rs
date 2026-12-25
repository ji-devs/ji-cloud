//! Source scanners for the completeness tests. They read Rust source as text on purpose: the
//! questions asked ("does every `impl ApiEndpoint` appear in the registry", "which routes does the
//! backend register") are about source the contract cannot import.

use std::collections::{BTreeMap, BTreeSet};
use std::path::{Path, PathBuf};

/// Repository root, two levels above this crate's manifest.
pub fn repo_root() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../..")
        .canonicalize()
        .expect("repo root")
}

/// All `.rs` files under `dir`, sorted so every scan is deterministic.
pub fn rust_files(dir: &Path) -> Vec<PathBuf> {
    let mut out = Vec::new();
    let mut stack = vec![dir.to_path_buf()];
    while let Some(d) = stack.pop() {
        for entry in std::fs::read_dir(&d).expect("read_dir") {
            let path = entry.expect("dir entry").path();
            if path.is_dir() {
                stack.push(path);
            } else if path.extension().is_some_and(|e| e == "rs") {
                out.push(path);
            }
        }
    }
    out.sort();
    out
}

/// Replaces comments with spaces (newlines kept, so line numbers survive) and leaves string and
/// char literals intact.
pub fn strip_comments(src: &str) -> String {
    let b = src.as_bytes();
    let mut out = String::with_capacity(src.len());
    let mut i = 0;
    let blank = |s: &[u8], out: &mut String| {
        for &c in s {
            out.push(if c == b'\n' { '\n' } else { ' ' });
        }
    };
    while i < b.len() {
        if b[i] == b'/' && i + 1 < b.len() && b[i + 1] == b'/' {
            let end = src[i..].find('\n').map_or(b.len(), |n| i + n);
            blank(&b[i..end], &mut out);
            i = end;
        } else if b[i] == b'/' && i + 1 < b.len() && b[i + 1] == b'*' {
            let (mut j, mut depth) = (i + 2, 1);
            while j < b.len() && depth > 0 {
                if b[j] == b'/' && j + 1 < b.len() && b[j + 1] == b'*' {
                    depth += 1;
                    j += 2;
                } else if b[j] == b'*' && j + 1 < b.len() && b[j + 1] == b'/' {
                    depth -= 1;
                    j += 2;
                } else {
                    j += 1;
                }
            }
            blank(&b[i..j], &mut out);
            i = j;
        } else if b[i] == b'r'
            && i + 1 < b.len()
            && (b[i + 1] == b'"' || b[i + 1] == b'#')
            && (i == 0 || !is_ident(b[i - 1]))
        {
            let mut j = i + 1;
            let mut hashes = 0;
            while j < b.len() && b[j] == b'#' {
                hashes += 1;
                j += 1;
            }
            if j < b.len() && b[j] == b'"' {
                let close = format!("\"{}", "#".repeat(hashes));
                let end = src[j + 1..]
                    .find(&close)
                    .map_or(b.len(), |n| j + 1 + n + close.len());
                out.push_str(&src[i..end]);
                i = end;
            } else {
                out.push(b[i] as char);
                i += 1;
            }
        } else if b[i] == b'"' {
            let mut j = i + 1;
            while j < b.len() && b[j] != b'"' {
                j += if b[j] == b'\\' { 2 } else { 1 };
            }
            out.push_str(&src[i..=j.min(b.len() - 1)]);
            i = j + 1;
        } else if b[i] == b'\'' {
            // a char literal ('x', '\n', '\u{..}') or a lifetime ('a)
            let rest = &src[i..];
            let len = if rest.starts_with("'\\") {
                rest[2..].find('\'').map(|n| n + 3)
            } else if rest.chars().nth(2) == Some('\'') {
                Some(rest.chars().take(3).map(char::len_utf8).sum())
            } else {
                None
            };
            match len {
                Some(n) => {
                    out.push_str(&rest[..n]);
                    i += n;
                }
                None => {
                    out.push('\'');
                    i += 1;
                }
            }
        } else {
            let ch = src[i..].chars().next().expect("char");
            out.push(ch);
            i += ch.len_utf8();
        }
    }
    out
}

const fn is_ident(c: u8) -> bool {
    c.is_ascii_alphanumeric() || c == b'_'
}

/// A token of comment-free source: identifiers, punctuation (`::` is one token), literals.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Tok {
    pub text: String,
    pub line: usize,
}

pub fn tokenize(src: &str) -> Vec<Tok> {
    let b = src.as_bytes();
    let mut out = Vec::new();
    let (mut i, mut line) = (0, 1);
    while i < b.len() {
        let c = b[i];
        if c == b'\n' {
            line += 1;
            i += 1;
        } else if c.is_ascii_whitespace() {
            i += 1;
        } else if c == b'"'
            || (c == b'r'
                && i + 1 < b.len()
                && (b[i + 1] == b'"' || b[i + 1] == b'#')
                && src[i..]
                    .trim_start_matches('r')
                    .trim_start_matches('#')
                    .starts_with('"'))
        {
            let start = i;
            if c == b'r' {
                let mut hashes = 0;
                i += 1;
                while b[i] == b'#' {
                    hashes += 1;
                    i += 1;
                }
                let close = format!("\"{}", "#".repeat(hashes));
                i = src[i + 1..]
                    .find(&close)
                    .map_or(b.len(), |n| i + 1 + n + close.len());
            } else {
                i += 1;
                while i < b.len() && b[i] != b'"' {
                    i += if b[i] == b'\\' { 2 } else { 1 };
                }
                i += 1;
            }
            let text = &src[start..i.min(b.len())];
            out.push(Tok {
                text: text.to_owned(),
                line,
            });
            line += text.matches('\n').count();
        } else if is_ident(c) {
            let start = i;
            while i < b.len() && is_ident(b[i]) {
                i += 1;
            }
            out.push(Tok {
                text: src[start..i].to_owned(),
                line,
            });
        } else if c == b':' && i + 1 < b.len() && b[i + 1] == b':' {
            out.push(Tok {
                text: "::".into(),
                line,
            });
            i += 2;
        } else if c == b'\'' {
            // char literal or lifetime: keep as a single opaque token
            let rest = &src[i..];
            let n = if rest.starts_with("'\\") {
                rest[2..].find('\'').map_or(1, |n| n + 3)
            } else if rest.chars().nth(2) == Some('\'') {
                rest.chars().take(3).map(char::len_utf8).sum()
            } else {
                1 + rest[1..].bytes().take_while(|&c| is_ident(c)).count()
            };
            out.push(Tok {
                text: rest[..n].to_owned(),
                line,
            });
            i += n;
        } else {
            let ch = src[i..].chars().next().expect("char");
            out.push(Tok {
                text: ch.to_string(),
                line,
            });
            i += ch.len_utf8();
        }
    }
    out
}

/// Index of the token closing the bracket opened at `open`.
pub fn close_of(toks: &[Tok], open: usize) -> usize {
    let mut depth = 0i32;
    for (j, t) in toks.iter().enumerate().skip(open) {
        match t.text.as_str() {
            "(" | "[" | "{" => depth += 1,
            ")" | "]" | "}" => {
                depth -= 1;
                if depth == 0 {
                    return j;
                }
            }
            _ => {}
        }
    }
    panic!("unbalanced brackets from token {open}")
}

/// Module path segments of a source file relative to `root` (`jig/codes.rs` -> `["jig", "codes"]`).
pub fn file_module(root: &Path, file: &Path) -> Vec<String> {
    let rel = file
        .strip_prefix(root)
        .expect("under root")
        .with_extension("");
    let mut segs: Vec<String> = rel
        .iter()
        .map(|s| s.to_string_lossy().into_owned())
        .collect();
    if matches!(segs.last().map(String::as_str), Some("mod" | "lib")) {
        segs.pop();
    }
    segs
}

/// Walks tokens tracking inline `mod name { .. }` blocks; calls `f(module_path, token_index)` for
/// every token outside nested inline modules' own bookkeeping.
fn walk_modules(toks: &[Tok], base: &[String], f: &mut dyn FnMut(&[String], usize)) {
    let mut stack: Vec<(String, i32)> = Vec::new();
    let mut depth = 0i32;
    let mut i = 0;
    while i < toks.len() {
        let t = toks[i].text.as_str();
        if t == "mod" && i + 2 < toks.len() && toks[i + 2].text == "{" {
            stack.push((toks[i + 1].text.clone(), depth));
            depth += 1;
            i += 3;
            continue;
        }
        match t {
            "{" => depth += 1,
            "}" => {
                depth -= 1;
                if stack.last().is_some_and(|(_, d)| *d == depth) {
                    stack.pop();
                }
            }
            _ => {}
        }
        let mut path = base.to_vec();
        path.extend(stack.iter().map(|(n, _)| n.clone()));
        f(&path, i);
        i += 1;
    }
}

/// One `use` binding: the local name and the full path it stands for.
fn parse_use_tree(
    toks: &[Tok],
    mut i: usize,
    prefix: &[String],
    out: &mut Vec<(String, Vec<String>)>,
) -> usize {
    let mut path = prefix.to_vec();
    loop {
        let t = toks[i].text.as_str();
        match t {
            "{" => {
                i += 1;
                loop {
                    if toks[i].text == "}" {
                        return i + 1;
                    }
                    i = parse_use_tree(toks, i, &path, out);
                    if toks[i].text == "," {
                        i += 1;
                    }
                }
            }
            "*" => return i + 1,
            "::" => i += 1,
            "self" => {
                let name = path.last().expect("self needs a parent").clone();
                if toks[i + 1].text == "as" {
                    out.push((toks[i + 2].text.clone(), path));
                    return i + 3;
                }
                out.push((name, path));
                return i + 1;
            }
            _ => {
                path.push(t.to_owned());
                i += 1;
                match toks[i].text.as_str() {
                    "::" => {}
                    "as" => {
                        out.push((toks[i + 1].text.clone(), path));
                        return i + 2;
                    }
                    _ => {
                        out.push((t.to_owned(), path));
                        return i;
                    }
                }
            }
        }
    }
}

/// All `use` bindings of a token stream (optionally only `pub use`), relative to `module`.
pub fn use_bindings(toks: &[Tok], only_pub: bool) -> Vec<(String, Vec<String>)> {
    let mut out = Vec::new();
    for i in 0..toks.len() {
        if toks[i].text != "use" {
            continue;
        }
        let is_pub = i > 0 && toks[i - 1].text == "pub";
        if only_pub && !is_pub {
            continue;
        }
        parse_use_tree(toks, i + 1, &[], &mut out);
    }
    out
}

/// Maps re-exported endpoint names (`user.CreateColor`) to their defining key (`user.colors.Create`).
pub fn endpoint_reexports() -> BTreeMap<String, String> {
    let root = repo_root().join("shared/rust/src/api/endpoints");
    let mut out = BTreeMap::new();
    for file in rust_files(&root) {
        let toks = tokenize(&strip_comments(
            &std::fs::read_to_string(&file).expect("read"),
        ));
        let module = file_module(&root, &file);
        for (name, path) in use_bindings(&toks, true) {
            if matches!(path.first().map(String::as_str), Some("crate" | "super")) {
                continue;
            }
            let mut alias = module.clone();
            alias.push(name);
            let mut target = module.clone();
            target.extend(path);
            if alias != target {
                out.insert(alias.join("."), target.join("."));
            }
        }
    }
    out
}

/// A route registration found in the backend's `configure` functions.
#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord)]
pub enum Route {
    /// `.route(<X as ApiEndpoint>::Path::PATH, X::METHOD...)`, X resolved to a registry key, or
    /// `web::resource(<P as ApiEndpoint>::Path::PATH)..route(X::METHOD...)`. `path_of` is the key
    /// whose path is registered: X itself in the first form, P in the second, where one resource
    /// serves several endpoints of the same path. `resource` tells the resources apart (file and
    /// line of the `web::resource(`), `None` in the first form.
    Endpoint {
        key: String,
        path_of: String,
        resource: Option<String>,
        at: String,
    },
    /// `.route("/literal", method(..))`
    Literal { path: String, at: String },
}

/// Every `.route(` registration under `backend/api/src/http/endpoints`. Read-only.
pub fn backend_routes() -> Vec<Route> {
    let repo = repo_root();
    let root = repo.join("backend/api/src/http/endpoints");
    let reexports = endpoint_reexports();
    let mut out = Vec::new();
    // http.rs registers the `configure` function of every endpoint module
    let app = "backend/api/src/http.rs";
    let src = std::fs::read_to_string(repo.join(app)).expect("read");
    refuse_scopes(&tokenize(&strip_comments(&src)), app);
    for file in rust_files(&root) {
        let rel = file
            .strip_prefix(&repo)
            .expect("in repo")
            .to_string_lossy()
            .into_owned();
        let src = std::fs::read_to_string(&file).expect("read");
        out.extend(routes_in(&src, &rel, &reexports));
    }
    out
}

/// A scope puts a prefix before every path inside it, which the route scan does not follow, so none
/// may appear in any form: called, imported under another name, bound to a variable or built with
/// `Scope::new`. A field or method named `scope` is something else.
fn refuse_scopes(toks: &[Tok], rel: &str) {
    for (i, tok) in toks.iter().enumerate() {
        let of_a_value = i > 0 && [".", "fn"].contains(&toks[i - 1].text.as_str());
        assert!(
            tok.text != "Scope" && (tok.text != "scope" || of_a_value),
            "unexpected route form at {rel}:{}: a scope",
            tok.line
        );
    }
}

/// The path segments of `<X as ApiEndpoint>::Path::PATH` at the start of `toks`.
fn endpoint_path_segs(toks: &[Tok], at: &str) -> Vec<String> {
    assert_eq!(toks[0].text, "<", "unexpected route form at {at}");
    let as_pos = toks
        .iter()
        .position(|t| t.text == "as")
        .expect("`as` in route");
    segs_of(&toks[1..as_pos])
}

/// The path segments of `X` in `X::METHOD...` at the start of `toks`.
fn endpoint_method_segs(toks: &[Tok], at: &str) -> Vec<String> {
    let m = toks
        .iter()
        .position(|t| t.text == "METHOD")
        .unwrap_or_else(|| panic!("unexpected route form at {at}"));
    segs_of(&toks[..m])
}

fn segs_of(toks: &[Tok]) -> Vec<String> {
    toks.iter()
        .filter(|t| t.text != "::")
        .map(|t| t.text.clone())
        .collect()
}

/// The arguments of the `web::resource(..)` call at the head of the method chain whose `.` is at
/// `dot`; `None` when the chain starts with anything else.
fn resource_args(toks: &[Tok], mut dot: usize) -> Option<(&[Tok], usize)> {
    loop {
        let close = dot.checked_sub(1)?;
        if toks[close].text != ")" {
            return None;
        }
        let open = open_of(toks, close);
        let name = open.checked_sub(1)?;
        let before = name.checked_sub(1)?;
        if toks[before].text == "." {
            dot = before;
            continue;
        }
        let is_resource = toks[name].text == "resource"
            && toks[before].text == "::"
            && before > 0
            && toks[before - 1].text == "web";
        return is_resource.then(|| (&toks[open + 1..close], toks[name].line));
    }
}

/// The `.route(` registrations of one backend source file.
fn routes_in(src: &str, rel: &str, reexports: &BTreeMap<String, String>) -> Vec<Route> {
    let mut out = Vec::new();
    {
        let toks = tokenize(&strip_comments(src));
        // every `use` of the file, function-local ones included (`use endpoints::image;`)
        let uses: BTreeMap<String, Vec<String>> = use_bindings(&toks, false)
            .into_iter()
            .filter(|(alias, p)| p.len() > 1 || p.first() != Some(alias))
            .collect();
        refuse_scopes(&toks, rel);
        for i in 0..toks.len() {
            if toks[i].text != "route"
                || i == 0
                || toks[i - 1].text != "."
                || toks.get(i + 1).map(|t| t.text.as_str()) != Some("(")
            {
                continue;
            }
            let close = close_of(&toks, i + 1);
            let args = &toks[i + 2..close];
            if args.is_empty() {
                // `.route()` is actix's Method::route() builder call inside a registration
                continue;
            }
            let at = format!("{rel}:{}", toks[i].line);
            if args[0].text.starts_with('"') {
                out.push(Route::Literal {
                    path: args[0].text.trim_matches('"').to_owned(),
                    at,
                });
                continue;
            }
            // the path is this call's first argument, or that of the enclosing `web::resource(..)`
            let (path_segs, method_segs, resource) = if args[0].text == "<" {
                let comma = args.iter().position(|t| t.text == ",").expect("route args");
                (
                    endpoint_path_segs(args, &at),
                    endpoint_method_segs(&args[comma + 1..], &at),
                    None,
                )
            } else {
                let (resource, line) = resource_args(&toks, i - 1)
                    .unwrap_or_else(|| panic!("unexpected route form at {at}"));
                (
                    endpoint_path_segs(resource, &at),
                    endpoint_method_segs(args, &at),
                    Some(format!("{rel}:{line}")),
                )
            };
            let resolve = |segs: &[String]| -> String {
                let mut full = segs.to_vec();
                while full[0] != "shared" {
                    let mut p = uses
                        .get(&full[0])
                        .unwrap_or_else(|| panic!("unresolved `{}` at {at}", full[0]))
                        .clone();
                    p.extend(full[1..].iter().cloned());
                    full = p;
                }
                let prefix = ["shared", "api", "endpoints"];
                assert!(
                    full.starts_with(&prefix.map(String::from)),
                    "not an endpoint path {full:?} at {at}"
                );
                full.drain(..3);
                let key = full.join(".");
                reexports.get(&key).cloned().unwrap_or(key)
            };
            let path_of = resolve(&path_segs);
            let key = resolve(&method_segs);
            assert!(
                resource.is_some() || path_of == key,
                "path and method name different endpoints at {at}"
            );
            out.push(Route::Endpoint {
                key,
                path_of,
                resource,
                at,
            });
        }
    }
    out
}

/// Paths a `web::resource` serves that are also registered outside that one resource. Actix gives a
/// request to the first service whose path matches, and a resource answers 405 to the methods it
/// does not hold, so the other registration may never be reached. Placeholder names are ignored,
/// as they are when a path is matched.
pub fn shadowed_by_a_resource(routes: &[Route], path_by_key: &BTreeMap<&str, &str>) -> Vec<String> {
    let shape = |path: &str| -> String {
        path.split('/')
            .map(|part| if part.starts_with('{') { "{}" } else { part })
            .collect::<Vec<_>>()
            .join("/")
    };
    let mut by_path: BTreeMap<String, Vec<(Option<&str>, &str)>> = BTreeMap::new();
    for r in routes {
        let (path, resource, at) = match r {
            Route::Endpoint {
                path_of,
                resource,
                at,
                ..
            } => match path_by_key.get(path_of.as_str()) {
                Some(path) => (*path, resource.as_deref(), at),
                None => continue, // not in the registry: reported there
            },
            Route::Literal { path, at } => (path.as_str(), None, at),
        };
        by_path.entry(shape(path)).or_default().push((resource, at));
    }
    by_path
        .into_iter()
        .filter(|(_, v)| v.iter().any(|(r, _)| r.is_some()) && v.iter().any(|(r, _)| *r != v[0].0))
        .map(|(path, v)| {
            let at: Vec<&str> = v.iter().map(|(_, at)| *at).collect();
            format!("{path} at {}", at.join(", "))
        })
        .collect()
}

/// Index after the `>` closing the `<` at `open` (a `->` arrow does not close).
fn skip_angle(toks: &[Tok], open: usize) -> usize {
    let mut depth = 0i32;
    let mut j = open;
    while j < toks.len() {
        match toks[j].text.as_str() {
            "<" => depth += 1,
            ">" if !(j > 0 && toks[j - 1].text == "-") => {
                depth -= 1;
                if depth == 0 {
                    return j + 1;
                }
            }
            _ => {}
        }
        j += 1;
    }
    panic!("unbalanced generics from token {open}")
}

/// Index of the `[`/`(`/`{` opening the bracket closed at `close`.
fn open_of(toks: &[Tok], close: usize) -> usize {
    let mut depth = 0i32;
    for j in (0..=close).rev() {
        match toks[j].text.as_str() {
            ")" | "]" | "}" => depth += 1,
            "(" | "[" | "{" => {
                depth -= 1;
                if depth == 0 {
                    return j;
                }
            }
            _ => {}
        }
    }
    panic!("unbalanced brackets before token {close}")
}

/// Splits `toks[a..b]` on commas outside brackets and generics.
fn split_top(toks: &[Tok], a: usize, b: usize) -> Vec<(usize, usize)> {
    let mut out = Vec::new();
    let (mut depth, mut angle, mut start) = (0i32, 0i32, a);
    for j in a..b {
        match toks[j].text.as_str() {
            "(" | "[" | "{" => depth += 1,
            ")" | "]" | "}" => depth -= 1,
            "<" => angle += 1,
            ">" if !(j > 0 && toks[j - 1].text == "-") => angle -= 1,
            "," if depth == 0 && angle == 0 => {
                out.push((start, j));
                start = j + 1;
            }
            _ => {}
        }
    }
    if start < b {
        out.push((start, b));
    }
    out
}

fn is_word(s: &str) -> bool {
    s.chars()
        .next()
        .is_some_and(|c| c.is_ascii_alphabetic() || c == '_')
}

/// Tokens as source text, with spaces only between two words.
pub fn text(toks: &[Tok]) -> String {
    let mut out = String::new();
    for (i, t) in toks.iter().enumerate() {
        if i > 0 && ((is_word(&toks[i - 1].text) && is_word(&t.text)) || t.text == "=") {
            out.push(' ');
        }
        out.push_str(&t.text);
        if t.text == "," || t.text == "=" {
            out.push(' ');
        }
    }
    out
}

// ---- endpoint impls ----

/// An `impl .. ApiEndpoint for X` block with what it declares.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct EndpointImpl {
    /// dotted module path of the endpoint type (`jig.codes.instance.Complete`)
    pub key: String,
    /// `GET`, `POST`, ..
    pub method: String,
    /// last segment of `type Path = ..;`
    pub path_type: String,
}

/// The value of `kw name .. = VALUE;` in an impl body: the last word before `;` (or before the
/// first `<` of a generic type).
fn assoc_value(body: &[Tok], kw: &str, name: &str) -> Option<String> {
    let k = (0..body.len().saturating_sub(1))
        .find(|&k| body[k].text == kw && body[k + 1].text == name)?;
    let eq = (k..body.len()).find(|&j| body[j].text == "=")?;
    let end = (eq..body.len()).find(|&j| body[j].text == ";" || body[j].text == "<")?;
    body[eq + 1..end]
        .iter()
        .rev()
        .find(|t| is_word(&t.text))
        .map(|t| t.text.clone())
}

/// A `macro_rules!` macro that writes one endpoint impl per call: which comma-separated argument of
/// a call is the endpoint's name, its method and its path.
struct EndpointMacro {
    name: String,
    body: (usize, usize),
    name_arg: usize,
    method_arg: usize,
    path_arg: usize,
}

/// Reads a macro with a single arm, one endpoint impl and no repetition but a leading one (the doc
/// comments). Anything else is `None`, and its impl stays a finding.
fn endpoint_macro(toks: &[Tok], (open, close): (usize, usize)) -> Option<EndpointMacro> {
    let word = |i: usize, w: &str| toks.get(i).is_some_and(|t| t.text == w);
    let name = toks[open - 1].text.clone();
    if !is_word(&name) || !word(open + 1, "(") {
        return None;
    }
    let matcher_end = close_of(toks, open + 1);
    if !word(matcher_end + 1, "=") || !word(matcher_end + 2, ">") {
        return None;
    }
    let arm_end = close_of(toks, matcher_end + 3);
    if (arm_end + 1..close).any(|i| toks[i].text != ";") {
        return None;
    }
    let mut start = open + 2;
    if word(start, "$") && word(start + 1, "(") {
        start = close_of(toks, start + 1) + 2;
    }
    if (start..matcher_end).any(|i| word(i, "$") && word(i + 1, "(")) {
        return None;
    }
    let args = split_top(toks, start, matcher_end);
    let arg_of = |var: &str| {
        args.iter()
            .position(|&(a, _)| word(a, "$") && word(a + 1, var) && word(a + 2, ":"))
    };
    let arm = &toks[matcher_end + 3..arm_end];
    if arm.iter().filter(|t| t.text == "impl").count() != 1 {
        return None;
    }
    // the variable a value is made of: the word right after its `$`
    let var_after = |from: usize, end: &str| {
        let stop = (from..arm.len()).find(|&i| arm[i].text == end)?;
        let dollar = (from..stop).rev().find(|&i| arm[i].text == "$")?;
        (dollar + 2 == stop).then(|| arm[dollar + 1].text.clone())
    };
    let at = |a: &str, b: &str| {
        (0..arm.len().saturating_sub(1)).find(|&i| arm[i].text == a && arm[i + 1].text == b)
    };
    Some(EndpointMacro {
        name,
        body: (open, close),
        name_arg: arg_of(&var_after(at("ApiEndpoint", "for")?, "{")?)?,
        method_arg: arg_of(&var_after(at("const", "METHOD")?, ";")?)?,
        path_arg: arg_of(&var_after(at("type", "Path")?, ";")?)?,
    })
}

/// The endpoint a call of the macro defines; `open` is the call's opening bracket.
fn endpoint_macro_call(
    toks: &[Tok],
    open: usize,
    mac: &EndpointMacro,
    path: &[String],
) -> EndpointImpl {
    let args = split_top(toks, open + 1, close_of(toks, open));
    let arg = |n: usize| {
        let &(a, b) = args.get(n).unwrap_or_else(|| {
            panic!("{}! at line {}: no argument {n}", mac.name, toks[open].line)
        });
        self_type_name(&toks[a..b])
    };
    let mut key = path.to_vec();
    key.push(arg(mac.name_arg));
    EndpointImpl {
        key: key.join("."),
        method: arg(mac.method_arg).to_ascii_uppercase(),
        path_type: arg(mac.path_arg),
    }
}

/// Every impl of a trait whose path ends in `ApiEndpoint` (`ApiEndpoint`, `super::ApiEndpoint`,
/// `crate::api::ApiEndpoint`, generic impls, any layout), and every call of a macro of the same
/// file that writes one (see [`endpoint_macro`]).
pub fn endpoint_impls_in(src: &str, base: &[String]) -> Vec<EndpointImpl> {
    let toks = tokenize(&strip_comments(src));
    let macros = macro_bodies(&toks);
    let is_call = |i: usize, name: &str| {
        toks[i].text == name
            && toks.get(i + 1).is_some_and(|t| t.text == "!")
            && !macros.iter().any(|&(a, b)| a < i && i < b)
    };
    // a macro nobody calls is left to the finding below
    let writers: Vec<EndpointMacro> = macros
        .iter()
        .filter_map(|&body| endpoint_macro(&toks, body))
        .filter(|m| (0..toks.len()).any(|i| is_call(i, &m.name)))
        .collect();
    let mut out = Vec::new();
    walk_modules(&toks, base, &mut |path, i| {
        if let Some(m) = writers.iter().find(|m| is_call(i, &m.name)) {
            out.push(endpoint_macro_call(&toks, i + 2, m, path));
            return;
        }
        if writers.iter().any(|m| m.body.0 < i && i < m.body.1) {
            return;
        }
        if toks[i].text != "impl" {
            return;
        }
        let mut j = i + 1;
        if toks.get(j).is_some_and(|t| t.text == "<") {
            j = skip_angle(&toks, j);
        }
        let start = j;
        while j < toks.len() && !matches!(toks[j].text.as_str(), "for" | "{" | ";") {
            j += 1;
        }
        if toks.get(j).map(|t| t.text.as_str()) != Some("for") {
            return;
        }
        let trait_path = &toks[start..j];
        let words: Vec<&str> = trait_path
            .iter()
            .map(|t| t.text.as_str())
            .filter(|t| *t != "::")
            .collect();
        if words.last() != Some(&"ApiEndpoint") || !words.iter().all(|w| is_word(w)) {
            return;
        }
        let open = (j..toks.len())
            .find(|&k| toks[k].text == "{")
            .expect("impl body");
        let in_macro = macros.iter().any(|&(a, b)| a < i && i < b);
        let self_end = (j + 1..open)
            .find(|&k| toks[k].text == "where")
            .unwrap_or(open);
        let name = self_type_name(&toks[j + 1..self_end]);
        let body = &toks[open + 1..close_of(&toks, open)];
        let key = if in_macro {
            format!("macro-generated endpoint at line {}", toks[i].line)
        } else {
            let mut key = path.to_vec();
            key.push(name);
            key.join(".")
        };
        let method =
            assoc_value(body, "const", "METHOD").unwrap_or_else(|| panic!("{key}: no METHOD"));
        let path_type =
            assoc_value(body, "type", "Path").unwrap_or_else(|| panic!("{key}: no Path"));
        out.push(EndpointImpl {
            key,
            method: method.to_ascii_uppercase(),
            path_type,
        });
    });
    out
}

/// Every endpoint impl under `shared/rust/src/api/endpoints`, by key.
pub fn api_endpoint_impls() -> BTreeMap<String, EndpointImpl> {
    let root = repo_root().join("shared/rust/src/api/endpoints");
    let mut out = BTreeMap::new();
    for file in rust_files(&root) {
        let src = std::fs::read_to_string(&file).expect("read");
        let rel = file
            .strip_prefix(repo_root())
            .expect("in repo")
            .to_string_lossy()
            .into_owned();
        for mut e in endpoint_impls_in(&src, &file_module(&root, &file)) {
            if let Some(line) = e.key.strip_prefix("macro-generated endpoint at line ") {
                e.key = format!("macro-generated endpoint at {rel}:{line}");
            }
            assert!(
                out.insert(e.key.clone(), e.clone()).is_none(),
                "duplicate endpoint {}",
                e.key
            );
        }
    }
    out
}

// ---- types ----

/// The last segment of an attribute's path (`serde_with::skip_serializing_none` ->
/// `skip_serializing_none`).
pub fn attr_name(toks: &[Tok]) -> &str {
    let end = toks
        .iter()
        .position(|t| t.text == "(" || t.text == "=")
        .unwrap_or(toks.len());
    toks[..end]
        .iter()
        .rev()
        .find(|t| is_word(&t.text))
        .map_or("", |t| t.text.as_str())
}

/// The last path segment of a type before its generic arguments (`crate::a::B<T>` -> `B`).
fn self_type_name(toks: &[Tok]) -> String {
    let end = toks
        .iter()
        .position(|t| t.text == "<")
        .unwrap_or(toks.len());
    toks[..end]
        .iter()
        .rev()
        .find(|t| is_word(&t.text))
        .map_or_else(String::new, |t| t.text.clone())
}

/// Token ranges of `macro_rules!` bodies: impls inside them have no real self type.
fn macro_bodies(toks: &[Tok]) -> Vec<(usize, usize)> {
    let mut out = Vec::new();
    for i in 0..toks.len() {
        if toks[i].text == "macro_rules" && toks.get(i + 1).is_some_and(|t| t.text == "!") {
            if let Some(open) = (i + 2..toks.len().min(i + 4))
                .find(|&k| matches!(toks[k].text.as_str(), "{" | "(" | "["))
            {
                out.push((open, close_of(toks, open)));
            }
        }
    }
    out
}

/// The tokens inside one `#[..]`.
#[derive(Debug, Clone)]
pub struct Attr {
    pub toks: Vec<Tok>,
}

impl Attr {
    /// The attributes this one stands for: itself, or, for a `cfg_attr`, every attribute in its
    /// list, expanded again if it is a `cfg_attr` itself (rustc expands them recursively), with
    /// the predicates on the way joined by ` && `.
    fn expand(&self) -> Vec<(Option<String>, Vec<Tok>)> {
        fn go(toks: &[Tok], pred: Option<String>, out: &mut Vec<(Option<String>, Vec<Tok>)>) {
            if toks.first().is_some_and(|t| t.text == "cfg_attr")
                && toks.get(1).is_some_and(|t| t.text == "(")
            {
                let close = close_of(toks, 1);
                let parts = split_top(toks, 2, close);
                let here = text(&toks[parts[0].0..parts[0].1]);
                let joined = Some(pred.map_or_else(|| here.clone(), |p| format!("{p} && {here}")));
                for &(a, b) in &parts[1..] {
                    go(&toks[a..b], joined.clone(), out);
                }
            } else {
                out.push((pred, toks.to_vec()));
            }
        }
        let mut out = Vec::new();
        go(&self.toks, None, &mut out);
        out
    }
}

#[derive(Debug, Clone)]
pub struct Field {
    /// `None` for tuple fields
    pub name: Option<String>,
    pub ty: String,
    pub attrs: Vec<Attr>,
}

#[derive(Debug, Clone)]
pub struct Variant {
    pub name: String,
    pub attrs: Vec<Attr>,
    pub fields: Vec<Field>,
}

#[derive(Debug, Clone)]
pub enum Shape {
    Struct(Vec<Field>),
    Enum(Vec<Variant>),
}

/// A struct or enum definition.
#[derive(Debug, Clone)]
pub struct Item {
    /// defining path without `shared::` (`domain::jig::JigId`)
    pub path: String,
    pub at: String,
    pub attrs: Vec<Attr>,
    pub shape: Shape,
}

/// Attribute groups `#[..]` ending just before token `end` (exclusive), walking back.
fn attrs_before(toks: &[Tok], mut k: usize) -> Vec<Attr> {
    let mut out = Vec::new();
    while k > 0 && toks[k - 1].text == "]" {
        let open = open_of(toks, k - 1);
        if open == 0 || toks[open - 1].text != "#" {
            break;
        }
        out.push(Attr {
            toks: toks[open + 1..k - 1].to_vec(),
        });
        k = open - 1;
    }
    out.reverse();
    out
}

/// Leading attributes of `toks[a..b]`; returns them and the index after them and the visibility.
fn leading_attrs(toks: &[Tok], a: usize, b: usize) -> (Vec<Attr>, usize) {
    let mut attrs = Vec::new();
    let mut j = a;
    while j + 1 < b && toks[j].text == "#" && toks[j + 1].text == "[" {
        let c = close_of(toks, j + 1);
        attrs.push(Attr {
            toks: toks[j + 2..c].to_vec(),
        });
        j = c + 1;
    }
    if j < b && toks[j].text == "pub" {
        j += 1;
        if j < b && toks[j].text == "(" {
            j = close_of(toks, j) + 1;
        }
    }
    (attrs, j)
}

fn parse_fields(toks: &[Tok], open: usize) -> Vec<Field> {
    let close = close_of(toks, open);
    let named = toks[open].text == "{";
    split_top(toks, open + 1, close)
        .into_iter()
        .filter_map(|(a, b)| {
            let (attrs, j) = leading_attrs(toks, a, b);
            if j >= b {
                return None;
            }
            if named {
                Some(Field {
                    name: Some(toks[j].text.clone()),
                    ty: text(&toks[j + 2..b]),
                    attrs,
                })
            } else {
                Some(Field {
                    name: None,
                    ty: text(&toks[j..b]),
                    attrs,
                })
            }
        })
        .collect()
}

/// Every struct and enum of a source file, plus the `wrap_uuid!`, `ts_via_mirror!` invocations
/// and hand-written serde impls.
#[derive(Debug, Default)]
pub struct SourceScan {
    pub items: Vec<Item>,
    pub wrapped: Vec<(String, String)>,
    /// The same invocations as items that hold the attributes passed into them, which the macro puts
    /// on the generated newtype.
    pub wrapped_items: Vec<Item>,
    pub mirrored: Vec<(String, String)>,
    pub hand_serde: Vec<(String, String)>,
    /// serde impls inside `macro_rules!` bodies, by location
    pub macro_serde: Vec<String>,
    pub wrap_uuid_derives_ts: Option<bool>,
}

pub fn scan_source(src: &str, base: &[String], rel: &str) -> SourceScan {
    let toks = tokenize(&strip_comments(src));
    let macros = macro_bodies(&toks);
    let mut out = SourceScan::default();
    for i in 0..toks.len() {
        if toks[i].text == "macro_rules" && toks.get(i + 2).is_some_and(|t| t.text == "wrap_uuid") {
            let body = close_of(&toks, i + 3);
            out.wrap_uuid_derives_ts = Some(
                toks[i..body]
                    .windows(3)
                    .any(|w| w[0].text == "ts_rs" && w[1].text == "::" && w[2].text == "TS"),
            );
        }
    }
    walk_modules(&toks, base, &mut |path, i| {
        let module = path.join("::");
        let t = toks[i].text.as_str();
        let at = format!("{rel}:{}", toks[i].line);
        if (t == "wrap_uuid" || t == "ts_via_mirror")
            && toks.get(i + 1).is_some_and(|t| t.text == "!")
        {
            let close = close_of(&toks, i + 2);
            if t == "wrap_uuid" {
                if let Some(s) = toks[i..close].iter().position(|t| t.text == "struct") {
                    let path = format!("{module}::{}", toks[i + s + 1].text);
                    out.wrapped_items.push(Item {
                        path: path.clone(),
                        at: at.clone(),
                        attrs: leading_attrs(&toks, i + 3, close).0,
                        shape: Shape::Struct(Vec::new()),
                    });
                    out.wrapped.push((path, at));
                }
            } else {
                let parts = split_top(&toks, i + 3, close);
                let real = text(&toks[parts[0].0..parts[0].1]);
                let mirror = text(&toks[parts[1].0..parts[1].1]);
                out.mirrored
                    .push((format!("{module}::{real}"), format!("{module}::{mirror}")));
            }
            return;
        }
        if t == "impl" {
            let brace = (i..toks.len())
                .find(|&k| toks[k].text == "{" || toks[k].text == ";")
                .expect("impl body");
            let head = &toks[i..brace];
            if let Some(f) = head.iter().position(|t| t.text == "for") {
                if head[..f]
                    .iter()
                    .rev()
                    .take(4)
                    .any(|t| t.text == "Serialize" || t.text == "Deserialize")
                {
                    if macros.iter().any(|&(a, b)| a < i && i < b) {
                        out.macro_serde
                            .push(format!("macro-generated serde impl at {at}"));
                    } else {
                        let end = head
                            .iter()
                            .position(|t| t.text == "where")
                            .unwrap_or(head.len());
                        out.hand_serde.push((
                            format!("{module}::{}", self_type_name(&head[f + 1..end])),
                            at,
                        ));
                    }
                }
            }
            return;
        }
        if (t != "struct" && t != "enum") || !toks.get(i + 1).is_some_and(|n| is_word(&n.text)) {
            return;
        }
        let name = toks[i + 1].text.clone();
        let mut j = i + 2;
        if toks.get(j).is_some_and(|t| t.text == "<") {
            j = skip_angle(&toks, j);
        }
        while j < toks.len() && !matches!(toks[j].text.as_str(), "{" | "(" | ";" | "}") {
            j += 1;
        }
        if j >= toks.len() || toks[j].text == "}" {
            return;
        }
        // attributes and visibility before the keyword
        let mut k = i;
        if k > 0 && toks[k - 1].text == ")" {
            let o = open_of(&toks, k - 1);
            if o > 0 && toks[o - 1].text == "pub" {
                k = o - 1;
            }
        } else if k > 0 && toks[k - 1].text == "pub" {
            k -= 1;
        }
        let attrs = attrs_before(&toks, k);
        let shape = if t == "struct" {
            Shape::Struct(if toks[j].text == ";" {
                Vec::new()
            } else {
                parse_fields(&toks, j)
            })
        } else {
            let close = close_of(&toks, j);
            Shape::Enum(
                split_top(&toks, j + 1, close)
                    .into_iter()
                    .filter_map(|(a, b)| {
                        let (attrs, v) = leading_attrs(&toks, a, b);
                        if v >= b {
                            return None;
                        }
                        let fields = match toks.get(v + 1).map(|t| t.text.as_str()) {
                            Some("{" | "(") if v + 1 < b => parse_fields(&toks, v + 1),
                            _ => Vec::new(),
                        };
                        Some(Variant {
                            name: toks[v].text.clone(),
                            attrs,
                            fields,
                        })
                    })
                    .collect(),
            )
        };
        out.items.push(Item {
            path: format!("{module}::{name}"),
            at,
            attrs,
            shape,
        });
    });
    out
}

fn derive_names(attrs: &[Attr], ts: bool) -> Vec<String> {
    let mut out = Vec::new();
    for a in attrs {
        for (pred, inner) in a.expand() {
            let gated_ts = pred
                .as_deref()
                .is_some_and(|p| p.split(" && ").all(|x| x == "feature = \"ts\""));
            if inner.first().is_some_and(|t| t.text == "derive")
                && (pred.is_none() || (ts && gated_ts))
            {
                out.extend(
                    inner
                        .iter()
                        .filter(|t| is_word(&t.text))
                        .map(|t| t.text.clone()),
                );
            }
        }
    }
    out
}

impl Item {
    /// serde's derives, or any other derive that implements serde (`SerializeDisplay`,
    /// `Deserialize_repr`, ..): every such type must be exported or excluded.
    pub fn derives_serde(&self) -> bool {
        derive_names(&self.attrs, false)
            .iter()
            .any(|n| n.contains("Serialize") || n.contains("Deserialize"))
    }

    /// `#[cfg_attr(feature = "ts", derive(ts_rs::TS))]` (or an ungated derive)
    pub fn derives_ts(&self) -> bool {
        derive_names(&self.attrs, true).iter().any(|n| n == "TS")
    }

    fn container_serde(&self) -> Vec<SerdeEntry> {
        serde_entries(&self.attrs)
    }

    fn rename_rule(&self, key: &str) -> Option<String> {
        self.container_serde()
            .into_iter()
            .find(|e| e.key == key)
            .and_then(|e| e.string_value())
    }

    fn has_attr_macro(&self, name: &str) -> bool {
        self.attrs
            .iter()
            .any(|a| a.expand().iter().any(|(_, t)| attr_name(t) == name))
    }
}

/// One `key`, `key = value` or `key(..)` entry of a `serde(..)` attribute.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SerdeEntry {
    pub key: String,
    /// the entry as written (`rename = "x"`)
    pub text: String,
    /// `key(..)`: ts-rs cannot parse it and drops the whole attribute
    pub list_form: bool,
    /// the `cfg_attr` predicate it sits under
    pub cond: Option<String>,
}

impl SerdeEntry {
    fn string_value(&self) -> Option<String> {
        self.text
            .split_once('=')
            .map(|(_, v)| v.trim().trim_matches('"').to_owned())
    }
}

pub fn serde_entries(attrs: &[Attr]) -> Vec<SerdeEntry> {
    let mut out = Vec::new();
    for a in attrs {
        for (cond, inner) in a.expand() {
            if inner.first().is_some_and(|t| t.text == "serde")
                && inner.get(1).is_some_and(|t| t.text == "(")
            {
                let close = close_of(&inner, 1);
                for (x, y) in split_top(&inner, 2, close) {
                    out.push(SerdeEntry {
                        key: inner[x].text.clone(),
                        text: text(&inner[x..y]),
                        list_form: inner.get(x + 1).is_some_and(|t| t.text == "("),
                        cond: cond.clone(),
                    });
                }
            }
        }
    }
    out
}

/// `ts(..)` arguments (direct or under `cfg_attr(feature = "ts", ..)`) as text.
pub fn ts_args(attrs: &[Attr]) -> Vec<String> {
    let mut out = Vec::new();
    for a in attrs {
        for (_, inner) in a.expand() {
            if inner.first().is_some_and(|t| t.text == "ts")
                && inner.get(1).is_some_and(|t| t.text == "(")
            {
                let close = close_of(&inner, 1);
                out.extend(
                    split_top(&inner, 2, close)
                        .into_iter()
                        .map(|(x, y)| text(&inner[x..y])),
                );
            }
        }
    }
    out
}

/// Where an attribute sits; ts-rs parses a different set of serde keys at each.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Position {
    StructContainer,
    EnumContainer,
    Variant,
    Field,
}

/// The serde keys ts-rs-macros 12.0.1 parses at each position: the `impl_parse! { Serde<..> }`
/// tables in src/attr/struct.rs, enum.rs, variant.rs and field.rs. Any other key is skipped with a
/// warning; a key in list form (`rename(serialize = ..)`) fails to parse and ts-rs drops the whole
/// `serde(..)` attribute without a warning (src/utils.rs, `parse_serde_attrs`, `.ok()`).
pub const fn ts_rs_parsed(position: Position) -> &'static [&'static str] {
    match position {
        Position::StructContainer => &[
            "rename",
            "rename_all",
            "tag",
            "bound",
            "deny_unknown_fields",
            "default",
            "crate",
        ],
        Position::EnumContainer => &[
            "rename",
            "rename_all",
            "rename_all_fields",
            "tag",
            "content",
            "untagged",
            "bound",
            "crate",
        ],
        Position::Variant => &["rename", "rename_all", "skip", "untagged", "borrow"],
        Position::Field => &[
            "rename",
            "skip",
            "skip_serializing_if",
            "skip_serializing",
            "flatten",
            "default",
            "borrow",
            "with",
        ],
    }
}

/// Attributes that do not change the JSON (derives are checked separately).
const INERT_ATTRS: &[&str] = &[
    "derive",
    "serde",
    "ts",
    "doc",
    "allow",
    "warn",
    "deny",
    "repr",
    "non_exhaustive",
    "must_use",
    "deprecated",
    "error",
    "from",
    "source",
    "default",
    "strum",
    "sqlx",
    "inline",
];

/// Derives known not to change the JSON (or to be serde's / ts-rs's own), as written in
/// `#[derive(..)]`, with the crate each comes from. Any other derive (serde_with's
/// `SerializeDisplay`, serde_repr's `Serialize_repr`, ..) is a finding.
pub const KNOWN_DERIVES: &[(&str, &str)] = &[
    ("Serialize", "serde"),
    ("Deserialize", "serde"),
    ("serde::Serialize", "serde"),
    ("serde::Deserialize", "serde"),
    ("ts_rs::TS", "ts-rs"),
    ("Debug", "core"),
    ("Clone", "core"),
    ("Copy", "core"),
    ("Default", "core"),
    ("PartialEq", "core"),
    ("Eq", "core"),
    ("PartialOrd", "core"),
    ("Ord", "core"),
    ("Hash", "core"),
    ("Display", "strum_macros"),
    ("AsRefStr", "strum_macros"),
    ("EnumIter", "strum_macros"),
    ("EnumIs", "strum_macros"),
    ("EnumString", "strum_macros"),
    ("IntoStaticStr", "strum_macros"),
    ("strum_macros::EnumTryAs", "strum_macros"),
    ("Error", "thiserror"),
    ("thiserror::Error", "thiserror"),
    ("Setters", "derive_setters"),
    ("sqlx::Type", "sqlx"),
    ("sqlx::FromRow", "sqlx"),
    ("PathPart", "shared macros"),
];

/// Something a reviewer must look at: where, and what.
#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord)]
pub struct Finding {
    /// `container`, `variant X`, `field x`, `variant X field y`
    pub position: String,
    pub what: String,
}

fn attr_findings(attrs: &[Attr], position: Position, label: &str, out: &mut Vec<Finding>) {
    for e in serde_entries(attrs) {
        let parsed = ts_rs_parsed(position).contains(&e.key.as_str()) && !e.list_form;
        let conditional = e.cond.is_some();
        if !parsed || conditional {
            let what = match &e.cond {
                Some(c) => format!("cfg_attr({c}) serde({})", e.text),
                None => format!("serde({})", e.text),
            };
            out.push(Finding {
                position: label.to_owned(),
                what,
            });
        }
    }
    for a in attrs {
        for (cond, inner) in a.expand() {
            if inner.first().is_some_and(|t| t.text == "derive")
                && inner.get(1).is_some_and(|t| t.text == "(")
            {
                let close = close_of(&inner, 1);
                for (x, y) in split_top(&inner, 2, close) {
                    let name = text(&inner[x..y]);
                    if !KNOWN_DERIVES.iter().any(|(d, _)| *d == name) {
                        let what = match &cond {
                            Some(c) => format!("cfg_attr({c}) #[derive({name})]"),
                            None => format!("#[derive({name})]"),
                        };
                        out.push(Finding {
                            position: label.to_owned(),
                            what,
                        });
                    }
                }
                continue;
            }
            let head = attr_name(&inner);
            let field_like = matches!(position, Position::Field | Position::Variant);
            if (head == "cfg" && field_like)
                || (!INERT_ATTRS.contains(&head) && head != "cfg" && head != "cfg_attr")
            {
                let what = match cond {
                    Some(c) => format!("cfg_attr({c}) #[{}]", text(&inner)),
                    None => format!("#[{}]", text(&inner)),
                };
                out.push(Finding {
                    position: label.to_owned(),
                    what,
                });
            }
        }
    }
}

/// Serde attributes and attribute macros on an exported item that ts-rs would not model.
pub fn review_findings(item: &Item) -> Vec<Finding> {
    let mut out = Vec::new();
    let container = match item.shape {
        Shape::Struct(_) => Position::StructContainer,
        Shape::Enum(_) => Position::EnumContainer,
    };
    attr_findings(&item.attrs, container, "container", &mut out);
    let field_label = |f: &Field, i: usize| f.name.clone().unwrap_or_else(|| i.to_string());
    match &item.shape {
        Shape::Struct(fields) => {
            for (i, f) in fields.iter().enumerate() {
                attr_findings(
                    &f.attrs,
                    Position::Field,
                    &format!("field {}", field_label(f, i)),
                    &mut out,
                );
            }
        }
        Shape::Enum(variants) => {
            for v in variants {
                attr_findings(
                    &v.attrs,
                    Position::Variant,
                    &format!("variant {}", v.name),
                    &mut out,
                );
                for (i, f) in v.fields.iter().enumerate() {
                    attr_findings(
                        &f.attrs,
                        Position::Field,
                        &format!("variant {} field {}", v.name, field_label(f, i)),
                        &mut out,
                    );
                }
            }
        }
    }
    out
}

fn is_option(ty: &str) -> bool {
    ["Option<", "std::option::Option<", "core::option::Option<"]
        .iter()
        .any(|p| ty.starts_with(p))
}

/// Every `ts(..)` argument of an item: (position, argument), positions labelled like findings.
pub fn ts_arg_sites(item: &Item) -> Vec<(String, String)> {
    let mut out: Vec<(String, String)> = ts_args(&item.attrs)
        .into_iter()
        .map(|a| ("container".to_owned(), a))
        .collect();
    let label = |f: &Field, i: usize| f.name.clone().unwrap_or_else(|| i.to_string());
    match &item.shape {
        Shape::Struct(fields) => {
            for (i, f) in fields.iter().enumerate() {
                out.extend(
                    ts_args(&f.attrs)
                        .into_iter()
                        .map(|a| (format!("field {}", label(f, i)), a)),
                );
            }
        }
        Shape::Enum(variants) => {
            for v in variants {
                out.extend(
                    ts_args(&v.attrs)
                        .into_iter()
                        .map(|a| (format!("variant {}", v.name), a)),
                );
                for (i, f) in v.fields.iter().enumerate() {
                    out.extend(
                        ts_args(&f.attrs)
                            .into_iter()
                            .map(|a| (format!("variant {} field {}", v.name, label(f, i)), a)),
                    );
                }
            }
        }
    }
    out
}

/// serde's field rename rules, applied to a snake_case field name.
pub fn apply_rule(rule: &str, name: &str) -> String {
    let words: Vec<&str> = name.split('_').filter(|w| !w.is_empty()).collect();
    let cap = |w: &str| {
        let mut c = w.chars();
        c.next()
            .map_or_else(String::new, |f| f.to_uppercase().chain(c).collect())
    };
    match rule {
        "camelCase" => words
            .iter()
            .enumerate()
            .map(|(i, w)| if i == 0 { (*w).to_owned() } else { cap(w) })
            .collect(),
        "PascalCase" => words.iter().map(|w| cap(w)).collect(),
        "kebab-case" => name.replace('_', "-"),
        "SCREAMING_SNAKE_CASE" | "UPPERCASE" => name.to_uppercase(),
        "SCREAMING-KEBAB-CASE" => name.to_uppercase().replace('_', "-"),
        _ => name.to_owned(),
    }
}

/// How one named field is written, and whether the TS type agrees.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct FieldForm {
    /// `field x` or `variant X field y`
    pub position: String,
    /// variant tag in the JSON, for struct variants of externally tagged enums
    pub variant_key: Option<String>,
    pub wire_name: String,
    /// serde may leave the key out (`skip_serializing_if`, `skip_serializing`, or an `Option`
    /// field under `#[skip_serializing_none]`)
    pub omittable: bool,
    /// the TS field is `name?: ..`
    pub ts_optional: bool,
    /// for omittable `Option` fields: the TS type drops the `| null` (`ts(optional)`)
    pub ts_drops_null: bool,
}

impl FieldForm {
    /// The rule: omittable fields are `name?:` (an `Option` without `| null`), the others required.
    pub fn agrees(&self, is_option_field: bool) -> bool {
        if self.omittable {
            self.ts_optional && (!is_option_field || self.ts_drops_null)
        } else {
            !self.ts_optional
        }
    }
}

fn field_form(
    item: &Item,
    f: &Field,
    position: String,
    variant_key: Option<String>,
    rule: Option<String>,
) -> Option<(FieldForm, bool)> {
    let name = f.name.as_ref()?;
    let entries = serde_entries(&f.attrs);
    // a skip or flatten field has no key of its own
    if entries
        .iter()
        .any(|e| e.key == "skip" || e.key == "flatten")
    {
        return None;
    }
    let explicit_skip = entries
        .iter()
        .any(|e| e.key == "skip_serializing_if" || e.key == "skip_serializing");
    let has_default = entries.iter().any(|e| e.key == "default");
    let option = is_option(&f.ty);
    let omittable = explicit_skip || (option && item.has_attr_macro("skip_serializing_none"));
    let ts = ts_args(&f.attrs);
    let optional_args: Vec<String> = ts
        .iter()
        .map(|a| a.replace(' ', ""))
        .filter(|a| a == "optional" || a.starts_with("optional="))
        .collect();
    // `optional = false` switches the inherited optionality off
    let ts_optional_attr = optional_args
        .iter()
        .any(|a| a == "optional" || a == "optional=nullable");
    let not_optional = optional_args.iter().any(|a| a == "optional=false");
    let nullable = optional_args.iter().any(|a| a == "optional=nullable");
    // ts-rs makes a non-Option field optional by itself when it has skip_serializing(_if) and default
    let auto = explicit_skip && has_default;
    let ts_optional = ts_optional_attr || (auto && !not_optional);
    let ts_drops_null = ts_optional_attr && !nullable;
    let wire_name = entries
        .iter()
        .find(|e| e.key == "rename" && !e.list_form)
        .and_then(SerdeEntry::string_value)
        .unwrap_or_else(|| {
            rule.as_deref()
                .map_or_else(|| name.clone(), |r| apply_rule(r, name))
        });
    Some((
        FieldForm {
            position,
            variant_key,
            wire_name,
            omittable,
            ts_optional,
            ts_drops_null,
        },
        option,
    ))
}

/// Every named field of an item with its wire name and optionality.
pub fn field_forms(item: &Item) -> Vec<(FieldForm, bool)> {
    let mut out = Vec::new();
    match &item.shape {
        Shape::Struct(fields) => {
            let rule = item.rename_rule("rename_all");
            for f in fields {
                out.extend(field_form(
                    item,
                    f,
                    format!("field {}", f.name.clone().unwrap_or_default()),
                    None,
                    rule.clone(),
                ));
            }
        }
        Shape::Enum(variants) => {
            let all_fields = item.rename_rule("rename_all_fields");
            let variant_rule = item.rename_rule("rename_all");
            for v in variants {
                let ventries = serde_entries(&v.attrs);
                let vrule = ventries
                    .iter()
                    .find(|e| e.key == "rename_all")
                    .and_then(SerdeEntry::string_value)
                    .or_else(|| all_fields.clone());
                let tag = ventries
                    .iter()
                    .find(|e| e.key == "rename")
                    .and_then(SerdeEntry::string_value)
                    .unwrap_or_else(|| {
                        variant_rule
                            .as_deref()
                            .map_or_else(|| v.name.clone(), |r| variant_case(r, &v.name))
                    });
                for f in &v.fields {
                    out.extend(field_form(
                        item,
                        f,
                        format!(
                            "variant {} field {}",
                            v.name,
                            f.name.clone().unwrap_or_default()
                        ),
                        Some(tag.clone()),
                        vrule.clone(),
                    ));
                }
            }
        }
    }
    out
}

/// serde's variant rename rules, applied to a PascalCase variant name.
fn variant_case(rule: &str, name: &str) -> String {
    let mut snake = String::new();
    for (i, c) in name.chars().enumerate() {
        if c.is_uppercase() && i > 0 {
            snake.push('_');
        }
        snake.extend(c.to_lowercase());
    }
    match rule {
        "lowercase" => name.to_lowercase(),
        "PascalCase" => name.to_owned(),
        _ => apply_rule(rule, &snake),
    }
}

/// Field-by-field differences between a wire type and its ts-only mirror (`ts_via_mirror!`).
pub fn mirror_differences(real: &Item, mirror: &Item) -> Vec<String> {
    let (Shape::Struct(rf), Shape::Struct(mf)) = (&real.shape, &mirror.shape) else {
        return vec!["both must be structs".into()];
    };
    let mut out = Vec::new();
    if rf.len() != mf.len() {
        out.push(format!("{} fields vs {} in the mirror", rf.len(), mf.len()));
    }
    let real_rule = real.rename_rule("rename_all");
    let mirror_rule = ts_args(&mirror.attrs).iter().find_map(|a| {
        a.strip_prefix("rename_all = ")
            .map(|v| v.trim_matches('"').to_owned())
    });
    for (r, m) in rf.iter().zip(mf) {
        let rn = r.name.clone().unwrap_or_default();
        let mn = m.name.clone().unwrap_or_default();
        if rn != mn {
            out.push(format!("field order/name: {rn} vs {mn}"));
            continue;
        }
        let re = serde_entries(&r.attrs);
        let rename = |es: &[SerdeEntry]| {
            es.iter()
                .find(|e| e.key == "rename")
                .and_then(SerdeEntry::string_value)
        };
        let real_wire = rename(&re).unwrap_or_else(|| {
            real_rule
                .as_deref()
                .map_or_else(|| rn.clone(), |x| apply_rule(x, &rn))
        });
        let mirror_ts = ts_args(&m.attrs);
        let mirror_wire = mirror_ts
            .iter()
            .find_map(|a| {
                a.strip_prefix("rename = ")
                    .map(|v| v.trim_matches('"').to_owned())
            })
            .unwrap_or_else(|| {
                mirror_rule
                    .as_deref()
                    .map_or_else(|| mn.clone(), |x| apply_rule(x, &mn))
            });
        let real_flatten = re.iter().any(|e| e.key == "flatten");
        let mirror_flatten = mirror_ts.iter().any(|a| a == "flatten");
        if real_flatten != mirror_flatten {
            out.push(format!("{rn}: flatten differs"));
        } else if !real_flatten && real_wire != mirror_wire {
            out.push(format!("{rn}: wire name {real_wire} vs {mirror_wire}"));
        }
        let expect_ty = if real_flatten {
            r.ty.strip_prefix("Option<")
                .and_then(|t| t.strip_suffix('>'))
                .map(|inner| format!("crate::domain::FlattenOption<{inner}>"))
        } else {
            Some(r.ty.clone())
        };
        if expect_ty.as_deref() != Some(m.ty.as_str()) {
            out.push(format!("{rn}: type {} vs {}", r.ty, m.ty));
        }
        let omittable = re
            .iter()
            .any(|e| e.key == "skip_serializing_if" || e.key == "skip_serializing");
        let mirror_optional = mirror_ts.iter().any(|a| a == "optional");
        if !real_flatten && omittable != mirror_optional {
            out.push(format!(
                "{rn}: omittable {omittable} but mirror optional {mirror_optional}"
            ));
        }
    }
    out
}

/// All of `shared/rust/src`.
pub fn shared_source() -> SourceScan {
    let repo = repo_root();
    let root = repo.join("shared/rust/src");
    let mut all = SourceScan::default();
    for file in rust_files(&root) {
        let rel = file
            .strip_prefix(&repo)
            .expect("in repo")
            .to_string_lossy()
            .into_owned();
        let s = scan_source(
            &std::fs::read_to_string(&file).expect("read"),
            &file_module(&root, &file),
            &rel,
        );
        all.items.extend(s.items);
        all.wrapped.extend(s.wrapped);
        all.wrapped_items.extend(s.wrapped_items);
        all.mirrored.extend(s.mirrored);
        all.hand_serde.extend(s.hand_serde);
        all.macro_serde.extend(s.macro_serde);
        all.wrap_uuid_derives_ts = all.wrap_uuid_derives_ts.or(s.wrap_uuid_derives_ts);
    }
    all
}

/// A type found in `shared/rust/src` whose JSON form comes from serde.
#[derive(Debug, Clone)]
pub struct SerdeType {
    pub path: String,
    pub at: String,
    pub derives_ts: bool,
}

/// Every struct/enum that derives Serialize or Deserialize (directly or through `wrap_uuid!`),
/// or has a hand-written serde impl, and whether it implements TS.
pub fn serde_types(src: &SourceScan) -> Vec<SerdeType> {
    let mut found: BTreeMap<String, SerdeType> = BTreeMap::new();
    let mirrors: BTreeSet<&str> = src.mirrored.iter().map(|(_, m)| m.as_str()).collect();
    for item in src
        .items
        .iter()
        .filter(|i| !mirrors.contains(i.path.as_str()))
    {
        if item.derives_serde() || item.derives_ts() {
            found.insert(
                item.path.clone(),
                SerdeType {
                    path: item.path.clone(),
                    at: item.at.clone(),
                    derives_ts: item.derives_ts(),
                },
            );
        }
    }
    for (path, at) in &src.wrapped {
        found.insert(
            path.clone(),
            SerdeType {
                path: path.clone(),
                at: at.clone(),
                derives_ts: src.wrap_uuid_derives_ts == Some(true),
            },
        );
    }
    for (real, _) in &src.mirrored {
        if let Some(t) = found.get_mut(real) {
            t.derives_ts = true;
        }
    }
    for (path, at) in &src.hand_serde {
        found.entry(path.clone()).or_insert(SerdeType {
            path: path.clone(),
            at: at.clone(),
            derives_ts: false,
        });
    }
    found.into_values().collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn one(src: &str) -> Item {
        let s = scan_source(src, &["m".to_owned()], "x.rs");
        s.items.into_iter().next().expect("an item")
    }

    fn whats(src: &str) -> Vec<String> {
        review_findings(&one(src))
            .into_iter()
            .map(|f| format!("{}: {}", f.position, f.what))
            .collect()
    }

    #[test]
    fn impl_spellings() {
        let src = r#"
            pub struct A; impl ApiEndpoint for A { type Path = APath; type Req = (); const METHOD: Method = Method::Get; }
            pub struct B; impl crate::api::ApiEndpoint for B { type Path = BPath; const METHOD: Method = Method::Post; }
            pub struct C; impl super::ApiEndpoint
                for
                C { const METHOD: crate::api::Method = crate::api::Method::Put; type Path = crate::domain::CPath; }
            pub struct D<T>(T); impl<T: Clone> ApiEndpoint for D<T> { type Path = DPath<T>; const METHOD: Method = Method::Delete; }
            pub mod inner { pub struct E; impl super::super::ApiEndpoint for E { type Path = EPath; const METHOD: Method = Method::Patch; } }
            impl Other for F {}
        "#;
        let got: Vec<(String, String, String)> = endpoint_impls_in(src, &["x".to_owned()])
            .into_iter()
            .map(|e| (e.key, e.method, e.path_type))
            .collect();
        let want: Vec<(String, String, String)> = [
            ("x.A", "GET", "APath"),
            ("x.B", "POST", "BPath"),
            ("x.C", "PUT", "CPath"),
            ("x.D", "DELETE", "DPath"),
            ("x.inner.E", "PATCH", "EPath"),
        ]
        .iter()
        .map(|(a, b, c)| ((*a).to_owned(), (*b).to_owned(), (*c).to_owned()))
        .collect();
        assert_eq!(got, want);
    }

    #[test]
    fn route_registrations_of_both_forms_are_read() {
        let src = r#"
            use shared::api::endpoints::a;
            fn configure(cfg: &mut ServiceConfig) {
                cfg.route(<a::Hide as ApiEndpoint>::Path::PATH, a::Hide::METHOD.route().to(hide))
                    .service(
                        web::resource(<a::List as ApiEndpoint>::Path::PATH)
                            .app_data(web::JsonConfig::default().limit(1))
                            .route(a::List::METHOD.route().to(list))
                            .route(a::Create::METHOD.route().to(create)),
                    )
                    .route("/v1/hook", post().to(hook));
            }
        "#;
        let routes: Vec<(String, String)> = routes_in(src, "x.rs", &BTreeMap::new())
            .into_iter()
            .map(|r| match r {
                Route::Endpoint { key, path_of, .. } => (key, path_of),
                Route::Literal { path, .. } => (path, String::new()),
            })
            .collect();
        let want = [
            ("a.Hide", "a.Hide"),
            ("a.List", "a.List"),
            ("a.Create", "a.List"),
            ("/v1/hook", ""),
        ]
        .map(|(a, b)| (a.to_owned(), b.to_owned()));
        assert_eq!(routes, want);
    }

    #[test]
    #[should_panic(expected = "unexpected route form at x.rs:1")]
    fn a_route_on_a_scope_is_not_accepted() {
        let src = "fn f() { web::scope(<a::List as ApiEndpoint>::Path::PATH).route(a::List::METHOD.route().to(list)) }";
        routes_in(src, "x.rs", &BTreeMap::new());
    }

    #[test]
    #[should_panic(expected = "unexpected route form at x.rs:1: a scope")]
    fn a_resource_inside_a_scope_is_not_accepted() {
        let src = "fn f() { web::scope(\"/qa\").service(web::resource(<a::List as ApiEndpoint>::Path::PATH).route(a::List::METHOD.route().to(list))) }";
        routes_in(src, "x.rs", &BTreeMap::new());
    }

    #[test]
    #[should_panic(expected = "unexpected route form at x.rs:1: a scope")]
    fn an_endpoint_path_inside_a_scope_is_not_accepted() {
        let src = "fn f() { scope(\"/qa\").route(<a::Hide as ApiEndpoint>::Path::PATH, a::Hide::METHOD.route().to(hide)) }";
        routes_in(src, "x.rs", &BTreeMap::new());
    }

    #[test]
    fn a_scope_is_refused_in_any_form() {
        for src in [
            "use actix_web::web::scope as prefix;",
            "fn f() { let make = web::scope; }",
            "fn f() { actix_web::Scope::new(\"/qa\") }",
        ] {
            let refused = std::panic::catch_unwind(|| routes_in(src, "x.rs", &BTreeMap::new()));
            assert!(refused.is_err(), "{src}");
        }
        routes_in(
            "fn scope(r: R) { r.scope; r.scope(1); }",
            "x.rs",
            &BTreeMap::new(),
        );
    }

    #[test]
    fn a_path_split_between_a_resource_and_another_registration_is_found() {
        let paths = BTreeMap::from([
            ("a.Get", "/v1/a/{id}"),
            ("a.Update", "/v1/a/{a_id}"),
            ("a.List", "/v1/a"),
        ]);
        let shadowed = |body: &str| {
            let src = format!("use shared::api::endpoints::a; fn f() {{ cfg{body}; }}");
            shadowed_by_a_resource(&routes_in(&src, "x.rs", &BTreeMap::new()), &paths)
        };
        let get = "web::resource(<a::Get as ApiEndpoint>::Path::PATH).route(a::Get::METHOD.route().to(get))";
        let list = ".route(<a::List as ApiEndpoint>::Path::PATH, a::List::METHOD.route().to(list))";
        let update = "a::Update::METHOD.route().to(update)";
        let none: Vec<String> = Vec::new();
        assert_eq!(
            shadowed(&format!(".service({get}.route({update})){list}")),
            none
        );
        let split = ["/v1/a/{} at x.rs:1, x.rs:1".to_owned()];
        let own = format!(".route(<a::Update as ApiEndpoint>::Path::PATH, {update})");
        assert_eq!(shadowed(&format!(".service({get}){own}")), split);
        let twice = format!(
            ".service({get})\n.service(web::resource(<a::Update as ApiEndpoint>::Path::PATH).route({update}))"
        );
        assert_eq!(shadowed(&twice).len(), 1);
    }

    #[test]
    fn variant_level_skip_serializing_is_a_finding() {
        let w = whats("#[derive(Serialize)] enum E { A, #[serde(skip_serializing)] B }");
        assert_eq!(w, ["variant B: serde(skip_serializing)"]);
    }

    #[test]
    fn variant_level_with_is_a_finding() {
        let w =
            whats(r#"#[derive(Serialize)] enum E { #[serde(with = "as_len")] Direct(String) }"#);
        assert_eq!(w, [r#"variant Direct: serde(with = "as_len")"#]);
    }

    #[test]
    fn split_rename_is_a_finding() {
        let w = whats(
            r#"#[derive(Serialize)] struct S { #[serde(rename(serialize = "a", deserialize = "a"))] x: u8 }"#,
        );
        assert_eq!(
            w,
            [r#"field x: serde(rename(serialize = "a", deserialize = "a"))"#]
        );
    }

    #[test]
    fn container_keys_depend_on_the_kind() {
        assert_eq!(
            whats("#[derive(Serialize)] #[serde(deny_unknown_fields)] enum E { A }"),
            ["container: serde(deny_unknown_fields)"]
        );
        assert!(
            whats("#[derive(Serialize)] #[serde(deny_unknown_fields)] struct S { x: u8 }")
                .is_empty()
        );
        assert_eq!(
            whats("#[derive(Serialize)] #[serde(untagged)] struct S { x: u8 }"),
            ["container: serde(untagged)"]
        );
    }

    #[test]
    fn attribute_macros_and_conditional_serde_are_findings() {
        let w = whats(
            r#"#[skip_serializing_none] #[derive(Serialize)] struct S {
                #[cfg_attr(feature = "backend", serde(skip))] a: bool,
                #[cfg(feature = "backend")] b: u8,
                #[serde(default)] c: Option<u8>,
            }"#,
        );
        assert_eq!(
            w,
            [
                "container: #[skip_serializing_none]",
                r#"field a: cfg_attr(feature = "backend") serde(skip)"#,
                r#"field b: #[cfg(feature = "backend")]"#
            ]
        );
    }

    #[test]
    fn a_new_attribute_on_a_mirrored_type_is_seen() {
        let src = r#"
            #[derive(Serialize, Deserialize)]
            #[serde(rename_all = "camelCase")]
            pub struct Real { #[serde(alias = "old")] pub a: Option<u8> }
            #[cfg(feature = "ts")]
            #[derive(ts_rs::TS)]
            struct RealTs { a: Option<u8> }
            #[cfg(feature = "ts")]
            ts_via_mirror!(Real, RealTs);
        "#;
        let s = scan_source(src, &["m".to_owned()], "x.rs");
        let types = serde_types(&s);
        assert!(types.iter().any(|t| t.path == "m::Real" && t.derives_ts));
        let real = s.items.iter().find(|i| i.path == "m::Real").expect("real");
        assert_eq!(
            review_findings(real),
            [Finding {
                position: "field a".into(),
                what: r#"serde(alias = "old")"#.into()
            }]
        );
    }

    #[test]
    fn skip_serializing_none_makes_option_fields_omittable() {
        let item = one("#[skip_serializing_none] #[derive(Serialize)] struct S { a: Option<u8>, b: u8, #[cfg_attr(feature = \"ts\", ts(optional))] c: Option<u8> }");
        let forms = field_forms(&item);
        let a = &forms[0];
        assert!(a.0.omittable && !a.0.agrees(a.1), "a needs ts(optional)");
        assert!(!forms[1].0.omittable && forms[1].0.agrees(forms[1].1));
        assert!(forms[2].0.omittable && forms[2].0.agrees(forms[2].1));
    }

    #[test]
    fn wire_names_follow_rename_rules() {
        let item = one(
            r#"#[derive(Serialize)] #[serde(rename_all = "camelCase")] struct S { player_name: u8, #[serde(rename = "x_y")] a_b: u8 }"#,
        );
        let names: Vec<String> = field_forms(&item)
            .into_iter()
            .map(|f| f.0.wire_name)
            .collect();
        assert_eq!(names, ["playerName", "x_y"]);
    }

    #[test]
    fn mirror_drift_is_reported() {
        let real = one(
            r#"#[derive(Serialize)] #[serde(rename_all = "camelCase")] struct R {
            #[serde(flatten)] #[serde(skip_serializing_if = "Option::is_none")] a: Option<Id>,
            #[serde(skip_serializing_if = "Option::is_none")] b_c: Option<String>,
            pub extra_flag: bool,
        }"#,
        );
        let mirror = one(
            r#"#[derive(ts_rs::TS)] #[ts(rename_all = "camelCase")] struct M {
            #[ts(flatten)] a: crate::domain::FlattenOption<Id>,
            #[ts(optional)] b_c: Option<String>,
        }"#,
        );
        assert_eq!(
            mirror_differences(&real, &mirror),
            ["3 fields vs 2 in the mirror"]
        );
        let same = one(
            r#"#[derive(Serialize)] #[serde(rename_all = "camelCase")] struct R {
            #[serde(flatten)] a: Option<Id>,
            #[serde(skip_serializing_if = "Option::is_none")] b_c: Option<String>,
        }"#,
        );
        assert!(mirror_differences(&same, &mirror).is_empty());
    }

    #[test]
    fn derives_that_implement_serde_under_another_name_are_findings() {
        let w = whats("#[derive(serde_with::SerializeDisplay, serde_with::DeserializeFromStr, Debug)] struct S { a: u8 }");
        assert_eq!(
            w,
            [
                "container: #[derive(serde_with::SerializeDisplay)]",
                "container: #[derive(serde_with::DeserializeFromStr)]"
            ]
        );
        let w = whats("#[derive(Serialize_repr, Deserialize_repr)] #[repr(u8)] enum E { A = 1 }");
        assert_eq!(
            w,
            [
                "container: #[derive(Serialize_repr)]",
                "container: #[derive(Deserialize_repr)]"
            ]
        );
        assert!(
            whats("#[derive(serde::Serialize, serde::Deserialize, Clone)] struct S { a: u8 }")
                .is_empty()
        );
        let item = one("#[derive(serde::Serialize)] struct S { a: u8 }");
        assert!(item.derives_serde());
    }

    #[test]
    fn attribute_macros_match_on_their_last_segment() {
        let item = one(
            "#[serde_with::skip_serializing_none] #[derive(Serialize)] struct S { a: Option<u8> }",
        );
        let forms = field_forms(&item);
        assert!(
            forms[0].0.omittable && !forms[0].0.agrees(forms[0].1),
            "a path-qualified skip_serializing_none still omits None"
        );
        assert_eq!(whats("#[serde_with::skip_serializing_none] #[derive(Serialize)] struct S { a: Option<u8> }"), ["container: #[serde_with::skip_serializing_none]"]);
    }

    #[test]
    fn optional_false_is_not_optional() {
        let item = one(r#"#[derive(Serialize)] struct S {
            #[serde(skip_serializing_if = "Vec::is_empty", default)] #[cfg_attr(feature = "ts", ts(optional = false))] a: Vec<u8>,
            #[serde(skip_serializing_if = "Vec::is_empty")] #[cfg_attr(feature = "ts", ts(optional = nullable))] b: Vec<u8>,
        }"#);
        let forms = field_forms(&item);
        assert!(!forms[0].0.ts_optional && !forms[0].0.agrees(forms[0].1));
        assert!(forms[1].0.ts_optional && forms[1].0.agrees(forms[1].1));
    }

    #[test]
    fn impls_are_named_by_their_self_type() {
        // n26: a qualified self type
        let s = scan_source(
            "impl Serialize for crate::domain::jig::report::JigReportType { }",
            &["m".to_owned()],
            "x.rs",
        );
        assert_eq!(s.hand_serde[0].0, "m::JigReportType");
        let s = scan_source(
            "impl<'de, T> serde::Deserialize<'de> for Wrap<T> where T: Clone { }",
            &["m".to_owned()],
            "x.rs",
        );
        assert_eq!(s.hand_serde[0].0, "m::Wrap");
        // n10: an impl inside a macro_rules! body has no real name
        let s = scan_source(
            "macro_rules! qa_ser { ($t:ty) => { impl Serialize for $t { } }; }\nqa_ser!(JigReportEmail);",
            &["m".to_owned()],
            "x.rs",
        );
        assert!(s.hand_serde.is_empty());
        assert_eq!(s.macro_serde, ["macro-generated serde impl at x.rs:1"]);
        // cR4: an endpoint impl inside a macro_rules! body
        let e = endpoint_impls_in(
            "macro_rules! qa_endpoint { ($name:ident) => { pub struct $name; impl ApiEndpoint for $name { type Path = P; const METHOD: Method = Method::Get; } }; }",
            &["jig".to_owned()],
        );
        assert_eq!(e[0].key, "macro-generated endpoint at line 1");
    }

    #[test]
    fn endpoints_written_by_a_macro_are_read_from_its_calls() {
        let writer = "macro_rules! endpoint {
            ($(#[$doc:meta])* $name:ident, $method:ident, $path:ty, $req:ty => $res:ty) => {
                $(#[$doc])* pub struct $name;
                impl ApiEndpoint for $name { type Path = $path; type Req = $req; type Res = $res; const METHOD: Method = Method::$method; }
            };
        }";
        let read = |src: &str| endpoint_impls_in(src, &["class".to_owned()]);
        let e = read(&format!(
            "{writer}
            endpoint!(/// Give, a JIG
                Give, Post, ClassGivePath, () => Vec<Jig>);
            mod inner {{ endpoint!(Save, Put, super::SavePath, Pair<A, B> => ()); }}"
        ));
        let found: Vec<_> = e
            .iter()
            .map(|e| (e.key.as_str(), e.method.as_str(), e.path_type.as_str()))
            .collect();
        assert_eq!(
            found,
            [
                ("class.Give", "POST", "ClassGivePath"),
                ("class.inner.Save", "PUT", "SavePath")
            ]
        );
        // shapes the reader does not follow stay findings, also when they are called
        for (what, src) in [
            ("two arms", "macro_rules! e { ($n:ident) => { impl ApiEndpoint for $n { type Path = P; const METHOD: Method = Method::Get; } }; () => {}; } e!(A);"),
            ("a repeated name", "macro_rules! e { ($($n:ident),*) => { $(impl ApiEndpoint for $n { type Path = P; const METHOD: Method = Method::Get; })* }; } e!(A, B);"),
            ("a fixed method", "macro_rules! e { ($n:ident, $p:ty) => { impl ApiEndpoint for $n { type Path = $p; const METHOD: Method = Method::Get; } }; } e!(A, P);"),
        ] {
            let e = read(src);
            assert_eq!(e.len(), 1, "{what}");
            assert!(e[0].key.starts_with("macro-generated endpoint"), "{what}: {}", e[0].key);
        }
    }

    #[test]
    fn attributes_passed_into_wrap_uuid_are_read() {
        let scan = scan_source(
            r#"wrap_uuid! { /// An id
               #[serde(rename_all = "camelCase", with = "hex")] #[cfg_attr(feature = "ts", ts(type = "number"))] pub struct StyleId }"#,
            &["domain".to_owned()],
            "domain.rs",
        );
        assert_eq!(
            scan.wrapped,
            [("domain::StyleId".to_owned(), "domain.rs:1".to_owned())]
        );
        let [item] = &scan.wrapped_items[..] else {
            panic!("one invocation, one item");
        };
        assert_eq!(item.path, "domain::StyleId");
        assert_eq!(
            ts_arg_sites(item),
            [("container".to_owned(), r#"type = "number""#.to_owned())]
        );
        let findings: Vec<String> = review_findings(item).into_iter().map(|f| f.what).collect();
        assert!(findings.iter().any(|f| f.contains("with")), "{findings:?}");
    }

    #[test]
    fn nested_cfg_attr_is_expanded() {
        let src = |attrs: &str| format!("#[derive(Serialize)] struct S {{ {attrs} a: u32 }}");
        // nested ts override
        let item = one(&src(
            r#"#[cfg_attr(feature = "ts", cfg_attr(feature = "ts", ts(as = "u32")))]"#,
        ));
        assert_eq!(
            ts_arg_sites(&item),
            [("field a".to_owned(), r#"as = "u32""#.to_owned())]
        );
        // nested serde attribute
        assert_eq!(
            whats(&src(
                r#"#[cfg_attr(feature = "backend", cfg_attr(feature = "backend", serde(rename(serialize = "creator"))))]"#
            )),
            [
                r#"field a: cfg_attr(feature = "backend" && feature = "backend") serde(rename(serialize = "creator"))"#
            ]
        );
        // nested derive
        assert_eq!(
            whats(
                r#"#[cfg_attr(feature = "backend", cfg_attr(feature = "backend", derive(serde_with::SerializeDisplay)))] #[derive(Deserialize)] struct S { a: u8 }"#
            ),
            [
                r#"container: cfg_attr(feature = "backend" && feature = "backend") #[derive(serde_with::SerializeDisplay)]"#
            ]
        );
        // three levels deep
        let item = one(&src(
            r#"#[cfg_attr(feature = "ts", cfg_attr(feature = "ts", cfg_attr(feature = "ts", ts(skip))))]"#,
        ));
        assert_eq!(
            ts_arg_sites(&item),
            [("field a".to_owned(), "skip".to_owned())]
        );
        // several attributes at each level
        let item = one(&src(
            r#"#[cfg_attr(feature = "ts", ts(rename = "b"), cfg_attr(feature = "ts", ts(skip), ts(type = "number")), ts(inline))]"#,
        ));
        let args: Vec<String> = ts_arg_sites(&item).into_iter().map(|(_, a)| a).collect();
        assert_eq!(
            args,
            [r#"rename = "b""#, "skip", r#"type = "number""#, "inline"]
        );
        // a nested gate on the ts derive still counts as the ts derive
        let item = one(
            r#"#[derive(Serialize)] #[cfg_attr(feature = "ts", cfg_attr(feature = "ts", derive(ts_rs::TS)))] struct S { a: u8 }"#,
        );
        assert!(item.derives_ts());
    }
}
