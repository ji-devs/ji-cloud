//! The activity-text match shown on the back of a JIG search result: which
//! activity matched, and an excerpt of its text with the matched words
//! highlighted.
//!
//! The excerpt comes from the search engine already HTML-escaped, with the
//! matched words wrapped in [`SNIPPET_HIGHLIGHT_PRE_TAG`] and
//! [`SNIPPET_HIGHLIGHT_POST_TAG`]. It is never handed to the browser as HTML:
//! it is split on those markers, the entities are decoded, and every piece is
//! appended as a text node.

use dominator::{html, Dom};
use shared::domain::jig::{
    JigMatchedActivity, JigResponse, SNIPPET_HIGHLIGHT_POST_TAG, SNIPPET_HIGHLIGHT_PRE_TAG,
};
use utils::{
    asset::JigPlayerOptions,
    events,
    routes::{AssetPlayRoute, AssetRoute, Route},
};

/// A piece of a search snippet: plain text, or text the query matched.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(super) struct SnippetPart {
    pub text: String,
    pub highlighted: bool,
}

/// Splits a search snippet into plain and highlighted pieces, with HTML
/// entities decoded.
///
/// Only the exact highlight markers are treated as markup. An opening marker
/// without a closing one (or a stray closing marker) is dropped and the text
/// around it stays plain, so malformed input degrades to plain text.
pub(super) fn parse_snippet(snippet: &str) -> Vec<SnippetPart> {
    let mut parts: Vec<SnippetPart> = Vec::new();
    let mut rest = snippet;

    loop {
        let Some(pre) = rest.find(SNIPPET_HIGHLIGHT_PRE_TAG) else {
            push_part(&mut parts, rest, false);
            break;
        };

        let after_pre = &rest[pre + SNIPPET_HIGHLIGHT_PRE_TAG.len()..];
        let Some(post) = after_pre.find(SNIPPET_HIGHLIGHT_POST_TAG) else {
            // Unbalanced: no closing marker, so nothing after this is highlighted.
            push_part(&mut parts, &rest[..pre], false);
            push_part(&mut parts, after_pre, false);
            break;
        };

        push_part(&mut parts, &rest[..pre], false);
        push_part(&mut parts, &after_pre[..post], true);
        rest = &after_pre[post + SNIPPET_HIGHLIGHT_POST_TAG.len()..];
    }

    parts
}

/// Appends `raw` (still escaped, possibly holding stray markers) to `parts`,
/// merging it into the previous part when that has the same highlighting.
fn push_part(parts: &mut Vec<SnippetPart>, raw: &str, highlighted: bool) {
    let without_markers = raw
        .replace(SNIPPET_HIGHLIGHT_PRE_TAG, "")
        .replace(SNIPPET_HIGHLIGHT_POST_TAG, "");
    let text = decode_html_entities(&without_markers);
    if text.is_empty() {
        return;
    }

    match parts.last_mut() {
        Some(last) if last.highlighted == highlighted => last.text.push_str(&text),
        _ => parts.push(SnippetPart { text, highlighted }),
    }
}

/// Decodes the HTML entities an escaped snippet can contain: `&amp;`, `&lt;`,
/// `&gt;`, `&quot;`, `&apos;` and numeric references (`&#39;`, `&#x27;`).
/// Anything else is left as it is. Decoding is a single pass, so `&amp;lt;`
/// becomes `&lt;`, not `<`.
pub(super) fn decode_html_entities(input: &str) -> String {
    // Longest entity accepted, `&#x10FFFF;` or `&#1114111;`, without the `&`.
    const MAX_ENTITY_LEN: usize = 9;

    let mut out = String::with_capacity(input.len());
    let mut rest = input;

    while let Some(amp) = rest.find('&') {
        out.push_str(&rest[..amp]);
        let after_amp = &rest[amp + 1..];

        let decoded = after_amp
            .char_indices()
            .take(MAX_ENTITY_LEN + 1)
            .find(|(_, c)| *c == ';')
            .and_then(|(semi, _)| decode_entity(&after_amp[..semi]).map(|c| (c, semi + 1)));

        match decoded {
            Some((c, consumed)) => {
                out.push(c);
                rest = &after_amp[consumed..];
            }
            None => {
                out.push('&');
                rest = after_amp;
            }
        }
    }

    out.push_str(rest);
    out
}

/// Decodes one entity name (between `&` and `;`), if it's one we know.
fn decode_entity(name: &str) -> Option<char> {
    match name {
        "amp" => Some('&'),
        "lt" => Some('<'),
        "gt" => Some('>'),
        "quot" => Some('"'),
        "apos" => Some('\''),
        _ => {
            let number = name.strip_prefix('#')?;
            let code = match number.strip_prefix(['x', 'X']) {
                Some(hex) => u32::from_str_radix(hex, 16).ok()?,
                None => number.parse::<u32>().ok()?,
            };
            // Reject the NUL character and anything that isn't a valid scalar.
            match code {
                0 => None,
                code => char::from_u32(code),
            }
        }
    }
}

/// Text of the link to the activity that matched, e.g.
/// "Found on activity 3 · Memory Game (+2 more)".
pub(super) fn matched_activity_label(matched: &JigMatchedActivity) -> String {
    let mut label = format!(
        "Found on activity {} · {}",
        matched.position,
        matched.kind.display_name()
    );
    if matched.more_count > 0 {
        label.push_str(&format!(" (+{} more)", matched.more_count));
    }
    label
}

/// Renders the matched activity and snippet of a JIG search result into the
/// card's `snippet` slot, or nothing when the JIG has neither.
pub(super) fn render_search_snippet(jig: &JigResponse) -> Option<Dom> {
    let parts = jig
        .snippet
        .as_deref()
        .map(parse_snippet)
        .filter(|parts| !parts.is_empty());

    if parts.is_none() && jig.matched_activity.is_none() {
        return None;
    }

    Some(html!("div", {
        .prop("slot", "snippet")
        .style("display", "grid")
        .style("row-gap", "4px")
        .apply(|dom| {
            let Some(matched) = &jig.matched_activity else {
                return dom;
            };
            let href = Route::Asset(AssetRoute::Play(AssetPlayRoute::Jig(
                jig.id,
                Some(matched.module_id),
                // Same options as the card's Play button, so the play quota
                // applies here too.
                JigPlayerOptions {
                    quota: true,
                    ..Default::default()
                },
            )))
            .to_string();

            dom.child(html!("a", {
                .prop("href", href)
                .style("color", "var(--main-blue)")
                .style("font-weight", "500")
                .style("text-decoration", "none")
                .text(&matched_activity_label(matched))
                .event(|evt: events::Click| {
                    // Keep the click from toggling the description block.
                    evt.stop_propagation();
                })
            }))
        })
        .apply(|dom| {
            let Some(parts) = parts else {
                return dom;
            };
            dom.child(html!("div", {
                .attr("dir", "auto")
                .style("display", "-webkit-box")
                .style("-webkit-line-clamp", "2")
                .style("-webkit-box-orient", "vertical")
                .style("overflow", "hidden")
                .style("color", "var(--dark-gray-6)")
                .children(parts.iter().map(|part| {
                    if part.highlighted {
                        html!("mark", {
                            .style("background-color", "var(--light-orange-3)")
                            .style("color", "inherit")
                            .style("font-weight", "600")
                            .style("border-radius", "2px")
                            .style("padding", "0 1px")
                            .text(&part.text)
                        })
                    } else {
                        dominator::text(&part.text)
                    }
                }))
            }))
        })
    }))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn plain(text: &str) -> SnippetPart {
        SnippetPart {
            text: text.to_string(),
            highlighted: false,
        }
    }

    fn marked(text: &str) -> SnippetPart {
        SnippetPart {
            text: text.to_string(),
            highlighted: true,
        }
    }

    #[test]
    fn plain_text_only() {
        assert_eq!(
            parse_snippet("just some words"),
            vec![plain("just some words")]
        );
    }

    #[test]
    fn empty_snippet() {
        assert_eq!(parse_snippet(""), vec![]);
    }

    #[test]
    fn highlights_matches() {
        assert_eq!(
            parse_snippet("… the <mark>quick</mark> brown <mark>fox</mark>"),
            vec![
                plain("… the "),
                marked("quick"),
                plain(" brown "),
                marked("fox"),
            ]
        );
    }

    #[test]
    fn adjacent_highlights_merge() {
        assert_eq!(
            parse_snippet("<mark>a</mark><mark>b</mark> c"),
            vec![marked("ab"), plain(" c")]
        );
    }

    #[test]
    fn hebrew_text() {
        assert_eq!(
            parse_snippet("שלום <mark>עולם</mark> …"),
            vec![plain("שלום "), marked("עולם"), plain(" …")]
        );
    }

    #[test]
    fn decodes_entities_in_each_part() {
        assert_eq!(
            parse_snippet("Tom &amp; Jerry <mark>&lt;b&gt;</mark> &quot;hi&quot; it&#39;s"),
            vec![plain("Tom & Jerry "), marked("<b>"), plain(" \"hi\" it's"),]
        );
    }

    #[test]
    fn escaped_markers_are_text() {
        // The text itself contained "<mark>"; it arrives escaped and must stay text.
        assert_eq!(
            parse_snippet("&lt;mark&gt;x&lt;/mark&gt;"),
            vec![plain("<mark>x</mark>")]
        );
    }

    #[test]
    fn unclosed_marker_degrades_to_plain() {
        assert_eq!(parse_snippet("a <mark>b c"), vec![plain("a b c")]);
    }

    #[test]
    fn stray_closing_marker_is_dropped() {
        assert_eq!(
            parse_snippet("a</mark> b <mark>c</mark>"),
            vec![plain("a b "), marked("c")]
        );
    }

    #[test]
    fn nested_opening_marker_is_dropped() {
        assert_eq!(
            parse_snippet("<mark>a<mark>b</mark>c"),
            vec![marked("ab"), plain("c")]
        );
    }

    #[test]
    fn decodes_known_entities() {
        assert_eq!(
            decode_html_entities("&amp;&lt;&gt;&quot;&apos;&#39;&#x27;&#X27;"),
            "&<>\"''''"
        );
        assert_eq!(decode_html_entities("&#1513;&#x5DC;"), "של");
    }

    #[test]
    fn leaves_unknown_entities() {
        assert_eq!(decode_html_entities("&nbsp; &foo; & ;"), "&nbsp; &foo; & ;");
        assert_eq!(
            decode_html_entities("&#0; &#xD800; &#xZZ;"),
            "&#0; &#xD800; &#xZZ;"
        );
        assert_eq!(decode_html_entities("a & b &amp"), "a & b &amp");
        assert_eq!(decode_html_entities("&#99999999999;"), "&#99999999999;");
    }

    #[test]
    fn decodes_in_a_single_pass() {
        assert_eq!(decode_html_entities("&amp;lt;"), "&lt;");
        assert_eq!(decode_html_entities("&&amp;"), "&&");
    }
}
