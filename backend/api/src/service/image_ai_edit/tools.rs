//! The assistant's tools and system prompt: the assistant is the dispatcher that picks the image
//! service for each change.
//!
//! - `edit_image` (Gemini): every change that keeps the picture. Gemini sees the current
//!   picture and follows an edit instruction.
//! - `generate_image` (Recraft, text to image): only when the admin wants the picture replaced
//!   by a completely new one. Recraft never sees the current picture. Offered only when Recraft
//!   is configured.
//!
//! Every message makes at most ONE new image.

use serde_json::{json, Value};

/// New images per message: one change, one new image
pub const MAX_EDITS_PER_TURN: usize = 1;
/// Tool calls per message: a failed one may be tried once more
pub const MAX_ATTEMPTS_PER_TURN: usize = 2;
/// Longest instruction or prompt, in characters
pub const MAX_PROMPT_CHARS: usize = 4000;
/// The sides an asked-for size may have, in pixels
pub const SIDE_RANGE: (u32, u32) = (64, 4096);

/// The edit tool's name (Gemini)
pub const EDIT_IMAGE: &str = "edit_image";
/// The generate tool's name (Recraft)
pub const GENERATE_IMAGE: &str = "generate_image";

/// Which tools this server can offer: Gemini is always there (the routes need it), Recraft only
/// when its key is configured.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Available {
    /// `generate_image` (Recraft) is offered
    pub generate: bool,
}

const INTRO: &str = "\
You are the assistant in an image editor in the admin tools of Jigzi, a Jewish-education \
platform for children. An admin is editing a COPY of an image from the library by chatting with \
you; the original never changes. Each message asks for one change. You make it by calling one \
tool once, and its result becomes the next version (v1, v2, …).

You can't see the picture. You know it only from text: the library's name, description, kind \
and style tags for the image, how the current version was made (if it was), and the chat.";

const EDIT_TOOL: &str = "\
- edit_image (Gemini): the default, for every change to the picture: change a colour, add, \
remove or move something, change the background, fix a detail, change an expression or pose, \
or redraw it in another style (watercolour, cartoon) keeping what's in it. Gemini SEES the \
current picture and edits it. Write `instruction` as a clear, specific edit instruction in plain \
English: what to change and where, then what must stay (\"Keep everything else exactly the \
same: the style, composition, colours and background.\"). Don't describe the whole picture.";

const GENERATE_TOOL: &str = "\
- generate_image (Recraft): ONLY when the admin wants the picture replaced by a completely new \
one that keeps nothing of the current picture (\"start over\", \"make a whole new picture of …\", \
\"replace it with something totally different\"). Recraft never sees the current picture, so \
`prompt` describes the whole new picture: its subject, composition and style or medium. Match \
the library image's style unless the admin asks otherwise (for clip-art, drawings, icons or \
stickers e.g. \"flat vector clip-art illustration, clean bold shapes, simple shading\"; for a \
sticker add \"isolated on a plain white background\"). If in doubt, edit instead: changing \
what's in the picture, even a lot, is an edit.";

const SIZE: &str = "Size: a new version is exactly the size of the picture it's made from, unless the admin asks for another size or shape. Then pass `width` and `height` (pixels, 64 to 4096 a side), worked out from the current picture's size: exact numbers when given (\"make it 800x600\"); otherwise from the words (\"expand it to show more of the landscape\" or \"make it wider\": keep the height and widen, e.g. by half; \"make it square\": the longer side squared, extending the scene; \"half the size\": both sides halved). When the shape grows, tell Gemini in the instruction to extend the scene naturally into the new space (or to recompose, if that's what the admin wants). Later versions keep the new size.";

const NO_GENERATE: &str = "\
There is no tool to generate a brand-new picture here. When the admin wants one, use edit_image \
and tell Gemini to replace the whole picture with the new one, described in full.";

const RULES: &str = "\
How to work:
- For every message that asks for a change, call one tool exactly once, in this reply. Never ask \
the admin to paint, select or mark anything. Ask a short question only if you truly can't tell \
what change they want.
- By default the change applies to the current picture. If the admin refers to an earlier \
version (\"go back to v1 and …\"), pass its label as `variation` to edit_image.
- Keep everything suitable for children.
- If a tool call fails, you may try once more with a clearer (or safer) request; otherwise tell \
the admin briefly what went wrong.
- If a message doesn't ask for a change (a question, thanks), just answer briefly without \
calling a tool.
- Reply in one short, plain sentence about the new version (or your question). Don't quote your \
instruction or prompt, or costs: the admin can open the details.";

/// The system prompt, for the tools on offer.
#[must_use]
pub fn system_prompt(available: Available) -> String {
    let tools = if available.generate {
        format!("Your tools:\n{EDIT_TOOL}\n{GENERATE_TOOL}")
    } else {
        format!("Your tool:\n{EDIT_TOOL}\n\n{NO_GENERATE}")
    };
    format!("{INTRO}\n\n{tools}\n\n{SIZE}\n\n{RULES}")
}

/// The tool definitions sent with every request.
#[must_use]
pub fn definitions(available: Available) -> Vec<Value> {
    let mut tools = vec![json!({
        "name": EDIT_IMAGE,
        "description": "Make the next version by editing the current picture (or the version named in `variation`) with Gemini, which sees the picture and follows `instruction`, keeping everything it isn't told to change. One new image per call; call it once per message.",
        "input_schema": {
            "type": "object",
            "properties": {
                "instruction": {
                    "type": "string",
                    "maxLength": MAX_PROMPT_CHARS,
                    "description": "The edit, in plain English: what to change and where, and what to keep exactly as it is."
                },
                "variation": {
                    "type": "string",
                    "description": "The version to edit, e.g. \"Source\" or \"v2\". Defaults to the current picture."
                },
                "width": {
                    "type": "integer",
                    "minimum": SIDE_RANGE.0,
                    "maximum": SIDE_RANGE.1,
                    "description": "Only when the admin asks for another size or shape: the new version's width in pixels (with `height`). Defaults to the picture's own."
                },
                "height": {
                    "type": "integer",
                    "minimum": SIDE_RANGE.0,
                    "maximum": SIDE_RANGE.1,
                    "description": "Only when the admin asks for another size or shape: the new version's height in pixels (with `width`). Defaults to the picture's own."
                }
            },
            "required": ["instruction"]
        }
    })];
    if available.generate {
        tools.push(json!({
            "name": GENERATE_IMAGE,
            "description": "Make the next version as a brand-new picture drawn by Recraft from `prompt` alone, replacing the current picture entirely (nothing of it is kept or seen). Only for a complete replacement; use edit_image for any change to the picture. One new image per call.",
            "input_schema": {
                "type": "object",
                "properties": {
                    "prompt": {
                        "type": "string",
                        "maxLength": MAX_PROMPT_CHARS,
                        "description": "A complete description of the whole new picture: subject, composition, style or medium."
                    },
                    "width": {
                        "type": "integer",
                        "minimum": SIDE_RANGE.0,
                        "maximum": SIDE_RANGE.1,
                        "description": "Only when the admin asks for another size or shape: the new version's width in pixels (with `height`). Defaults to the picture's own."
                    },
                    "height": {
                        "type": "integer",
                        "minimum": SIDE_RANGE.0,
                        "maximum": SIDE_RANGE.1,
                        "description": "Only when the admin asks for another size or shape: the new version's height in pixels (with `width`). Defaults to the picture's own."
                    }
                },
                "required": ["prompt"]
            }
        }));
    }
    tools
}

/// A tool call, read and checked.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum ToolCall {
    /// Edit a picture with Gemini
    Edit {
        /// What to change
        instruction: String,
        /// The variation label to edit, when given
        variation: Option<String>,
        /// The new version's width and height, when the admin asked for another size
        size: Option<(u32, u32)>,
    },
    /// Generate a brand-new picture with Recraft
    Generate {
        /// The whole new picture
        prompt: String,
        /// The new version's width and height, when the admin asked for another size
        size: Option<(u32, u32)>,
    },
}

fn text_field(input: &Value, field: &str) -> Result<String, String> {
    let text = input[field].as_str().unwrap_or_default().trim().to_owned();
    if text.is_empty() {
        return Err(format!("`{field}` is required"));
    }
    if text.chars().count() > MAX_PROMPT_CHARS {
        return Err(format!("`{field}` is over {MAX_PROMPT_CHARS} characters"));
    }
    Ok(text)
}

/// `width` and `height`: both or neither, each in [`SIDE_RANGE`]
fn size_fields(input: &Value) -> Result<Option<(u32, u32)>, String> {
    let (low, high) = SIDE_RANGE;
    let side = |field: &str| -> Result<Option<u32>, String> {
        match &input[field] {
            Value::Null => Ok(None),
            value => value
                .as_u64()
                .and_then(|n| u32::try_from(n).ok())
                .filter(|n| (low..=high).contains(n))
                .map(Some)
                .ok_or_else(|| format!("`{field}` must be a whole number from {low} to {high}")),
        }
    };
    match (side("width")?, side("height")?) {
        (Some(width), Some(height)) => Ok(Some((width, height))),
        (None, None) => Ok(None),
        _ => Err("give both `width` and `height`, or neither".to_owned()),
    }
}

fn optional_field(input: &Value, field: &str) -> Option<String> {
    input[field]
        .as_str()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_owned)
}

/// Read a tool call's input. `Err` is the message sent back with `is_error`.
pub fn parse(name: &str, input: &Value, available: Available) -> Result<ToolCall, String> {
    match name {
        EDIT_IMAGE => Ok(ToolCall::Edit {
            instruction: text_field(input, "instruction")?,
            variation: optional_field(input, "variation"),
            size: size_fields(input)?,
        }),
        GENERATE_IMAGE if available.generate => Ok(ToolCall::Generate {
            prompt: text_field(input, "prompt")?,
            size: size_fields(input)?,
        }),
        _ => Err(format!(
            "there is no tool called {name}; the tools are {}",
            definitions(available)
                .iter()
                .filter_map(|t| t["name"].as_str())
                .collect::<Vec<_>>()
                .join(" and ")
        )),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const BOTH: Available = Available { generate: true };
    const EDIT_ONLY: Available = Available { generate: false };

    #[test]
    fn parses_and_checks_inputs() {
        assert_eq!(
            parse(
                EDIT_IMAGE,
                &json!({"instruction": " make the iris green ", "variation": "v1"}),
                BOTH
            ),
            Ok(ToolCall::Edit {
                instruction: "make the iris green".into(),
                variation: Some("v1".into()),
                size: None,
            })
        );
        assert_eq!(
            parse(
                EDIT_IMAGE,
                &json!({"instruction": "show more landscape", "width": 1500, "height": 512}),
                BOTH
            ),
            Ok(ToolCall::Edit {
                instruction: "show more landscape".into(),
                variation: None,
                size: Some((1500, 512)),
            })
        );
        // both or neither, whole numbers in range
        for bad in [
            json!({"instruction": "x", "width": 800}),
            json!({"instruction": "x", "width": 800, "height": 10}),
            json!({"instruction": "x", "width": 5000, "height": 800}),
            json!({"instruction": "x", "width": 800.5, "height": 600}),
            json!({"instruction": "x", "width": "800", "height": 600}),
        ] {
            assert!(parse(EDIT_IMAGE, &bad, BOTH).is_err(), "{bad}");
        }
        assert_eq!(
            parse(GENERATE_IMAGE, &json!({"prompt": " a lion "}), BOTH),
            Ok(ToolCall::Generate {
                prompt: "a lion".into(),
                size: None,
            })
        );
        assert!(parse(EDIT_IMAGE, &json!({}), BOTH).is_err());
        assert!(parse(EDIT_IMAGE, &json!({"instruction": " "}), BOTH).is_err());
        assert!(parse(
            EDIT_IMAGE,
            &json!({"instruction": "x".repeat(MAX_PROMPT_CHARS + 1)}),
            BOTH
        )
        .is_err());
        // no Recraft: no generate tool
        let err = parse(GENERATE_IMAGE, &json!({"prompt": "x"}), EDIT_ONLY).unwrap_err();
        assert!(err.contains("the tools are edit_image"));
        assert!(parse("inpaint", &json!({"prompt": "x"}), BOTH).is_err());
    }

    #[test]
    fn offers_only_what_is_configured() {
        let names = |available| {
            definitions(available)
                .iter()
                .map(|t| t["name"].as_str().unwrap().to_owned())
                .collect::<Vec<_>>()
        };
        assert_eq!(names(BOTH), [EDIT_IMAGE, GENERATE_IMAGE]);
        assert_eq!(names(EDIT_ONLY), [EDIT_IMAGE]);
        assert!(system_prompt(BOTH).contains("generate_image (Recraft)"));
        assert!(!system_prompt(EDIT_ONLY).contains("generate_image"));
        assert!(system_prompt(EDIT_ONLY).contains("no tool to generate"));
    }
}
