//! Custom Activities: folders of web files that people upload, and their check.
//!
//! - Files are uploaded straight to `uploads/` in a private bucket. Their uploader could still
//!   change them there, so a check first copies them to `checked/`, reads them only there, and
//!   copies those same files to `live/` when they pass. The package server
//!   (`backend/html-packages`) gives out nothing but `live/`.
//! - An AI app uploads its folder as one zip (or as texts). The check unpacks it ([`zip`]), and
//!   puts the files in `checked/`.
//! - Pictures of Jigzi's library that a package names are put in by the check ([`library`]).
//! - A check is one request, sent by a Cloud Tasks queue that repeats it if it fails. It holds a
//!   lease on the package's row. A package without a clear yes is never approved.
//! - The source of an activity goes the same way with a check of its own, and ends in `source/`,
//!   which nothing gives out but this API, to who can edit the JIG.
//! - The fixed [`rules`] come first; then a [`browser`] opens the package and an AI [`review`]s it.

pub mod browser;
pub mod library;
pub mod review;
pub mod rules;
pub mod zip;

use std::{
    sync::atomic::{AtomicI64, Ordering},
    time::Duration,
};

use anyhow::{anyhow, Context};
use futures::{stream, StreamExt, TryStreamExt};
use shared::domain::{
    html_package::{
        HtmlPackageCreateRequest, HtmlPackageCreateResponse, HtmlPackageFile, HtmlPackageId,
        HtmlPackageLimits, HtmlPackageStatus, HtmlPackageUpload, MAX_NAME_CHARS, ZIP_FILE,
    },
    limits::LimitName,
    user::UserId,
};
use sqlx::PgPool;

use self::{
    browser::{BrowserFile, BrowserReport, TestBrowser},
    review::{Evidence, Reviewers, Subject, DEFAULT_PROMPT},
    rules::{Contents, Room},
};
use crate::{
    db::{
        html_package::{
            self as db,
            source::{self, Activity},
            Claim, Package, PackageKind, Report,
        },
        tracing_alphabet::is_admin,
    },
    error::HtmlPackage as Error,
    service::{
        claude_tools::{AskError, ChatModel},
        storage::{Bucket, FileStore},
    },
};

const MICROS_PER_DOLLAR: i64 = 1_000_000;
/// How long the upload addresses work
const UPLOAD_TIME: Duration = Duration::from_hours(1);
/// How long the test browser may fetch files
const BROWSER_TIME: Duration = Duration::from_mins(5);
/// How long a check may take: less than its lease, and less than a request to the API
const CHECK_TIME: Duration = Duration::from_secs(240);
/// How often a check that fails is tried
const MAX_TRIES: i32 = 3;
/// How many checks of one package its uploader can cause. Each costs money, and one that keeps
/// failing would otherwise never end.
const MAX_CHECKS: i32 = 6;
/// Files copied or read at once
const PARALLEL: usize = 16;

/// The parts of a package's life, each a folder in the bucket
const UPLOADS: &str = "uploads";
const CHECKED: &str = "checked";
const LIVE: &str = "live";
const DISABLED: &str = "disabled";
/// The files of a source that passed, and their zip
const SOURCE: &str = "source";

fn key(folder: &str, id: HtmlPackageId, path: &str) -> String {
    format!("{folder}/{}/{path}", id.0)
}

fn clean_name(name: &str) -> String {
    let name: String = name
        .chars()
        .filter(|c| !c.is_control())
        .take(MAX_NAME_CHARS)
        .collect();
    name.trim().to_owned()
}

/// How much a package can hold, which admins set.
async fn room(db: &PgPool) -> sqlx::Result<Room> {
    Ok(Room::from(&crate::db::limits::all(db).await?))
}

/// The most bytes that admins can ever allow, of a limit in megabytes.
fn highest_bytes(name: LimitName) -> u64 {
    u64::from(name.rule().highest) * 1024 * 1024
}

/// Whether one more upload keeps to the limits of the day, which admins set.
async fn check_usage(db: &PgPool, user: UserId, kind: PackageKind) -> Result<(), Error> {
    let limits = db::limits(db).await?;
    let today = db::usage_today(db, user, kind).await?;
    if limits
        .max_uploads
        .is_some_and(|max| today.uploads >= i64::from(max))
    {
        return Err(Error::TooManyRequests(
            "Too many uploads today, try again tomorrow",
        ));
    }
    check_budget(&limits, &today)
}

/// Whether there is money left today for another check.
fn check_budget(limits: &HtmlPackageLimits, today: &db::Usage) -> Result<(), Error> {
    if today.cost >= i64::from(limits.max_user_dollars) * MICROS_PER_DOLLAR {
        return Err(Error::TooManyRequests(
            "The safety checks of your uploads reached today's budget, try again tomorrow",
        ));
    }
    if today.total_cost >= i64::from(limits.max_total_dollars) * MICROS_PER_DOLLAR {
        log::error!("Custom Activities reached the most that checks may cost in a day");
        return Err(Error::TooManyRequests(
            "The safety checks of everybody's uploads reached today's budget, try again tomorrow",
        ));
    }
    Ok(())
}

/// Whether the package still waits for its zip.
pub async fn is_zip_missing<S: FileStore>(store: &S, package: &Package) -> bool {
    let zip = key(UPLOADS, package.id, ZIP_FILE);
    package.status == HtmlPackageStatus::Uploading
        && package.files.is_empty()
        && store.size(Bucket::HtmlPackages, &zip).await.is_err()
}

/// Save a package whose files came with the request, for an AI app that can't upload a zip.
/// `source_of`: it is the source of this activity.
pub async fn create_from_files<S: FileStore>(
    db: &PgPool,
    store: &S,
    user: UserId,
    source_of: Option<Activity>,
    name: &str,
    files: Vec<(String, Vec<u8>)>,
) -> Result<HtmlPackageId, Error> {
    let list = zip::list(&files);
    let problems = rules::check_list(&list, kind_of(source_of), &room(db).await?);
    if !problems.is_empty() {
        return Err(Error::BadRequest(problems.join("\n")));
    }
    check_usage(db, user, kind_of(source_of)).await?;
    let id = save(db, user, name, &list, source_of).await?;
    put_files(store, id, UPLOADS, files).await?;
    Ok(id)
}

async fn put_files<S: FileStore>(
    store: &S,
    id: HtmlPackageId,
    folder: &str,
    files: Vec<(String, Vec<u8>)>,
) -> anyhow::Result<()> {
    stream::iter(files)
        .map(|(path, bytes)| async move {
            let key = key(folder, id, &path);
            store
                .put(
                    Bucket::HtmlPackages,
                    &key,
                    bytes,
                    "application/octet-stream",
                )
                .await
        })
        .buffer_unordered(PARALLEL)
        .try_collect()
        .await
}

/// Save a package; for a source, together with the activity that it is for.
async fn save(
    db: &PgPool,
    user: UserId,
    name: &str,
    files: &[HtmlPackageFile],
    source_of: Option<Activity>,
) -> sqlx::Result<HtmlPackageId> {
    let kind = kind_of(source_of);
    let mut txn = db.begin().await?;
    let id = db::create(&mut txn, kind, user, &clean_name(name), files).await?;
    if let Some(activity) = source_of {
        source::set_upload(&mut txn, activity, id).await?;
    }
    txn.commit().await?;
    Ok(id)
}

fn kind_of(source_of: Option<Activity>) -> PackageKind {
    if source_of.is_some() {
        PackageKind::Source
    } else {
        PackageKind::Activity
    }
}

/// Start an upload: save the package and give an address for each file, or one for its zip. The
/// list of files of a zip stays empty until the check has unpacked it. `source_of`: it is the
/// source of this activity.
pub async fn create<S: FileStore>(
    db: &PgPool,
    store: &S,
    user: UserId,
    is_admin: bool,
    source_of: Option<Activity>,
    request: HtmlPackageCreateRequest,
) -> Result<HtmlPackageCreateResponse, Error> {
    let HtmlPackageCreateRequest {
        name,
        files,
        zip_size,
    } = request;
    let room = room(db).await?;
    let problems = match zip_size {
        Some(size) if files.is_empty() && (1..=room.package_bytes()).contains(&size) => Vec::new(),
        Some(_) => vec![format!("The zip can be at most {} MB.", room.package_mb)],
        None => rules::check_list(&files, kind_of(source_of), &room),
    };
    if !problems.is_empty() {
        return Err(Error::BadRequest(problems.join("\n")));
    }
    if !is_admin {
        check_usage(db, user, kind_of(source_of)).await?;
    }
    let id = save(db, user, &name, &files, source_of).await?;
    let zip = zip_size.map(|size| HtmlPackageFile {
        path: ZIP_FILE.to_owned(),
        size,
    });
    let uploads = stream::iter(files.into_iter().chain(zip))
        .map(|file| async move {
            let key = key(UPLOADS, id, &file.path);
            let url = store
                .presign_put(Bucket::HtmlPackages, &key, file.size, UPLOAD_TIME)
                .await?;
            anyhow::Ok(HtmlPackageUpload {
                path: file.path,
                url,
            })
        })
        .buffered(PARALLEL)
        .try_collect()
        .await?;
    Ok(HtmlPackageCreateResponse { id, uploads })
}

/// Ask for a check of a package that has none yet, or whose check couldn't be finished. `true` if
/// a check has to be started.
///
/// The budget is looked at here too: until now the uploads cost nothing, however many there are.
pub async fn request_check(db: &PgPool, id: HtmlPackageId) -> Result<bool, Error> {
    let package = db::get(db, id).await?.ok_or(Error::NotFound)?;
    let from = match package.status {
        HtmlPackageStatus::Failed if package.checks >= MAX_CHECKS => {
            return Err(Error::Conflict(
                "The check of this folder keeps breaking off. Try a simpler or smaller version of the activity."
                    .to_owned(),
            ));
        }
        status @ (HtmlPackageStatus::Uploading | HtmlPackageStatus::Failed) => status,
        _ => return Ok(false),
    };
    if let Some(author) = package.author_id {
        if !is_admin(db, author).await? {
            let today = db::usage_today(db, author, package.kind).await?;
            check_budget(&db::limits(db).await?, &today)?;
        }
    }
    Ok(db::change_status(db, id, &[from], HtmlPackageStatus::Checking).await?)
}

/// Ask for another check of a rejected package.
pub async fn request_recheck<S: FileStore>(
    db: &PgPool,
    store: &S,
    id: HtmlPackageId,
) -> Result<(), Error> {
    let package = db::get(db, id).await?.ok_or(Error::NotFound)?;
    // They were put there together, and the storage removes them together.
    let is_there = match package.files.first() {
        Some(file) => {
            let first = key(CHECKED, id, &file.path);
            store.size(Bucket::HtmlPackages, &first).await.is_ok()
        }
        None => false,
    };
    if !is_there {
        return Err(Error::Conflict(
            "The files of this package are gone. It has to be uploaded again.".to_owned(),
        ));
    }
    let from = [HtmlPackageStatus::Rejected, HtmlPackageStatus::Failed];
    if db::change_status(db, id, &from, HtmlPackageStatus::Checking).await? {
        Ok(())
    } else {
        Err(Error::Conflict(
            "Only a rejected package can be checked again".to_owned(),
        ))
    }
}

/// A check that was asked for can't start: let the person try again.
pub async fn check_not_started(db: &PgPool, id: HtmlPackageId) -> Result<(), Error> {
    let from = [HtmlPackageStatus::Checking];
    db::change_status(db, id, &from, HtmlPackageStatus::Failed).await?;
    Ok(())
}

/// Copy every file of the package, unless it is already there.
async fn copy_files<S: FileStore>(
    store: &S,
    package: &Package,
    from: &str,
    to: &str,
) -> anyhow::Result<()> {
    stream::iter(&package.files)
        .map(|file| async move {
            let target = key(to, package.id, &file.path);
            if let Ok(size) = store.size(Bucket::HtmlPackages, &target).await {
                if size == file.size {
                    return Ok(());
                }
            }
            let source = key(from, package.id, &file.path);
            store.copy(Bucket::HtmlPackages, &source, &target).await
        })
        .buffer_unordered(PARALLEL)
        .try_collect()
        .await
}

async fn delete_files<S: FileStore>(
    store: &S,
    package: &Package,
    folder: &str,
) -> anyhow::Result<()> {
    stream::iter(&package.files)
        .map(|file| async move {
            let key = key(folder, package.id, &file.path);
            store.delete(Bucket::HtmlPackages, &key).await
        })
        .buffer_unordered(PARALLEL)
        .try_collect()
        .await
}

/// Switch a package that passed off or on, everywhere it is used. Safe to repeat if it fails.
pub async fn set_disabled<S: FileStore>(
    db: &PgPool,
    store: &S,
    id: HtmlPackageId,
    disabled: bool,
) -> Result<(), Error> {
    let package = db::get(db, id).await?.ok_or(Error::NotFound)?;
    let (from, to, status) = if disabled {
        (LIVE, DISABLED, HtmlPackageStatus::Disabled)
    } else {
        (DISABLED, LIVE, HtmlPackageStatus::Approved)
    };
    if package.status == status {
        return Ok(());
    }
    let passed = [HtmlPackageStatus::Approved, HtmlPackageStatus::Disabled];
    if !passed.contains(&package.status) {
        return Err(Error::Conflict(
            "This package never passed its check".to_owned(),
        ));
    }
    // Nothing but this API gives out a source, and it looks at the status.
    if package.kind == PackageKind::Activity {
        copy_files(store, &package, from, to).await?;
        delete_files(store, &package, from).await?;
    }
    db::change_status(db, id, &passed, status).await?;
    Ok(())
}

async fn delete_source<S: FileStore>(store: &S, package: &Package) -> anyhow::Result<()> {
    delete_files(store, package, SOURCE).await?;
    let zip = key(SOURCE, package.id, ZIP_FILE);
    store.delete(Bucket::HtmlPackages, &zip).await
}

fn check_is_source(package: &Package) -> Result<(), Error> {
    if package.kind == PackageKind::Source && package.status == HtmlPackageStatus::Approved {
        Ok(())
    } else {
        Err(Error::NotFound)
    }
}

/// What a text file of a source says.
pub async fn source_text<S: FileStore>(
    store: &S,
    package: &Package,
    path: &str,
) -> Result<String, Error> {
    check_is_source(package)?;
    let file = package.files.iter().find(|file| file.path == path);
    let file = file.ok_or_else(|| {
        Error::BadRequest("The source has no such file. Use a path from its list.".to_owned())
    })?;
    let not_text = || Error::BadRequest("This file isn't text. It's in the zip.".to_owned());
    // No check ever allowed more text than this in all files together.
    if file.size > highest_bytes(LimitName::PackageTextMb) {
        return Err(not_text());
    }
    let key = key(SOURCE, package.id, &file.path);
    let bytes = store.get(Bucket::HtmlPackages, &key).await?;
    String::from_utf8(bytes).map_err(|_| not_text())
}

/// An address that gives the zip of a source for a while.
pub async fn source_url<S: FileStore>(
    store: &S,
    package: &Package,
    time: Duration,
) -> Result<String, Error> {
    check_is_source(package)?;
    let name =
        percent_encoding::utf8_percent_encode(&package.name, percent_encoding::NON_ALPHANUMERIC);
    let disposition =
        format!("attachment; filename=\"source.zip\"; filename*=UTF-8''{name}-source.zip");
    let zip = key(SOURCE, package.id, ZIP_FILE);
    Ok(store
        .presign_get(Bucket::HtmlPackages, &zip, time, Some(disposition))
        .await?)
}

/// Delete the files of some sources that no activity has any more. Their rows stay, because they
/// count for the limits of a day.
pub async fn delete_unused_sources<S: FileStore>(db: &PgPool, store: &S) -> anyhow::Result<()> {
    for id in source::unused(db).await? {
        if let Some(package) = db::get(db, id).await? {
            delete_source(store, &package).await?;
            db::set_files(db, id, &[]).await?;
        }
    }
    Ok(())
}

/// Everything a check works with.
pub struct Checker<'a, S, B, M> {
    /// The database
    pub db: &'a PgPool,
    /// The storage
    pub store: &'a S,
    /// The test browser
    pub browser: &'a B,
    /// The AI
    pub reviewers: &'a Reviewers<M>,
}

impl<S: FileStore, B: TestBrowser, M: ChatModel> Checker<'_, S, B, M> {
    /// Check a package that is waiting for it. An error means: try again.
    pub async fn run(&self, id: HtmlPackageId, kind: PackageKind) -> Result<(), Error> {
        let (lease, tries) = match db::claim(self.db, id, kind).await? {
            Claim::Taken { lease, tries } => (lease, tries),
            Claim::Busy => return Err(Error::Busy),
            Claim::NothingToDo => return Ok(()),
        };
        let cost = AtomicI64::new(0);
        let result = if tries > MAX_TRIES {
            Err(anyhow::anyhow!("the checks before this one never ended"))
        } else {
            self.check_in_time(id, &cost).await
        };
        if let Err(err) = db::add_cost(self.db, id, cost.into_inner()).await {
            log::error!("the cost of checking package {} is lost: {err:?}", id.0);
        }
        let is_approved = matches!(&result, Ok(outcome) if outcome.approved);
        if !is_approved || kind == PackageKind::Source {
            // This check, or one before it, may have broken off while it put the files there. A
            // source is never there, unless an older version of this API checked it.
            let package = db::get(self.db, id).await?.ok_or(Error::NotFound)?;
            delete_files(self.store, &package, LIVE).await?;
            if !is_approved && kind == PackageKind::Source {
                delete_source(self.store, &package).await?;
            }
        }
        match result {
            Ok(outcome) => {
                let status = if outcome.approved {
                    HtmlPackageStatus::Approved
                } else {
                    HtmlPackageStatus::Rejected
                };
                let Outcome {
                    report, prompt_id, ..
                } = outcome;
                db::finish(self.db, id, lease, status, Some(&report), prompt_id).await?;
                Ok(())
            }
            Err(err) if tries >= MAX_TRIES => {
                log::error!("the check of package {} failed for good: {err:?}", id.0);
                let status = HtmlPackageStatus::Failed;
                db::finish(self.db, id, lease, status, None, None).await?;
                Ok(())
            }
            Err(err) => {
                let status = HtmlPackageStatus::Checking;
                db::finish(self.db, id, lease, status, None, None).await?;
                Err(err.context("the check of a package failed").into())
            }
        }
    }

    async fn check_in_time(&self, id: HtmlPackageId, cost: &AtomicI64) -> anyhow::Result<Outcome> {
        tokio::time::timeout(CHECK_TIME, self.check(id, cost))
            .await
            .context("the check took too long")?
    }

    async fn check(&self, id: HtmlPackageId, cost: &AtomicI64) -> anyhow::Result<Outcome> {
        let mut package = db::get(self.db, id).await?.context("the package is gone")?;
        let is_source = package.kind == PackageKind::Source;
        let (prompt_id, prompt) = match db::current_prompt(self.db).await? {
            // It isn't used for a source.
            Some((id, text)) if !is_source => (Some(id), text),
            _ => (None, DEFAULT_PROMPT.to_owned()),
        };
        let subject = if is_source {
            Subject::Source
        } else {
            Subject::Activity { prompt: &prompt }
        };
        let reject = |reasons| Outcome {
            approved: false,
            report: Report {
                reasons,
                ..Report::default()
            },
            prompt_id,
        };

        let room = room(self.db).await?;
        if package.files.is_empty() {
            match self.unpack(id, package.kind, room).await? {
                Ok(files) => package.files = files,
                Err(problems) => return Ok(reject(problems)),
            }
        } else {
            copy_files(self.store, &package, UPLOADS, CHECKED).await?;
        }
        let mut files = self.read_files(&package).await?;
        let checked = if is_source {
            rules::check_source(files, &room)
        } else {
            if let Err(problems) = self.add_pictures(&mut package, &mut files, &room).await? {
                return Ok(reject(problems));
            }
            rules::check_contents(files, &room)
        };
        let contents = match checked {
            Ok(contents) => contents,
            Err(problems) => return Ok(reject(problems)),
        };

        let look = async {
            let seen = if is_source {
                self.look_at_pictures(&package, &contents).await?
            } else {
                let paths = package.files.iter().map(|file| &file.path);
                let files = self.browser_files(id, paths).await?;
                self.browser.open(&files, true).await?
            };
            let pictures = if seen.blocked.is_empty() && seen.unseen.is_empty() {
                review::read_pictures(&self.reviewers.reader, subject, &seen.sheets, cost)
                    .await
                    .map_err(ask_failed)?
            } else {
                Vec::new()
            };
            anyhow::Ok((seen, pictures))
        };
        let read = async {
            review::read_code(&self.reviewers.reader, subject, &contents, cost)
                .await
                .map_err(ask_failed)
        };
        let ((seen, pictures), code) = futures::try_join!(look, read)?;
        if !seen.blocked.is_empty() {
            let reasons = seen.blocked.iter().take(5).map(|address| {
                let address: String = address.chars().take(120).collect();
                format!(
                    "It tries to connect to {address}. Activities can't use the internet: put everything it needs in the folder."
                )
            });
            return Ok(reject(reasons.collect()));
        }
        if !seen.unseen.is_empty() {
            let reasons = seen.unseen.iter().take(5).map(|path| {
                format!("The picture “{path}” is too heavy to look at. Make it smaller.")
            });
            return Ok(reject(reasons.collect()));
        }
        if is_source && !seen.broken_images.is_empty() {
            let reasons = seen.broken_images.iter().take(5).map(|path| {
                format!("The picture “{path}” can't be opened. Leave it out, or save it again.")
            });
            return Ok(reject(reasons.collect()));
        }

        let evidence = Evidence {
            files: &package.files,
            contents: &contents,
            code: &code,
            pictures: &pictures,
            browser: &seen,
        };
        let (approved, report) = review::decide(&self.reviewers.judge, subject, &evidence, cost)
            .await
            .map_err(ask_failed)?;
        if approved && is_source {
            self.keep_source(&package).await?;
        } else if approved {
            copy_files(self.store, &package, CHECKED, LIVE).await?;
        }
        log::info!(
            "package {}: approved {approved}, cost {} micro-dollars",
            id.0,
            cost.load(Ordering::Relaxed)
        );
        Ok(Outcome {
            approved,
            report,
            prompt_id,
        })
    }

    /// The pictures of a source, on sheets. Nothing in it is opened as a page.
    async fn look_at_pictures(
        &self,
        package: &Package,
        contents: &Contents,
    ) -> anyhow::Result<BrowserReport> {
        // Drawings (SVG) are text, and show something too.
        let drawings = contents.texts.iter().map(|(path, _)| path);
        let drawings = drawings.filter(|path| path.to_ascii_lowercase().ends_with(".svg"));
        let pictures: Vec<&String> = contents.images.iter().chain(drawings).collect();
        if pictures.is_empty() {
            return Ok(BrowserReport::default());
        }
        let files = self.browser_files(package.id, pictures).await?;
        let seen = self.browser.open(&files, false).await?;
        Ok(BrowserReport {
            sheets: seen.sheets,
            broken_images: seen.broken_images,
            unseen: seen.unseen,
            ..BrowserReport::default()
        })
    }

    /// Put the files of a source, and a zip of them, where they can be downloaded.
    async fn keep_source(&self, package: &Package) -> anyhow::Result<()> {
        copy_files(self.store, package, CHECKED, SOURCE).await?;
        let files = self.read_files(package).await?;
        let zip = tokio::task::spawn_blocking(move || zip::pack(&files)).await??;
        let key = key(SOURCE, package.id, ZIP_FILE);
        self.store
            .put(Bucket::HtmlPackages, &key, zip, "application/zip")
            .await
    }

    /// Take the package's files out of its zip: the files, or why that can't be done.
    async fn unpack(
        &self,
        id: HtmlPackageId,
        kind: PackageKind,
        room: Room,
    ) -> anyhow::Result<Result<Vec<HtmlPackageFile>, Vec<String>>> {
        let zip = key(UPLOADS, id, ZIP_FILE);
        let size = self.store.size(Bucket::HtmlPackages, &zip).await?;
        anyhow::ensure!(
            size <= highest_bytes(LimitName::PackageMb),
            "the zip is larger than was ever allowed"
        );
        let bytes = self.store.get(Bucket::HtmlPackages, &zip).await?;
        let unpack = move || zip::unpack(&bytes, kind, &room);
        let files = match tokio::task::spawn_blocking(unpack).await? {
            Ok(files) => files,
            Err(problems) => return Ok(Err(problems)),
        };
        let list = zip::list(&files);
        put_files(self.store, id, CHECKED, files).await?;
        db::set_files(self.db, id, &list).await?;
        Ok(Ok(list))
    }

    /// Put the pictures of Jigzi's library that the package names next to its own files.
    async fn add_pictures(
        &self,
        package: &mut Package,
        files: &mut Vec<(String, Vec<u8>)>,
        room: &Room,
    ) -> anyhow::Result<Result<(), Vec<String>>> {
        let named = library::missing(files);
        if named.is_empty() {
            return Ok(Ok(()));
        }
        // Before each is looked up: a text can name tens of thousands
        if package.files.len() + named.len() > room.files {
            return Ok(Err(vec![library::too_many(named.len(), room.files)]));
        }
        let known = crate::db::image::usable(self.db, package.author_id, &named).await?;
        let unknown: Vec<_> = named
            .into_iter()
            .filter(|picture| !known.contains(picture))
            .collect();
        if !unknown.is_empty() {
            return Ok(Err(library::not_found(&unknown)));
        }
        let sizes: Vec<_> = stream::iter(known)
            .map(|picture| async move {
                let size = self.store.size(Bucket::Media, &picture.key()).await?;
                anyhow::Ok((picture, size))
            })
            .buffered(PARALLEL)
            .try_collect()
            .await?;
        let list = match library::with_pictures(&package.files, &sizes, room) {
            Ok(list) => list,
            Err(problems) => return Ok(Err(problems)),
        };
        let pictures: Vec<_> = stream::iter(sizes)
            .map(|(picture, size)| async move {
                let bytes = self.store.get(Bucket::Media, &picture.key()).await?;
                anyhow::ensure!(bytes.len() as u64 == size, "a picture has another size");
                Ok((picture.path(), bytes))
            })
            .buffered(PARALLEL)
            .try_collect()
            .await?;
        put_files(self.store, package.id, CHECKED, pictures.clone()).await?;
        // After the files, so that a check that breaks off and starts again finds them all
        db::set_files(self.db, package.id, &list).await?;
        package.files = list;
        files.extend(pictures);
        Ok(Ok(()))
    }

    async fn read_files(&self, package: &Package) -> anyhow::Result<Vec<(String, Vec<u8>)>> {
        stream::iter(&package.files)
            .map(|file| async move {
                let key = key(CHECKED, package.id, &file.path);
                let bytes = self.store.get(Bucket::HtmlPackages, &key).await?;
                anyhow::ensure!(bytes.len() as u64 == file.size, "a file has another size");
                Ok((file.path.clone(), bytes))
            })
            .buffered(PARALLEL)
            .try_collect()
            .await
    }

    async fn browser_files(
        &self,
        id: HtmlPackageId,
        paths: impl IntoIterator<Item = &String>,
    ) -> anyhow::Result<Vec<BrowserFile>> {
        stream::iter(paths.into_iter().cloned())
            .map(|path| async move {
                let key = key(CHECKED, id, &path);
                let url = self
                    .store
                    .presign_get(Bucket::HtmlPackages, &key, BROWSER_TIME, None)
                    .await?;
                anyhow::Ok(BrowserFile { path, url })
            })
            .buffered(PARALLEL)
            .try_collect()
            .await
    }
}

struct Outcome {
    approved: bool,
    report: Report,
    prompt_id: Option<i32>,
}

fn ask_failed(err: AskError) -> anyhow::Error {
    anyhow!("the AI gave no answer: {err:?}")
}
