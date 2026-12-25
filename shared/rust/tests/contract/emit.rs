//! TypeScript rendering of the exported types, through ts-rs, with the wire-format settings.

use std::collections::BTreeSet;

use ts_rs::{Config, TypeVisitor, TS};

/// JSON numbers are IEEE doubles; every u64/i64 the API sends is a count or an id far below 2^53.
pub fn cfg() -> Config {
    Config::new().with_large_int("number")
}

pub struct TypeEntry {
    /// `std::any::type_name` without generic arguments: the defining module path.
    pub rust: String,
    pub ts_name: String,
    pub decl: String,
}

impl TypeEntry {
    pub fn of<T: TS + 'static + ?Sized>() -> Self {
        let cfg = cfg();
        let full = std::any::type_name::<T>();
        let rust = full.split('<').next().unwrap_or(full).to_owned();
        Self {
            rust,
            ts_name: T::ident(&cfg),
            decl: T::decl(&cfg),
        }
    }
}

macro_rules! export_types {
    ($($t:ty),* $(,)?) => {
        vec![$($crate::emit::TypeEntry::of::<$t>()),*]
    };
}
pub(crate) use export_types;

/// Collects the TypeScript names of every exportable type reachable from the visited roots.
pub struct Reach {
    cfg: Config,
    pub names: BTreeSet<String>,
}

impl Reach {
    pub fn new() -> Self {
        Self {
            cfg: cfg(),
            names: BTreeSet::new(),
        }
    }

    pub fn root<T: TS + 'static + ?Sized>(&mut self) {
        self.visit::<T>();
        T::visit_generics(self);
        T::visit_dependencies(self);
    }
}

impl TypeVisitor for Reach {
    fn visit<T: TS + 'static + ?Sized>(&mut self) {
        if T::output_path().is_none() {
            return;
        }
        if self.names.insert(T::ident(&self.cfg)) {
            T::visit_dependencies(self);
            T::visit_generics(self);
        }
    }
}

pub const HEADER: &str = "// Generated, do not edit. Regenerate with `task contract:generate`.\n// Source of truth: shared/rust (see documentation/docs/frontend/contract.md).\n";

/// `types.ts`: every exported declaration, sorted by TypeScript name. Rust doc comments are
/// left out: they are written for Rust readers (intra-doc links, notes on Rust internals), and
/// the declarations point back to the Rust definitions through their names.
pub fn render_types(entries: &[TypeEntry]) -> String {
    let mut sorted: Vec<&TypeEntry> = entries.iter().collect();
    sorted.sort_by(|a, b| a.ts_name.cmp(&b.ts_name));
    let mut out = String::from(HEADER);
    out.push('\n');
    for e in sorted {
        out.push_str("export ");
        out.push_str(&strip_doc_comments(&e.decl));
        out.push('\n');
    }
    out
}

/// Removes the `/** .. */` blocks ts-rs puts inside declarations for field docs.
fn strip_doc_comments(decl: &str) -> String {
    let mut out = String::with_capacity(decl.len());
    let mut rest = decl;
    while let Some(start) = rest.find("/**") {
        out.push_str(&rest[..start]);
        let end = rest[start..].find("*/").expect("closed doc comment");
        rest = rest[start + end + 2..].trim_start_matches('\n');
    }
    out.push_str(rest);
    out.split('\n')
        .map(str::trim_end)
        .collect::<Vec<_>>()
        .join(" ")
        .replace("  ", " ")
}

/// TypeScript identifiers used in a type expression that refer to exported declarations.
pub fn referenced_names(expr: &str, exported: &BTreeSet<String>) -> BTreeSet<String> {
    let mut out = BTreeSet::new();
    let mut cur = String::new();
    let mut in_str = false;
    for c in expr.chars().chain(std::iter::once(' ')) {
        if c == '"' {
            in_str = !in_str;
            cur.clear();
            continue;
        }
        if in_str {
            continue;
        }
        if c.is_ascii_alphanumeric() || c == '_' {
            cur.push(c);
        } else {
            if exported.contains(&cur) {
                out.insert(cur.clone());
            }
            cur.clear();
        }
    }
    out
}

/// `import type { .. } from "./types";` for the names a generated file uses.
pub fn import_line(names: &BTreeSet<String>) -> String {
    if names.is_empty() {
        return String::new();
    }
    let list: String = names.iter().map(|n| format!("  {n},\n")).collect();
    format!("import type {{\n{list}}} from \"./types\";\n")
}
