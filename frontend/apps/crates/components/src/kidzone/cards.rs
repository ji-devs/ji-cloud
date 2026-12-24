//! Printable student cards: A4, five to a page. One document serves as both the preview and the
//! print-out, so what the teacher sees is what comes out of the printer.

use qrcode_generator::QrCodeEcc;
use shared::domain::{
    class::{Class, Student},
    student::FamilyToken,
};
use utils::{
    routes::{KidsRoute, Route},
    unwrap::UnwrapJiExt,
};

use super::art;

pub const CARDS_PER_PAGE: usize = 5;

/// On a card's "Copy link" button: the link, and whose it is
pub const COPY_LINK: &str = "data-link";
pub const COPY_NAME: &str = "data-name";

pub fn page_count(students: usize) -> usize {
    students.div_ceil(CARDS_PER_PAGE)
}

fn origin() -> String {
    web_sys::window()
        .unwrap_ji()
        .location()
        .origin()
        .unwrap_ji()
}

/// The address in a card's QR code, which teachers can also copy and send. It signs the student in
/// without a password, and stops working when they get a new one. The secret comes after `#`, so it never reaches a server's
/// logs.
pub fn card_url(token: &str) -> String {
    let kids = Route::Kids(KidsRoute::StudentCode(None)).to_string();
    format!("{}{kids}#card={token}", origin())
}

/// The address in a class's QR code.
pub fn class_url(code: &str) -> String {
    let kids = Route::Kids(KidsRoute::StudentCode(Some(code.to_string()))).to_string();
    format!("{}{kids}", origin())
}

/// The address that opens an approved JIG for the family. The secret comes after `#`, as above.
pub fn family_url(token: FamilyToken) -> String {
    let family = Route::Kids(KidsRoute::Family).to_string();
    format!("{}{family}#{token}", origin())
}

/// A QR code as SVG, made in the browser.
pub fn qr_svg(text: &str) -> String {
    let svg =
        qrcode_generator::to_svg_to_string(text, QrCodeEcc::Medium, 200, None::<&str>).unwrap_ji();
    // Without the XML header it can sit inside HTML, and with a view box it scales
    let size = r#"width="200" height="200""#;
    svg.find("<svg")
        .map(|at| svg[at..].replacen(size, &format!(r#"{size} viewBox="0 0 200 200""#), 1))
        .unwrap_or_default()
}

fn escape(text: &str) -> String {
    text.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
}

/// A font size that fits `text` in two lines of a card's 436-unit column.
fn fit(text: &str, largest: f32) -> f32 {
    let chars = text.chars().count().max(1) as f32;
    (2.0 * 436.0 / (0.72 * chars)).min(largest)
}

/// Copies the student's link. Only in the preview: the styles leave it out of the print-out.
fn copy_button(student: &Student, url: &str) -> String {
    let name = escape(&student.name);
    format!(
        r#"<button type="button" aria-label="Copy link for {name}" {COPY_NAME}="{name}" {COPY_LINK}="{url}">Copy link</button>"#
    )
}

fn card(class: &Class, student: &Student, with_links: bool) -> String {
    let name = escape(&student.name);
    let class_name = escape(&class.summary.name);
    let url = card_url(&student.card_token);
    format!(
        r#"<article>
<img class="character" src="{character}" alt="">
<div class="who">
<h2 dir="auto" style="--s:{name_size}">{name}</h2>
<p class="class" dir="auto" style="--s:{class_size}">{class_name}</p>
</div>
<dl><div><dt>Class code</dt><dd>{code}</dd></div><div><dt>Password</dt><dd>{password}</dd></div></dl>
<div class="qr">{qr}</div>
<div class="how">
<ol><li>Go to: jigzi.org/kids and enter the code</li><li>Find your name</li><li>Enter your password</li></ol>
<p class="or">OR</p><p>Scan your QR code</p>
{copy}
<img class="logo" src="{logo}" alt="jigzi.org/kids">
</div>
</article>"#,
        character = art::character_url(student.character),
        name_size = fit(&student.name, 32.0),
        class_size = fit(&class.summary.name, 27.0),
        code = class.summary.code,
        password = escape(&student.password),
        qr = qr_svg(&url),
        copy = if with_links {
            copy_button(student, &url)
        } else {
            String::new()
        },
        logo = art::card_logo_url(),
    )
}

/// The whole document: a page for every five students. `with_links` adds the buttons that copy a
/// student's link, for the host page to handle.
pub fn document(class: &Class, with_links: bool) -> String {
    let pages: String = class
        .students
        .chunks(CARDS_PER_PAGE)
        .map(|students| {
            let cards: String = students
                .iter()
                .map(|student| card(class, student, with_links))
                .collect();
            format!("<section>{cards}</section>")
        })
        .collect();
    format!(
        r#"<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Student cards</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;700;800&amp;display=swap">
<style>{css}</style></head><body>{pages}</body></html>"#,
        css = include_str!("./cards.css"),
    )
}
