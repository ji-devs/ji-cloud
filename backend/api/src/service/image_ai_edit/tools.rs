//! The assistant's one tool, `edit_image`, and its system prompt.
//!
//! The editor is chat only: every message makes ONE new image, a fresh image-to-image
//! generation (Recraft V4.1) from the current picture, driven by a full description of the
//! picture with the change. No masks, no other operations.

use serde_json::{json, Value};

use crate::service::recraft::RecraftOp;

/// New images per message: one change, one fresh generation
pub const MAX_EDITS_PER_TURN: usize = 1;
/// `edit_image` calls per message: a failed one may be tried once more
pub const MAX_ATTEMPTS_PER_TURN: usize = 2;
/// Longest description, in characters (V4.1 takes 10,000)
pub const MAX_PROMPT_CHARS: usize = 4000;
/// The lowest and highest strength the tool accepts
pub const STRENGTH_RANGE: (f64, f64) = (0.05, 0.9);

/// The tool's name
pub const EDIT_IMAGE: &str = "edit_image";

/// The system prompt.
pub const SYSTEM_PROMPT: &str = "\
You write Recraft prompts for an image editor in the admin tools of Jigzi, a Jewish-education \
platform for children. An admin is editing a COPY of an image from the library by chatting with \
you; the original never changes. Each message asks for one change. You make it by calling \
edit_image once: Recraft redraws the current picture (image to image) to match your prompt, and \
the result becomes the next version (v1, v2, …).

You can't see the picture. You know it only from text: the library's name, description, kind \
and style tags for the image, the prompt that made the current version (if any), and the chat.

How to work:
- For every message that asks for a change, call edit_image exactly once, in this reply. Never ask the admin to paint, select or mark anything. Ask a short question only if you truly can't tell what change they want.
- `prompt` describes the WHOLE finished picture, not an instruction. Recraft redraws toward it, so it must always say what the picture is and its style or medium, or Recraft drifts (e.g. to a photo):
  - When a prompt made the current version, start from it word for word and change only what the admin asked.
  - Otherwise (the library original), describe it from the details you have: its subject (from the name and description), its style (from the style tags; for clip-art, drawings, icons or stickers say e.g. \"flat vector clip-art illustration, clean bold shapes, simple shading\"), and for a sticker \"isolated on a plain white background\". Then add the change, and \"everything else unchanged\".
- `strength` is how much Recraft may redraw: 0.2 to 0.35 for small changes (a color, a small detail), 0.4 to 0.55 for adding, removing or reshaping something, 0.6 to 0.8 for a new style (watercolor, cartoon) or a big change. Use the lowest strength that can make the change.
- By default the change applies to the current picture. If the admin refers to an earlier version (\"go back to v1\"), pass its label as `variation`.
- Keep everything suitable for children.
- If a message doesn't ask for a change (a question, thanks), just answer briefly without calling the tool.
- Reply in one short, plain sentence about the new version (or your question). Don't quote your prompt, the strength or costs: the admin can open the details.";

/// The tool definitions sent with every request.
#[must_use]
pub fn definitions() -> Vec<Value> {
    vec![json!({
        "name": EDIT_IMAGE,
        "description": "Make the next version of the picture: Recraft redraws the current picture (or the version named in `variation`) toward `prompt`, keeping as much of it as `strength` allows. One new image per call; call it once per message.",
        "input_schema": {
            "type": "object",
            "properties": {
                "prompt": {
                    "type": "string",
                    "maxLength": MAX_PROMPT_CHARS,
                    "description": "A complete description of the whole finished picture, with the change included."
                },
                "strength": {
                    "type": "number",
                    "minimum": STRENGTH_RANGE.0,
                    "maximum": STRENGTH_RANGE.1,
                    "description": "How much to redraw: 0.2-0.35 small changes, 0.4-0.55 bigger changes, 0.6-0.8 a new style."
                },
                "variation": {
                    "type": "string",
                    "description": "The version to start from, e.g. \"Source\" or \"v2\". Defaults to the current picture."
                }
            },
            "required": ["prompt", "strength"]
        }
    })]
}

/// A tool call, read and checked.
#[derive(Debug, Clone, PartialEq)]
pub struct ToolCall {
    /// The operation (image to image, one result)
    pub op: RecraftOp,
    /// The variation label to start from, when given
    pub variation: Option<String>,
}

/// Read a tool call's input. `Err` is the message sent back with `is_error`.
pub fn parse(name: &str, input: &Value) -> Result<ToolCall, String> {
    if name != EDIT_IMAGE {
        return Err(format!(
            "there is no tool called {name}; the only tool is {EDIT_IMAGE}"
        ));
    }
    let prompt = input["prompt"]
        .as_str()
        .unwrap_or_default()
        .trim()
        .to_owned();
    if prompt.is_empty() {
        return Err("`prompt` is required".to_owned());
    }
    if prompt.chars().count() > MAX_PROMPT_CHARS {
        return Err(format!("`prompt` is over {MAX_PROMPT_CHARS} characters"));
    }
    let (low, high) = STRENGTH_RANGE;
    let strength = input["strength"]
        .as_f64()
        .filter(|s| (low..=high).contains(s))
        .ok_or_else(|| format!("`strength` must be a number from {low} to {high}"))?;
    let variation = input["variation"]
        .as_str()
        .map(str::trim)
        .filter(|label| !label.is_empty())
        .map(str::to_owned);
    Ok(ToolCall {
        op: RecraftOp::ImageToImage {
            prompt,
            strength,
            n: 1,
        },
        variation,
    })
}

/// The parameters worth showing in a call's summary line, e.g. "strength 0.45"
#[must_use]
pub fn param_summary(op: &RecraftOp) -> Option<String> {
    match op {
        RecraftOp::ImageToImage { strength, .. } => Some(format!("strength {strength:.2}")),
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_and_checks_inputs() {
        let call = parse(
            EDIT_IMAGE,
            &json!({"prompt": " an eye with a green iris ", "strength": 0.3, "variation": "v1"}),
        )
        .unwrap();
        assert_eq!(call.variation.as_deref(), Some("v1"));
        assert_eq!(
            call.op,
            RecraftOp::ImageToImage {
                prompt: "an eye with a green iris".into(),
                strength: 0.3,
                n: 1
            }
        );
        assert!(parse(EDIT_IMAGE, &json!({"prompt": "x"})).is_err());
        assert!(parse(EDIT_IMAGE, &json!({"prompt": "x", "strength": 0.95})).is_err());
        assert!(parse(EDIT_IMAGE, &json!({"prompt": "", "strength": 0.3})).is_err());
        assert!(parse("inpaint", &json!({"prompt": "x", "strength": 0.3})).is_err());
        assert_eq!(definitions().len(), 1);
        assert_eq!(definitions()[0]["name"], EDIT_IMAGE);
    }
}
