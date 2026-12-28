//! The fixture JSON again, built with `--features backend` only (no ts-rs in the build), to show
//! the `ts` feature does not change any wire form:
//!
//! `CONTRACT_OUT_DIR=<dir> cargo test --manifest-path shared/rust/Cargo.toml --features backend --test contract_fixtures`
//! then `diff -r <dir>/fixtures frontend/src/contract/generated/fixtures` must be empty.

// the hand-written JSON literals of the omission pairs nest deeper than json!'s default allows
#![recursion_limit = "512"]

mod fixtures;
mod golden;
mod module_body;
mod omissions;
// the naming checks and exclusion tables are exercised by the `contract` target
#[allow(dead_code)]
mod names;
#[allow(dead_code)]
mod queries;

use std::path::PathBuf;

#[test]
fn write_fixture_json() {
    let out = std::env::var_os("CONTRACT_OUT_DIR").map_or_else(
        || PathBuf::from(env!("CARGO_TARGET_TMPDIR")).join("contract-fixtures"),
        PathBuf::from,
    );
    let fixtures = out.join("fixtures");
    if fixtures.exists() {
        std::fs::remove_dir_all(&fixtures).expect("clear fixtures");
    }
    let mut all = fixtures::all();
    all.extend(
        omissions::all()
            .into_iter()
            .flat_map(|p| [p.absent, p.present]),
    );
    let mut files = golden::files(&all, &queries::all());
    files.extend(module_body::files());
    for (name, contents) in files {
        let path = out.join(name);
        std::fs::create_dir_all(path.parent().expect("parent")).expect("create dir");
        std::fs::write(&path, contents).expect("write fixture");
    }
}
