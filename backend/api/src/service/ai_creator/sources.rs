//! Reading lesson material: PDF and text files, and web pages.
//!
//! Link fetching resolves the host itself, refuses private, loopback and link-local addresses,
//! and connects only to the address it checked (pinned with `resolve`), following at most
//! [`MAX_REDIRECTS`] redirects by hand with the same check each time.

use std::{
    fmt::Write as _,
    net::{IpAddr, Ipv4Addr, Ipv6Addr, SocketAddr},
    time::Duration,
};

use futures::StreamExt;
use shared::domain::jig::assess_review::SourceKind;

/// Most characters of text kept per source
pub const MAX_SOURCE_CHARS: usize = 100_000;
/// A PDF with fewer characters per page than this is pictures only
const MIN_CHARS_PER_PAGE: usize = 30;
/// A page with less readable text than this is unreadable
const MIN_LINK_CHARS: usize = 200;
/// Most redirects followed
pub const MAX_REDIRECTS: usize = 3;
/// Link fetch timeout
const LINK_TIMEOUT: Duration = Duration::from_secs(10);
/// Largest page read
const MAX_LINK_BYTES: usize = 5 * 1024 * 1024;

/// What a file turned out to be.
#[derive(Debug, Clone, PartialEq)]
pub struct ReadSource {
    /// PDF or text
    pub kind: SourceKind,
    /// The extracted text (at most [`MAX_SOURCE_CHARS`])
    pub text: String,
    /// Pages, for a PDF
    pub pages: Option<u32>,
    /// The name to show: the file name, or the page title
    pub name: String,
    /// The MIME type
    pub mime: &'static str,
}

/// Why a source can't be used.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum SourceError {
    /// Not a PDF or UTF-8 text
    UnsupportedType,
    /// Encrypted, damaged or pictures only
    Unreadable,
    /// The page couldn't be fetched or has no readable text
    UnreadableLink(String),
    /// The URL is not allowed (scheme, private address)
    BadUrl(String),
}

fn truncate_chars(text: &str, max: usize) -> String {
    match text.char_indices().nth(max) {
        Some((at, _)) => text[..at].to_owned(),
        None => text.to_owned(),
    }
}

/// Collapse runs of whitespace, keeping paragraph breaks
fn tidy_text(text: &str) -> String {
    let mut out = String::with_capacity(text.len());
    let mut blank_lines = 0;
    for line in text.lines() {
        let line = line.split_whitespace().collect::<Vec<_>>().join(" ");
        if line.is_empty() {
            blank_lines += 1;
            if blank_lines == 1 && !out.is_empty() {
                out.push('\n');
            }
        } else {
            blank_lines = 0;
            out.push_str(&line);
            out.push('\n');
        }
    }
    out.trim().to_owned()
}

/// Read an uploaded file. A PDF is recognised by its `%PDF-` header; anything else must be
/// UTF-8 text.
pub fn read_file(name: &str, bytes: &[u8]) -> Result<ReadSource, SourceError> {
    if bytes.starts_with(b"%PDF-") {
        return read_pdf(name, bytes);
    }
    let text = std::str::from_utf8(bytes.strip_prefix(b"\xEF\xBB\xBF").unwrap_or(bytes))
        .map_err(|_| SourceError::UnsupportedType)?;
    // binary formats that happen to be valid UTF-8 (rare) have NULs
    if text.contains('\0') {
        return Err(SourceError::UnsupportedType);
    }
    let text = tidy_text(text);
    if text.is_empty() {
        return Err(SourceError::Unreadable);
    }
    Ok(ReadSource {
        kind: SourceKind::Text,
        text: truncate_chars(&text, MAX_SOURCE_CHARS),
        pages: None,
        name: name.to_owned(),
        mime: "text/plain",
    })
}

fn read_pdf(name: &str, bytes: &[u8]) -> Result<ReadSource, SourceError> {
    let document = lopdf::Document::load_mem(bytes).map_err(|_| SourceError::Unreadable)?;
    if document.is_encrypted() {
        return Err(SourceError::Unreadable);
    }
    let pages: Vec<u32> = document.get_pages().keys().copied().collect();
    if pages.is_empty() {
        return Err(SourceError::Unreadable);
    }
    let mut text = String::new();
    for page in &pages {
        // one page at a time, so a broken page doesn't lose the rest
        if let Ok(page_text) = document.extract_text(&[*page]) {
            // writing to a String can't fail
            let _ = writeln!(text, "[Page {page}]");
            text.push_str(&page_text);
            text.push('\n');
        }
        if text.len() > MAX_SOURCE_CHARS * 4 {
            break;
        }
    }
    let text = tidy_text(&text);
    let letters = text
        .lines()
        .filter(|line| !line.starts_with("[Page "))
        .map(|line| line.chars().filter(|c| !c.is_whitespace()).count())
        .sum::<usize>();
    if letters < MIN_CHARS_PER_PAGE * pages.len() {
        return Err(SourceError::Unreadable);
    }
    Ok(ReadSource {
        kind: SourceKind::Pdf,
        text: truncate_chars(&text, MAX_SOURCE_CHARS),
        pages: Some(pages.len() as u32),
        name: name.to_owned(),
        mime: "application/pdf",
    })
}

/// Whether an address may be fetched: not private, loopback, link-local or otherwise special
#[must_use]
pub fn is_public_ip(ip: IpAddr) -> bool {
    match ip {
        IpAddr::V4(ip) => is_public_v4(ip),
        IpAddr::V6(ip) => {
            if let Some(v4) = ip.to_ipv4_mapped() {
                return is_public_v4(v4);
            }
            is_public_v6(ip)
        }
    }
}

fn is_public_v4(ip: Ipv4Addr) -> bool {
    let [a, b, ..] = ip.octets();
    !(ip.is_private()
        || ip.is_loopback()
        || ip.is_link_local()
        || ip.is_unspecified()
        || ip.is_broadcast()
        || ip.is_multicast()
        || ip.is_documentation()
        || a == 0
        || (a == 100 && (64..128).contains(&b)) // carrier-grade NAT
        || (a == 192 && b == 0 && ip.octets()[2] == 0) // IETF protocol assignments
        || (a == 198 && (b == 18 || b == 19)) // benchmarking
        || a >= 240)
}

const fn is_public_v6(ip: Ipv6Addr) -> bool {
    let first = ip.segments()[0];
    !(ip.is_loopback()
        || ip.is_unspecified()
        || ip.is_multicast()
        || (first & 0xfe00) == 0xfc00 // unique local
        || (first & 0xffc0) == 0xfe80 // link-local
        || (first & 0xffc0) == 0xfec0 // site-local (deprecated)
        || first == 0x2001 && ip.segments()[1] == 0x0db8 // documentation
        || first == 0x2001 && ip.segments()[1] == 0x0000 // Teredo (embeds an IPv4 address)
        || first == 0x2002 // 6to4 (embeds an IPv4 address)
        || first == 0x0064 && ip.segments()[1] == 0xff9b) // NAT64
}

/// Check a URL and resolve its host to one public address.
async fn resolve_public(url: &url::Url) -> Result<SocketAddr, SourceError> {
    if !matches!(url.scheme(), "http" | "https") {
        return Err(SourceError::BadUrl("Only http and https links".into()));
    }
    let host = url
        .host_str()
        .ok_or_else(|| SourceError::BadUrl("No host".into()))?;
    let port = url.port_or_known_default().unwrap_or(443);
    let host = host.trim_start_matches('[').trim_end_matches(']');
    let addrs: Vec<SocketAddr> = tokio::net::lookup_host((host, port))
        .await
        .map_err(|_| SourceError::UnreadableLink("The host can't be found".into()))?
        .collect();
    if addrs.is_empty() {
        return Err(SourceError::UnreadableLink(
            "The host can't be found".into(),
        ));
    }
    // every address must be public, or a second answer could reach a private one
    if addrs.iter().any(|addr| !is_public_ip(addr.ip())) {
        return Err(SourceError::BadUrl("That address isn't allowed".into()));
    }
    Ok(addrs[0])
}

/// Fetch a web page and read its text. Returns the page title (or the host) and the text.
pub async fn read_link(raw_url: &str) -> Result<ReadSource, SourceError> {
    let mut url = url::Url::parse(raw_url.trim())
        .map_err(|_| SourceError::BadUrl("That isn't a valid link".into()))?;
    let mut redirects = 0;
    let response = loop {
        let addr = resolve_public(&url).await?;
        let host = url.host_str().unwrap_or_default().to_owned();
        let client = reqwest::Client::builder()
            .timeout(LINK_TIMEOUT)
            .redirect(reqwest::redirect::Policy::none())
            // a proxy would connect for us, to an address we didn't check
            .no_proxy()
            .resolve(&host, addr)
            .user_agent("JigziAICreator/1.0")
            .build()
            .map_err(|_| SourceError::UnreadableLink("internal".into()))?;
        let response = client
            .get(url.clone())
            .send()
            .await
            .map_err(|_| SourceError::UnreadableLink("The page didn't answer".into()))?;
        if response.status().is_redirection() {
            redirects += 1;
            if redirects > MAX_REDIRECTS {
                return Err(SourceError::UnreadableLink("Too many redirects".into()));
            }
            let location = response
                .headers()
                .get(reqwest::header::LOCATION)
                .and_then(|value| value.to_str().ok())
                .ok_or_else(|| SourceError::UnreadableLink("A redirect with no target".into()))?;
            url = url
                .join(location)
                .map_err(|_| SourceError::UnreadableLink("A bad redirect".into()))?;
            continue;
        }
        if !response.status().is_success() {
            return Err(SourceError::UnreadableLink(format!(
                "The page answered {}",
                response.status()
            )));
        }
        break response;
    };

    let content_type = response
        .headers()
        .get(reqwest::header::CONTENT_TYPE)
        .and_then(|value| value.to_str().ok())
        .unwrap_or("")
        .to_ascii_lowercase();
    let is_html = content_type.starts_with("text/html");
    if !is_html && !content_type.starts_with("text/plain") {
        return Err(SourceError::UnreadableLink("Not a web page".into()));
    }

    let mut body = Vec::new();
    let mut stream = response.bytes_stream();
    while let Some(chunk) = stream.next().await {
        let chunk = chunk.map_err(|_| SourceError::UnreadableLink("The page broke off".into()))?;
        if body.len() + chunk.len() > MAX_LINK_BYTES {
            return Err(SourceError::UnreadableLink("The page is too large".into()));
        }
        body.extend_from_slice(&chunk);
    }
    let raw = String::from_utf8_lossy(&body);
    let host = url.host_str().unwrap_or_default().to_owned();
    let (title, text) = if is_html {
        html_to_text(&raw)
    } else {
        (None, tidy_text(&raw))
    };
    if text.chars().filter(|c| !c.is_whitespace()).count() < MIN_LINK_CHARS {
        return Err(SourceError::UnreadableLink("No readable text".into()));
    }
    Ok(ReadSource {
        kind: SourceKind::Link,
        text: truncate_chars(&text, MAX_SOURCE_CHARS),
        pages: None,
        name: title.filter(|t| !t.is_empty()).unwrap_or(host),
        mime: if is_html { "text/html" } else { "text/plain" },
    })
}

/// The host of a link, for `source_ref`
#[must_use]
pub fn link_host(raw_url: &str) -> Option<String> {
    url::Url::parse(raw_url)
        .ok()?
        .host_str()
        .map(|h| h.trim_start_matches("www.").to_owned())
}

/// Elements whose content is dropped
const SKIP: [&str; 9] = [
    "script", "style", "nav", "header", "footer", "noscript", "svg", "template", "head",
];
/// Elements that end a line
const BLOCK: [&str; 18] = [
    "p",
    "div",
    "br",
    "li",
    "ul",
    "ol",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "tr",
    "table",
    "section",
    "article",
    "blockquote",
    "pre",
];

/// A small HTML-to-text pass: drops [`SKIP`] content, ends lines at block elements, decodes
/// common entities. Returns the `<title>` and the text.
#[must_use]
pub fn html_to_text(html: &str) -> (Option<String>, String) {
    let mut text = String::new();
    let mut title = None;
    let mut skip_depth: Vec<String> = Vec::new();
    let mut rest = html;
    while let Some(lt) = rest.find('<') {
        if skip_depth.is_empty() {
            // in HTML a line break inside text is just a space
            text.push_str(&rest[..lt].replace(['\n', '\r'], " "));
        }
        rest = &rest[lt..];
        // comments
        if rest.starts_with("<!--") {
            rest = rest.find("-->").map_or("", |end| &rest[end + 3..]);
            continue;
        }
        let Some(gt) = rest.find('>') else {
            rest = "";
            break;
        };
        let tag = &rest[1..gt];
        rest = &rest[gt + 1..];
        let closing = tag.starts_with('/');
        let name = tag
            .trim_start_matches('/')
            .split(|c: char| c.is_whitespace() || c == '/')
            .next()
            .unwrap_or("")
            .to_ascii_lowercase();
        if name == "title" && !closing && title.is_none() {
            if let Some(end) = rest.to_ascii_lowercase().find("</title") {
                title = Some(decode_entities(rest[..end].trim()));
            }
        }
        if SKIP.contains(&name.as_str()) {
            if closing {
                if let Some(pos) = skip_depth.iter().rposition(|n| *n == name) {
                    skip_depth.truncate(pos);
                }
            } else if !tag.ends_with('/') {
                skip_depth.push(name.clone());
            }
            continue;
        }
        if skip_depth.is_empty() && BLOCK.contains(&name.as_str()) {
            text.push('\n');
        }
    }
    if skip_depth.is_empty() {
        text.push_str(&rest.replace(['\n', '\r'], " "));
    }
    (title, tidy_text(&decode_entities(&text)))
}

/// Decode the common named entities and numeric ones
#[must_use]
pub fn decode_entities(text: &str) -> String {
    let mut out = String::with_capacity(text.len());
    let mut rest = text;
    while let Some(amp) = rest.find('&') {
        out.push_str(&rest[..amp]);
        rest = &rest[amp..];
        let Some(semi) = rest.find(';').filter(|semi| *semi <= 10) else {
            out.push('&');
            rest = &rest[1..];
            continue;
        };
        let entity = &rest[1..semi];
        let decoded = match entity {
            "amp" => Some('&'),
            "lt" => Some('<'),
            "gt" => Some('>'),
            "quot" | "rdquo" | "ldquo" => Some('"'),
            "apos" | "#39" | "rsquo" | "lsquo" => Some('\''),
            "nbsp" => Some(' '),
            "ndash" => Some('–'),
            "mdash" => Some('—'),
            "hellip" => Some('…'),
            _ => entity
                .strip_prefix("#x")
                .or_else(|| entity.strip_prefix("#X"))
                .and_then(|hex| u32::from_str_radix(hex, 16).ok())
                .or_else(|| entity.strip_prefix('#').and_then(|n| n.parse().ok()))
                .and_then(char::from_u32),
        };
        if let Some(c) = decoded {
            out.push(c);
            rest = &rest[semi + 1..];
        } else {
            out.push('&');
            rest = &rest[1..];
        }
    }
    out.push_str(rest);
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn blocks_private_addresses() {
        for ip in [
            "127.0.0.1",
            "10.1.2.3",
            "172.16.0.1",
            "192.168.1.1",
            "169.254.169.254",
            "0.0.0.0",
            "100.64.0.1",
            "::1",
            "fe80::1",
            "fd00::1",
            "::ffff:127.0.0.1",
            "::ffff:10.0.0.1",
            "224.0.0.1",
            "2002:7f00:1::1",
            "2002:a00:1::",
            "2001:0:4136:e378:8000:63bf:3fff:fdd2",
        ] {
            assert!(!is_public_ip(ip.parse().unwrap()), "{ip}");
        }
        for ip in [
            "8.8.8.8",
            "151.101.1.69",
            "2606:4700::6810:84e5",
            "2001:4860:4860::8888",
        ] {
            assert!(is_public_ip(ip.parse().unwrap()), "{ip}");
        }
    }

    #[tokio::test]
    async fn refuses_bad_links() {
        assert!(matches!(
            read_link("ftp://example.com/x").await,
            Err(SourceError::BadUrl(_))
        ));
        assert!(matches!(
            read_link("http://127.0.0.1:8080/").await,
            Err(SourceError::BadUrl(_))
        ));
        assert!(matches!(
            read_link("http://[::1]/").await,
            Err(SourceError::BadUrl(_))
        ));
        assert!(matches!(
            read_link("http://localhost/").await,
            Err(SourceError::BadUrl(_))
        ));
        assert!(matches!(
            read_link("not a url").await,
            Err(SourceError::BadUrl(_))
        ));
    }

    #[test]
    fn html_text() {
        let html = r#"<html><head><title>Chanukah &amp; Lights</title><style>p{}</style></head>
            <body><nav>Home | About</nav><h1>The Miracle</h1><p>The oil lasted
            <b>eight</b>&nbsp;days.</p><script>var x = "<p>";</script><!-- note --><p>Spin the dreidel&#33;</p>
            <footer>© 2026</footer></body></html>"#;
        let (title, text) = html_to_text(html);
        assert_eq!(title.as_deref(), Some("Chanukah & Lights"));
        assert!(text.contains("The Miracle"));
        assert!(text.contains("The oil lasted eight days."));
        assert!(text.contains("Spin the dreidel!"));
        assert!(!text.contains("Home"));
        assert!(!text.contains("var x"));
        assert!(!text.contains("2026"));
    }

    #[test]
    fn text_files() {
        let read = read_file("notes.txt", "\u{feff}Line one\n\n\n Line   two ".as_bytes()).unwrap();
        assert_eq!(read.kind, SourceKind::Text);
        assert_eq!(read.text, "Line one\n\nLine two");
        assert_eq!(
            read_file("a.docx", b"PK\x03\x04\x00\xff\xfe").unwrap_err(),
            SourceError::UnsupportedType
        );
        assert_eq!(
            read_file("bad.pdf", b"%PDF-1.4 garbage").unwrap_err(),
            SourceError::Unreadable
        );
    }

    #[test]
    fn pdf_text_and_pictures_only() {
        let pdf = sample_pdf(&[
            "Judah Maccabee led the revolt. The oil lasted eight days in the Temple.",
        ]);
        let read = read_file("lesson.pdf", &pdf).unwrap();
        assert_eq!(read.kind, SourceKind::Pdf);
        assert_eq!(read.pages, Some(1));
        assert!(read.text.contains("Maccabee"), "{}", read.text);

        let empty = sample_pdf(&[""]);
        assert_eq!(
            read_file("scan.pdf", &empty).unwrap_err(),
            SourceError::Unreadable
        );
    }

    /// A minimal PDF with one text line per page
    pub fn sample_pdf(pages: &[&str]) -> Vec<u8> {
        use lopdf::{dictionary, Document, Object, Stream};
        let mut doc = Document::with_version("1.5");
        let pages_id = doc.new_object_id();
        let font_id = doc.add_object(dictionary! {
            "Type" => "Font",
            "Subtype" => "Type1",
            "BaseFont" => "Helvetica",
        });
        let resources_id = doc.add_object(dictionary! {
            "Font" => dictionary! { "F1" => font_id },
        });
        let mut kids = Vec::new();
        for text in pages {
            let content = format!("BT /F1 12 Tf 50 700 Td ({text}) Tj ET");
            let content_id = doc.add_object(Stream::new(dictionary! {}, content.into_bytes()));
            let page_id = doc.add_object(dictionary! {
                "Type" => "Page",
                "Parent" => pages_id,
                "Contents" => content_id,
            });
            kids.push(Object::from(page_id));
        }
        let count = kids.len() as i64;
        doc.objects.insert(
            pages_id,
            Object::Dictionary(dictionary! {
                "Type" => "Pages",
                "Kids" => kids,
                "Count" => count,
                "Resources" => resources_id,
                "MediaBox" => vec![0.into(), 0.into(), 595.into(), 842.into()],
            }),
        );
        let catalog_id = doc.add_object(dictionary! {
            "Type" => "Catalog",
            "Pages" => pages_id,
        });
        doc.trailer.set("Root", catalog_id);
        let mut bytes = Vec::new();
        doc.save_to(&mut bytes).unwrap();
        bytes
    }
}
